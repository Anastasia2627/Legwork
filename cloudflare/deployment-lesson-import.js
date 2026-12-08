import {createHash} from 'node:crypto';
import {validateLessonContent} from '../lib/learning.js';

const key='LEGWORK_LESSON_IMPORT_MANIFEST';
const normalize=s=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');

// This is an opt-in deployment operation, not an HTTP route or a login bypass.
// Only private Worker secret bindings supply the data. No course is published.
// Repair mode fills uniquely matched, empty paid lessons; it never creates or republishes rows.
export function importDeploymentLessons(db,env,stage){
 if(!env[key])return null;
 const manifest=JSON.parse(env[key]);
 if(manifest.schema!=='legwork-deployment-import-v1'||!['drafts-only','repair-existing'].includes(manifest.mode)||manifest.stage!==stage||
    manifest.course_slug!=='legwork-lab'||!Number.isInteger(manifest.chunks)||manifest.chunks<1||manifest.chunks>24||
    !/^[a-f0-9]{64}$/.test(manifest.sha256))throw Error('Invalid deployment import manifest');
 const parts=Array.from({length:manifest.chunks},(_,i)=>env['LEGWORK_LESSON_IMPORT_'+String(i+1).padStart(2,'0')]);
 if(parts.some(part=>typeof part!=='string'||!part.length||part.length>4500||!/^[A-Za-z0-9+/]+={0,2}$/.test(part)))throw Error('Missing or invalid import secret chunk');
 const repair=manifest.mode==='repair-existing';
 const raw=Buffer.from(parts.join(''),'base64');
 if(raw.length>90000||createHash('sha256').update(raw).digest('hex')!==manifest.sha256)throw Error('Import package integrity check failed');
 const data=JSON.parse(raw.toString('utf8'));
 if(data.schema!=='legwork-lesson-content-v1'||!Array.isArray(data.lessons)||data.lessons.length<1||data.lessons.length>25)throw Error('Invalid import schema');
 const digest=repair?createHash('sha256').update('repair-existing:'+manifest.sha256).digest('hex'):manifest.sha256;
 const items=data.lessons.map(row=>{
  if(typeof row?.title!=='string'||!row.title.trim()||row.title.trim().length>120)throw Error('Invalid lesson title');
  return {title:row.title.trim(),content:validateLessonContent(row.content)};
 });
 if(new Set(items.map(row=>normalize(row.title))).size!==items.length)throw Error('Duplicate source title');
 db.exec('CREATE TABLE IF NOT EXISTS lesson_deployment_imports (digest TEXT PRIMARY KEY, created INTEGER NOT NULL, filled INTEGER NOT NULL, skipped INTEGER NOT NULL)');
 return db.transaction(()=>{
  const previous=db.prepare('SELECT created,filled,skipped FROM lesson_deployment_imports WHERE digest=?').get(digest);
  if(previous)return {...previous,alreadyApplied:true};
  const course=db.prepare('SELECT id,active FROM courses WHERE slug=?').get(manifest.course_slug);
  if(!course||course.active===2)throw Error('Target course unavailable');
  const current=db.prepare('SELECT l.id,l.title,l.published,l.free,l.sort_order,l.video_url,lc.lesson_id AS content_id FROM lessons l LEFT JOIN lesson_content lc ON lc.lesson_id=l.id WHERE l.course_id=?').all(course.id);
  let order=Math.max(0,...current.map(row=>Number(row.sort_order)||0));
  const insert=db.prepare("INSERT INTO lessons(course_id,title,category,kind,level,duration,price,video_url,cover_url,free,sort_order,published) VALUES(?,?,'Legwork','Element','',0,0,NULL,'',0,?,0)");
  const save=db.prepare('INSERT INTO lesson_content(lesson_id,curriculum_group,content_json,revision) VALUES(?,?,?,1)');
  let created=0,filled=0,skipped=0;
  for(const row of items){
   const matches=current.filter(item=>normalize(item.title)===normalize(row.title));
   let id;
   if(repair){
    const target=matches.length===1?matches[0]:null;
    if(!target||target.free!==0||target.content_id!=null||String(target.video_url||'').trim()||!row.content.tutorials.length){skipped++;continue;}
    id=target.id;filled++;
   }else if(matches.length===1&&matches[0].published===0&&matches[0].free!==1&&matches[0].content_id==null){
    id=matches[0].id;filled++;
   }else if(matches.length){skipped++;continue;}
   else{
    if(++order>1000000)throw Error('Invalid course sequence');
    id=Number(insert.run(course.id,row.title,order).lastInsertRowid);created++;
   }
   save.run(id,row.content.group,JSON.stringify(row.content));
  }
  db.prepare('INSERT INTO lesson_deployment_imports(digest,created,filled,skipped) VALUES(?,?,?,?)').run(digest,created,filled,skipped);
  return {created,filled,skipped,alreadyApplied:false};
 })();
}
