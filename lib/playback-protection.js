import {playbackRiskRows} from './playback-risk.js';
import {watchPositions} from './watch-position.js';
import crypto from 'node:crypto';
import {youtubeVideoId} from './security.js';
import {validateLessonContent} from './learning.js';

const fields={introVideos:'intro_videos',preparation:'preparation',tutorials:'tutorials',examples:'examples',closingVideos:'closing_videos'};
export const PLAYBACK_TTL=120000;
export const PLAYBACK_GRANT_LIMIT=20;
export const PLAYBACK_GRANT_WINDOW=60000;
export const UNIQUE_CLIP_LIMIT=60;
export const UNIQUE_CLIP_WINDOW=600000;
const sourceDigest=id=>crypto.createHash('sha256').update(id).digest('hex');
const keyPattern=/^[a-f0-9]{32}$/;
const random=()=>crypto.randomBytes(16).toString('hex');
export function selectPlaybackVideo(lesson,raw,clip){
 if(clip==='main')return {title:lesson.title,url:lesson.video_url};
 const match=/^(introVideos|preparation|tutorials|examples|closingVideos)-(0|[1-9][0-9]?)$/.exec(String(clip??''));
 if(!match||!raw)return null;
 const content=validateLessonContent(JSON.parse(raw));
 return content[fields[match[1]]]?.[Number(match[2])]||null;
}
export function registerPlaybackProtection(app,db,{auth,admin,access,sessionBinding,audit}){
 db.exec("CREATE TABLE IF NOT EXISTS playback_leases(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,session_hash TEXT NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,client_id TEXT NOT NULL,lease_id TEXT NOT NULL UNIQUE,lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,clip TEXT NOT NULL,watermark TEXT NOT NULL,expires_at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS playback_expiry_idx ON playback_leases(expires_at)");
 db.exec('CREATE TABLE IF NOT EXISTS playback_grant_limits (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, window_start INTEGER NOT NULL, grants INTEGER NOT NULL)');
 if(!db.pragma('table_info(playback_leases)').some(c=>c.name==='source_digest'))db.exec("ALTER TABLE playback_leases ADD COLUMN source_digest TEXT NOT NULL DEFAULT ''");
 db.exec("CREATE TABLE IF NOT EXISTS playback_recent_clips(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,lesson_id INTEGER NOT NULL,clip TEXT NOT NULL,last_grant INTEGER NOT NULL,PRIMARY KEY(user_id,lesson_id,clip)); CREATE INDEX IF NOT EXISTS playback_recent_clips_time ON playback_recent_clips(last_grant)");
 const distinctClips=db.prepare('SELECT COUNT(*) n FROM playback_recent_clips WHERE user_id=? AND last_grant>?');
 const seen=db.prepare('SELECT last_grant FROM playback_recent_clips WHERE user_id=? AND lesson_id=? AND clip=?');
 const touch=db.prepare('INSERT INTO playback_recent_clips(user_id,lesson_id,clip,last_grant) VALUES(?,?,?,?) ON CONFLICT(user_id,lesson_id,clip) DO UPDATE SET last_grant=excluded.last_grant');
 const prune=db.prepare('DELETE FROM playback_recent_clips WHERE last_grant<=?');
 const quota=db.prepare('SELECT window_start,grants FROM playback_grant_limits WHERE user_id=?');
 const setQuota=db.prepare('INSERT INTO playback_grant_limits(user_id,window_start,grants) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET window_start=excluded.window_start,grants=excluded.grants');
 const positions=watchPositions(db);
 const get=db.prepare('SELECT * FROM playback_leases WHERE user_id=?');
 const getLesson=db.prepare('SELECT * FROM lessons WHERE id=?');
 const getContent=db.prepare('SELECT content_json FROM lesson_content WHERE lesson_id=?');
 const expired=db.prepare('DELETE FROM playback_leases WHERE expires_at<=?');
 const remove=db.prepare('DELETE FROM playback_leases WHERE user_id=? AND session_hash=? AND lease_id=?');
 const put=db.prepare('INSERT INTO playback_leases(user_id,session_hash,client_id,lease_id,lesson_id,clip,watermark,expires_at,source_digest) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET session_hash=excluded.session_hash,client_id=excluded.client_id,lease_id=excluded.lease_id,lesson_id=excluded.lesson_id,clip=excluded.clip,watermark=excluded.watermark,expires_at=excluded.expires_at,source_digest=excluded.source_digest');
 const refresh=db.prepare('UPDATE playback_leases SET expires_at=? WHERE user_id=? AND session_hash=? AND lease_id=?');
 const record=(req,action,id,code,status=200,clip=null)=>audit?.record({actorId:req.user.id,action,outcome:status===200?'success':'denied',status,targetType:'lesson',targetId:String(id),details:code?{reference:code,...(clip?{slot:clip}:{})}:{}});
 const recordLimited=(req,action,id,status)=>{
  if(!audit)return;
  const last=db.prepare('SELECT occurred_at FROM security_audit WHERE actor_user_id=? AND action=? ORDER BY id DESC LIMIT 1').get(req.user.id,action);
  if(!last||Date.now()-last.occurred_at>=30000)record(req,action,id,null,status);
 };
 const privateResponse=res=>res.setHeader('Cache-Control','private, no-store');
 const binding=req=>sessionBinding(req);
 const validId=value=>Number.isSafeInteger(value)&&value>0;
 const begin=db.transaction((uid,session,client,id,clip,videoId)=>{
  const now=Date.now();expired.run(now);
  const row=get.get(uid);
  if(row&&(row.session_hash!==session||row.client_id!==client))return null;
  const previous=quota.get(uid),inWindow=previous&&now>=previous.window_start&&now-previous.window_start<PLAYBACK_GRANT_WINDOW;
  if(inWindow&&previous.grants>=PLAYBACK_GRANT_LIMIT)return {limited:true,retryAfter:Math.max(1,Math.ceil((previous.window_start+PLAYBACK_GRANT_WINDOW-now)/1000))};
  prune.run(now-UNIQUE_CLIP_WINDOW);if(!seen.get(uid,id,clip)&&Number(distinctClips.get(uid,now-UNIQUE_CLIP_WINDOW).n)>=UNIQUE_CLIP_LIMIT)return {limited:true,retryAfter:60};
  touch.run(uid,id,clip,now);
  setQuota.run(uid,inWindow?previous.window_start:now,inWindow?previous.grants+1:1);
  const lease=random(),watermark='LGW-'+crypto.randomBytes(10).toString('hex').toUpperCase();
  put.run(uid,session,client,lease,id,clip,watermark,now+PLAYBACK_TTL,sourceDigest(videoId));
  return {resume_seconds:positions.read(uid,id,clip,sourceDigest(videoId)),lease_id:lease,watermark,expires_at:now+PLAYBACK_TTL,ttl_ms:PLAYBACK_TTL,heartbeat_seconds:30};
 });
 app.post('/api/learning/:id/playback',auth,(req,res)=>{
  privateResponse(res);
  const id=Number(req.params.id),client=req.body?.client_id,clip=req.body?.clip;
  if(!validId(id)||typeof client!=='string'||!keyPattern.test(client)||typeof clip!=='string'||clip.length>40)return res.status(400).json({error:'Invalid playback request'});
  const session=binding(req),lesson=getLesson.get(id);
  if(!session)return res.status(401).json({error:'Session expired'});
  if(!lesson||!access(req.user,lesson)){recordLimited(req,'playback.access_denied',id,403);return res.status(403).json({error:'This lesson is not part of your library'});}
  let video;try{video=selectPlaybackVideo(lesson,getContent.get(id)?.content_json,clip)}catch{return res.status(409).json({error:'Video is not available'})}
  const videoId=youtubeVideoId(video?.url);
  if(!videoId)return res.status(404).json({error:'Video is not available'});
  const lease=begin(req.user.id,session,client,id,clip,videoId);
  if(!lease){recordLimited(req,'playback.concurrent_denied',id,409);return res.status(409).json({error:'Another playback is active. Stop it on the other device or retry in two minutes.',code:'PLAYBACK_BUSY'});}
  if(lease.limited){recordLimited(req,'playback.rate_limited',id,429);res.setHeader('Retry-After',String(lease.retryAfter));return res.status(429).json({error:'Too many video requests. Wait a moment before starting another video.',code:'PLAYBACK_RATE_LIMIT'});}
  record(req,'playback.authorized',id,lease.watermark,200,clip);
  res.json({...lease,video_id:videoId,title:video.title,provider:'youtube'});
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
   let videoId;try{videoId=youtubeVideoId(selectPlaybackVideo(lesson,getContent.get(row.lesson_id)?.content_json,row.clip)?.url)}catch{}
   if(!videoId||row.source_digest!==sourceDigest(videoId)){remove.run(req.user.id,session,lease);return false}
   positions.save(row,req.body.seconds);
   const expires_at=now+PLAYBACK_TTL;refresh.run(expires_at,req.user.id,session,lease);return {ok:true,expires_at,ttl_ms:PLAYBACK_TTL};
  })();
  if(!result)return res.status(409).json({error:'Playback session expired. Start the video again.'});
  res.json(result);
 });
 app.post('/api/learning/playback/stop',auth,(req,res)=>{
  privateResponse(res);
  const lease=req.body?.lease_id,session=binding(req);
  if(typeof lease!=='string'||!keyPattern.test(lease)||!session)return res.status(400).json({error:'Invalid playback session'});
  db.transaction(()=>{
   const row=get.get(req.user.id);
   if(row && row.lease_id===lease && row.session_hash===session && row.expires_at>Date.now())
    positions.save(row,req.body.seconds);
   remove.run(req.user.id,session,lease);
  })();res.json({ok:true});
 });
 app.get('/api/admin/playback-protection/trace',auth,admin,(req,res)=>{
  privateResponse(res);const code=String(req.query?.code||'').trim().toUpperCase();
  if(!/^LGW-[A-F0-9]{20}$/.test(code))return res.status(400).json({error:'Enter a complete LEGWORK playback code'});
  const row=db.prepare("SELECT a.occurred_at,a.actor_user_id AS user_id,u.name AS student,a.target_id AS lesson_id,l.title AS lesson,a.details_json FROM security_audit a LEFT JOIN users u ON u.id=a.actor_user_id LEFT JOIN lessons l ON CAST(l.id AS TEXT)=a.target_id WHERE a.action='playback.authorized' AND json_extract(a.details_json,'$.reference')=? ORDER BY a.id DESC LIMIT 1").get(code);
  if(!row)return res.status(404).json({error:'Playback code not found in retained history'});
  const {details_json,...result}=row;res.json({trace:{...result,clip:JSON.parse(details_json).slot||null,code}});
 });
 app.get('/api/admin/playback-protection',auth,admin,(req,res)=>{
  privateResponse(res);
  const active=db.prepare('SELECT p.user_id,p.lesson_id,p.watermark,p.expires_at,u.name AS student,l.title AS lesson FROM playback_leases p JOIN users u ON u.id=p.user_id JOIN lessons l ON l.id=p.lesson_id WHERE p.expires_at>? ORDER BY p.expires_at DESC LIMIT 100').all(Date.now());
  const recent=db.prepare("SELECT occurred_at,actor_user_id,action,target_id,details_json FROM security_audit WHERE action IN ('playback.authorized','playback.concurrent_denied','playback.rate_limited','playback.access_denied') ORDER BY id DESC LIMIT 50").all().map(({details_json,...row})=>({...row,watermark:JSON.parse(details_json).reference||null}));
  res.json({active,recent,risk:playbackRiskRows(db).slice(0,100),provider:'youtube',drm:false,screen_capture_blocked:false});
 });
}
