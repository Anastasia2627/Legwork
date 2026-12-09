import {createHash} from 'node:crypto';
import {lessonVideoReadiness,validateLessonContent} from './learning.js';

const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
// The fingerprint verifies the reviewed private source without bundling any video URLs.
export const legworkVideoCutover={
 source:'71a37c156f4162234a23672c56dbe4c1b236748c1975fda41302a0bf5fcd361f',
 legacy:['Prestart · The basics','Warm-up for ankles','Flexi Legs foundation','Point your feet','Knee Circle','Leg Wave','Hip mobility','Floorwork fundamentals','Beautiful transitions','Knee balance','Extended lines','Power and control','Advanced leg circles','Wave combinations','Floor flow','Musicality','Choreography practice','Signature movement','Final routine','Recovery','Technique notes','Practice checklist','Final challenge'],
 first:25, count:17, clips:145, price:1500, demo:24
};
const linkedTables=['lesson_access','progress','bundle_lessons','homework_reviews','homework_review_drafts',
 'achievement_receipts','student_lesson_notes','private_learning_files','lesson_public_previews','playback_leases','playback_recent_clips'];

export function runVideoCutover(db,expected,config=legworkVideoCutover){
 return db.transaction(()=>{
  const course=db.prepare("SELECT id FROM courses WHERE slug='legwork-lab' AND active=1").get();
  if(!course)throw Error('The active LEGWORK program was not found.');
  const rows=db.prepare('SELECT l.*,c.content_json,c.revision FROM lessons l LEFT JOIN lesson_content c ON c.lesson_id=l.id WHERE l.course_id=? ORDER BY l.sort_order,l.id').all(course.id);
  const publishedDemo=rows.find(r=>r.id===config.demo);
  if(!publishedDemo||publishedDemo.published!==1||publishedDemo.free!==1||publishedDemo.price!==0||!lessonVideoReadiness(publishedDemo.video_url,publishedDemo.content_json).ready)
   throw Error('The free demo must remain published and playable.');
  const imported=rows.filter(r=>r.id>=config.first&&r.id<config.first+config.count);
  if(imported.length!==config.count||imported.some((r,i)=>r.id!==config.first+i||r.free!==0||r.price!==config.price||!lessonVideoReadiness(r.video_url,r.content_json).ready))
   throw Error('The imported lesson order, price, access or saved video does not match the restoration plan.');
  const source=imported.map(r=>({title:r.title,content:validateLessonContent(JSON.parse(r.content_json))}));
  const clips=source.reduce((n,r)=>n+Object.values(r.content).filter(Array.isArray).reduce((m,group)=>m+group.length,0),0);
  if(clips!==config.clips||digest(source)!==config.source)throw Error('The saved lessons do not match the original private source.');
  const publish=imported.filter(r=>r.published===0).map(r=>r.id);
  const hide=[],protectedIds=[];
  const hasCourseAccess=!!db.prepare('SELECT 1 FROM enrollments WHERE course_id=? LIMIT 1').get(course.id)||
   !!db.prepare("SELECT 1 FROM orders WHERE kind='course' AND item_id=? LIMIT 1").get(course.id);
  const hasLessonOrder=db.prepare("SELECT 1 FROM orders WHERE kind='lesson' AND item_id=? LIMIT 1");
  const links=linkedTables.map(table=>db.prepare('SELECT 1 FROM '+table+' WHERE lesson_id=? LIMIT 1'));
  for(const row of rows){
   if(row.id<1||config.legacy[row.id-1]!==row.title||row.published!==1||
      row.content_json!=null||String(row.video_url||'').trim()||String(row.cover_url||'').trim())continue;
   if(hasCourseAccess||hasLessonOrder.get(row.id)||links.some(check=>check.get(row.id)))protectedIds.push(row.id);
   else hide.push(row.id);
  }
  const review={publish,hide,protected:protectedIds,clips,
   publishedDemo:config.demo,unknownDuration:imported.filter(r=>!r.duration).length,missingCover:imported.filter(r=>!r.cover_url).length};
  const revision=digest([config.source,review,imported.map(r=>[r.id,r.sort_order,r.revision,r.published])]);
  if(expected!==undefined){
   if(expected!==revision)throw Error('The catalog changed. Review the new plan before applying it.');
   const set=db.prepare('UPDATE lessons SET published=? WHERE id=? AND course_id=?');
   for(const id of publish)set.run(1,id,course.id);
   // Keep the records; only unlinked, empty seed rows leave the public catalog.
   for(const id of hide)set.run(0,id,course.id);
  }
  return {...review,revision,applied:expected!==undefined};
 })();
}

export function registerVideoCutover(app,db,{auth,admin,audit}){
 app.post('/api/admin/catalog-video-cutover',auth,admin,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  if(![false,true].includes(req.body?.apply)||req.body.apply===true&&!/^[a-f0-9]{64}$/.test(req.body.revision||''))
   return res.status(400).json({error:'Review the catalog plan before applying it.'});
  let result;
  try{result=runVideoCutover(db,req.body.apply?req.body.revision:undefined)}
  catch(error){
   if(error.code)throw error;
   return res.status(409).json({error:error.message});
  }
  if(result.applied)audit.record({actorId:req.user.id,action:'catalog.video_restore',targetType:'course',targetId:'legwork-lab',details:{published:result.publish.length,hidden:result.hide.length,protected:result.protected.length}});
  res.json(result);
 });
}
