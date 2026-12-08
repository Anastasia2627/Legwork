import crypto from 'node:crypto';
import {youtubeVideoId} from './security.js';
import {validateLessonContent} from './learning.js';

const fields={introVideos:'intro_videos',preparation:'preparation',tutorials:'tutorials',examples:'examples',closingVideos:'closing_videos'};
export const PLAYBACK_TTL=120000;
const keyPattern=/^[a-f0-9]{32}$/;
const random=()=>crypto.randomBytes(16).toString('hex');
export function privateVideoKey(id,clip){return Number.isSafeInteger(id)&&id>0&&typeof clip==='string'&&/^(main|(introVideos|preparation|tutorials|examples|closingVideos)-(0|[1-9][0-9]?))$/.test(clip)?'lessons/'+id+'/'+clip+'.mp4':null;}
export function selectPlaybackVideo(lesson,raw,clip){
 if(clip==='main')return {title:lesson.title,url:lesson.video_url};
 const match=/^(introVideos|preparation|tutorials|examples|closingVideos)-(0|[1-9][0-9]?)$/.exec(String(clip??''));
 if(!match||!raw)return null;
 const content=validateLessonContent(JSON.parse(raw));
 return content[fields[match[1]]]?.[Number(match[2])]||null;
}
export function registerPlaybackProtection(app,db,{auth,admin,access,sessionBinding,audit,privateVideoAvailable=null,privateVideoOnly=false}){
 db.exec("CREATE TABLE IF NOT EXISTS playback_leases(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,session_hash TEXT NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,client_id TEXT NOT NULL,lease_id TEXT NOT NULL UNIQUE,lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,clip TEXT NOT NULL,watermark TEXT NOT NULL,expires_at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS playback_expiry_idx ON playback_leases(expires_at)");
 const get=db.prepare('SELECT * FROM playback_leases WHERE user_id=?');
 const getLesson=db.prepare('SELECT * FROM lessons WHERE id=?');
 const getContent=db.prepare('SELECT content_json FROM lesson_content WHERE lesson_id=?');
 const expired=db.prepare('DELETE FROM playback_leases WHERE expires_at<=?');
 const remove=db.prepare('DELETE FROM playback_leases WHERE user_id=? AND session_hash=? AND lease_id=?');
 const put=db.prepare('INSERT INTO playback_leases(user_id,session_hash,client_id,lease_id,lesson_id,clip,watermark,expires_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET session_hash=excluded.session_hash,client_id=excluded.client_id,lease_id=excluded.lease_id,lesson_id=excluded.lesson_id,clip=excluded.clip,watermark=excluded.watermark,expires_at=excluded.expires_at');
 const refresh=db.prepare('UPDATE playback_leases SET expires_at=? WHERE user_id=? AND session_hash=? AND lease_id=?');
 const record=(req,action,id,code,status=200)=>audit?.record({actorId:req.user.id,action,outcome:status===200?'success':'denied',status,targetType:'lesson',targetId:String(id),details:code?{reference:code}:{}});
 const privateResponse=res=>res.setHeader('Cache-Control','private, no-store');
 const binding=req=>sessionBinding(req);
 const validId=value=>Number.isSafeInteger(value)&&value>0;
 const begin=db.transaction((uid,session,client,id,clip)=>{
  const now=Date.now();expired.run(now);
  const row=get.get(uid);
  if(row&&(row.session_hash!==session||row.client_id!==client))return null;
  const lease=random(),watermark='LGW-'+crypto.randomBytes(10).toString('hex').toUpperCase();
  put.run(uid,session,client,lease,id,clip,watermark,now+PLAYBACK_TTL);
  return {lease_id:lease,watermark,expires_at:now+PLAYBACK_TTL,ttl_ms:PLAYBACK_TTL,heartbeat_seconds:30};
 });
 app.post('/api/learning/:id/playback',auth,async(req,res)=>{
  privateResponse(res);
  const id=Number(req.params.id),client=req.body?.client_id,clip=req.body?.clip;
  if(!validId(id)||typeof client!=='string'||!keyPattern.test(client)||typeof clip!=='string'||clip.length>40)return res.status(400).json({error:'Invalid playback request'});
  const session=binding(req),lesson=getLesson.get(id);
  if(!session)return res.status(401).json({error:'Session expired'});
  if(!lesson||!access(req.user,lesson))return res.status(403).json({error:'This lesson is not part of your library'});
  let video;try{video=selectPlaybackVideo(lesson,getContent.get(id)?.content_json,clip)}catch{return res.status(409).json({error:'Video is not available'})}
  const videoId=youtubeVideoId(video?.url),privateKey=privateVideoKey(id,clip);
  if(!video||!privateKey)return res.status(404).json({error:'Video is not available'});
  let privateReady=false;
  if(privateVideoAvailable){try{privateReady=await privateVideoAvailable(privateKey)===true}catch{return res.status(503).json({error:'Video is temporarily unavailable'})}}
  if(!privateReady&&(privateVideoOnly||!videoId))return res.status(404).json({error:'Video is not available'});
  // Recheck permissions after the storage lookup, before issuing a lease.
  const latest=getLesson.get(id);if(!latest||!access(req.user,latest))return res.status(403).json({error:'This lesson is not part of your library'});
  const lease=begin(req.user.id,session,client,id,clip);
  if(!lease){record(req,'playback.concurrent_denied',id,null,409);return res.status(409).json({error:'Another playback is active. Stop it on the other device or retry in two minutes.',code:'PLAYBACK_BUSY'});}
  record(req,'playback.authorized',id,lease.watermark);
  if(privateReady)return res.json({...lease,title:video.title,provider:'private',media_url:'/api/learning/playback/media/'+lease.lease_id});
  res.json({...lease,video_id:videoId,title:video.title,provider:'youtube'});
 });
 // The Worker intercepts this route and streams from a private bucket only after this authorization.
 app.get('/api/learning/playback/media/:lease',auth,(req,res)=>{
  privateResponse(res);
  const lease=req.params.lease,session=binding(req);
  if(!privateVideoAvailable||!session||!keyPattern.test(lease))return res.status(404).end();
  const row=get.get(req.user.id);
  if(!row||row.lease_id!==lease||row.session_hash!==session||row.expires_at<=Date.now())return res.status(403).end();
  const lesson=getLesson.get(row.lesson_id);
  if(!lesson||!access(req.user,lesson))return res.status(403).end();
  const key=privateVideoKey(row.lesson_id,row.clip);if(!key)return res.status(404).end();
  res.setHeader('X-Legwork-Video-Key',key);return res.status(204).end();
 });
 app.post('/api/learning/playback/heartbeat',auth,(req,res)=>{
  privateResponse(res);
  const lease=req.body?.lease_id,session=binding(req);
  if(typeof lease!=='string'||!keyPattern.test(lease)||!session)return res.status(400).json({error:'Invalid playback session'});
  const result=db.transaction(()=>{
   const row=get.get(req.user.id),now=Date.now();
   if(!row||row.lease_id!==lease||row.session_hash!==session||row.expires_at<=now)return false;
   const lesson=getLesson.get(row.lesson_id);
   if(!lesson||!access(req.user,lesson)){remove.run(req.user.id,session,lease);return false}
   const expires_at=now+PLAYBACK_TTL;refresh.run(expires_at,req.user.id,session,lease);return {ok:true,expires_at,ttl_ms:PLAYBACK_TTL};
  })();
  if(!result)return res.status(409).json({error:'Playback session expired. Start the video again.'});
  res.json(result);
 });
 app.post('/api/learning/playback/stop',auth,(req,res)=>{
  privateResponse(res);
  const lease=req.body?.lease_id,session=binding(req);
  if(typeof lease!=='string'||!keyPattern.test(lease)||!session)return res.status(400).json({error:'Invalid playback session'});
  remove.run(req.user.id,session,lease);res.json({ok:true});
 });
 app.get('/api/admin/playback-protection',auth,admin,(req,res)=>{
  privateResponse(res);
  const active=db.prepare('SELECT p.user_id,p.lesson_id,p.watermark,p.expires_at,u.name AS student,l.title AS lesson FROM playback_leases p JOIN users u ON u.id=p.user_id JOIN lessons l ON l.id=p.lesson_id WHERE p.expires_at>? ORDER BY p.expires_at DESC LIMIT 100').all(Date.now());
  const recent=db.prepare("SELECT occurred_at,actor_user_id,action,target_id,details_json FROM security_audit WHERE action IN ('playback.authorized','playback.concurrent_denied') ORDER BY id DESC LIMIT 50").all().map(({details_json,...row})=>({...row,watermark:JSON.parse(details_json).reference||null}));
  res.json({active,recent,provider:privateVideoAvailable?'private-with-legacy':'youtube',private_video_only:privateVideoOnly,drm:false,screen_capture_blocked:false});
 });
}
