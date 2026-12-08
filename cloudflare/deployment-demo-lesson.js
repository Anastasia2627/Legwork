import {validateLessonContent} from '../lib/learning.js';
import {youtubeVideoId} from '../lib/security.js';

const secret='LEGWORK_DEMO_LESSON_8';
const courseSlug='legwork-lab';
const sourceTitle='Leg Throw Over the Pole';
export const demoTitle='Lesson 8 · Leg Throw Over the Pole (Free Demo)';

// Deliberately separate from the generic draft importer. This binding can add
// exactly one approved demo or repair its missing content, never publish a draft.
export function publishDeploymentDemoLesson(db,env,stage){
 const raw=env[secret];
 if(!raw)return null;
 if(typeof raw!=='string'||raw.length>640)throw Error('Invalid demo configuration');
 const payload=JSON.parse(raw);
 if(!payload||payload.schema!=='legwork-demo-lesson-v1'||payload.stage!==stage||
   payload.course_slug!==courseSlug||payload.lesson_number!==8||payload.source_title!==sourceTitle||
   typeof payload.tutorial_url!=='string'||Object.keys(payload).length!==6)
  throw Error('Invalid demo configuration');
 const videoId=youtubeVideoId(payload.tutorial_url);
 if(!videoId)throw Error('Demo requires an HTTPS YouTube tutorial');
 const content=validateLessonContent({group:'tutorial',intro:'Try the main technique from Day 8 of Legwork LaB. A full split is not required. Follow the setup and safety instructions in the tutorial.',preparation:[],tutorials:[{title:sourceTitle,url:'https://www.youtube.com/watch?v='+videoId}],homework:'',examples:[],closing:''});
 return db.transaction(()=>{
  const course=db.prepare('SELECT id FROM courses WHERE slug=? AND active=1').get(courseSlug);
  if(!course)throw Error('Demo requires an active Legwork LaB course');
  const existing=db.prepare('SELECT id,free,published,price,video_url FROM lessons WHERE course_id=? AND title=? COLLATE NOCASE').all(course.id,demoTitle);
  if(existing.length){
   // Restore only the exact, already approved free demo, never a paid or draft lesson.
   const target=existing.length===1?existing[0]:null;
   if(!target||target.free!==1||target.published!==1||target.price!==0||String(target.video_url||'').trim()||db.prepare('SELECT lesson_id FROM lesson_content WHERE lesson_id=?').get(target.id))return null;
   db.prepare('INSERT INTO lesson_content(lesson_id,curriculum_group,content_json,revision) VALUES(?,?,?,1)').run(target.id,content.group,JSON.stringify(content));
   return {id:target.id,repaired:true};
  }
  const order=db.prepare('SELECT COALESCE(MAX(sort_order),0) AS rank FROM lessons WHERE course_id=?').get(course.id).rank;
  if(!Number.isSafeInteger(order)||order>=1000000)throw Error('Invalid course sequence');
  const result=db.prepare("INSERT INTO lessons(course_id,title,category,kind,level,duration,price,video_url,cover_url,free,sort_order,published,equipment) VALUES(?,?,'Legwork','Element','',0,0,NULL,'',1,?,1,'Pole')").run(course.id,demoTitle,order+1);
  const id=Number(result.lastInsertRowid);
  db.prepare('INSERT INTO lesson_content(lesson_id,curriculum_group,content_json,revision) VALUES(?,?,?,1)').run(id,content.group,JSON.stringify(content));
  return {id};
 })();
}
