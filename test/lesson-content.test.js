import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import {registerLearningRoutes,validateLessonContent} from '../lib/learning.js';
import {initGuruTerms} from '../lib/guru-terms.js';

const video={title:'Example technique',url:'https://www.youtube.com/watch?v=abcdefghijk'};
const content=()=>({group:'tutorial',intro:'Welcome <script> as plain text',preparation:[video],tutorials:[video,{title:'Second tutorial',url:'https://youtu.be/lmnopqrstuv'}],homework:'Practise the element.',examples:[video],closing:'See you next time.'});

test('Structured lesson validates limits and private video source format',()=>{
 const valid=validateLessonContent(content());
 assert.equal(valid.tutorials.length,2);
 assert.equal(valid.intro,'Welcome <script> as plain text');
 assert.throws(()=>validateLessonContent({...content(),group:'unknown'}));
 assert.throws(()=>validateLessonContent({...content(),intro:'x'.repeat(8001)}));
 assert.throws(()=>validateLessonContent({...content(),tutorials:Array(13).fill(video)}));
 assert.throws(()=>validateLessonContent({...content(),tutorials:[{title:'Bad',url:'https://example.org/video'}]}));
 assert.throws(()=>validateLessonContent({...content(),examples:[{title:'Bad',url:'https://www.youtube.com.evil.test/watch?v=abcdefghijk'}]}));
});

test('Structured content uses existing learning entitlements and rejects stale writes',()=>{
 const db=new Database(':memory:');
 db.exec(`
 CREATE TABLE users(id INTEGER PRIMARY KEY);
 CREATE TABLE orders(id INTEGER PRIMARY KEY);
 CREATE TABLE courses(id INTEGER PRIMARY KEY,title TEXT,slug TEXT,active INTEGER);
 CREATE TABLE lessons(id INTEGER PRIMARY KEY,course_id INTEGER,title TEXT,category TEXT,kind TEXT,level TEXT,duration INTEGER,sort_order INTEGER,free INTEGER,published INTEGER,equipment TEXT,tags TEXT,focus TEXT,video_url TEXT);
 CREATE TABLE enrollments(user_id INTEGER,course_id INTEGER,tier TEXT);
 CREATE TABLE lesson_access(user_id INTEGER,lesson_id INTEGER);
 CREATE TABLE progress(user_id INTEGER,lesson_id INTEGER,completed INTEGER,homework_url TEXT);
 CREATE TABLE homework_reviews(user_id INTEGER,lesson_id INTEGER,feedback TEXT,reviewed_at TEXT,approved INTEGER DEFAULT 0);
 ALTER TABLE lessons ADD COLUMN cover_url TEXT DEFAULT '';
 INSERT INTO courses VALUES(1,'Course','course',1);
 INSERT INTO lessons VALUES(1,1,'Free','Warm-up','Warm-up','Beginner',12,1,1,1,'Floor','','',NULL,'');
 INSERT INTO lessons VALUES(2,1,'Paid','Legwork','Element','Advanced',12,2,0,1,'Pole','','',NULL,'');
 INSERT INTO enrollments VALUES(11,1,'guru');
 `);
 const routes=new Map();
 const app={get:(path,...handlers)=>routes.set('GET '+path,handlers),put:(path,...handlers)=>routes.set('PUT '+path,handlers)};
 const auth=(req,res,next)=>req.user?next():res.status(401).json({error:'Authentication required'});
 const admin=(req,res,next)=>req.user.role==='admin'?next():res.status(403).json({error:'Forbidden'});
 initGuruTerms(db);
 registerLearningRoutes(app,db,{auth,admin});
 const invoke=(route,id,user,body)=>{
  let result={status:200,body:null,headers:{}};
  const res={status(code){result.status=code;return this},json(value){result.body=value;return this},setHeader(key,value){result.headers[key]=value}};
  const handlers=routes.get(route);
  let index=0;const req={user,params:{id:String(id)},body};
  const next=()=>handlers[index++](req,res,next);next();return result;
 };
 const staff={id:1,role:'admin'},owner={id:11,role:'student'},stranger={id:12,role:'student'};
 const write='PUT /api/admin/lessons/:id/content',read='GET /api/admin/lessons/:id/content',learn='GET /api/learning/:id';
 try{
  assert.equal(invoke(read,2,null).status,401);
  assert.equal(invoke(read,2,stranger).status,403);
  assert.equal(invoke(write,2,stranger,{expected_revision:0,content:content()}).status,403);
  assert.equal(invoke(read,2,staff).body.content.revision,0);
  assert.equal(invoke(write,2,staff,{expected_revision:0,content:content()}).body.content.revision,1);
  assert.equal(invoke(write,2,staff,{expected_revision:0,content:content()}).status,409);
  assert.equal(invoke(learn,2,null).status,401);
  assert.equal(invoke(learn,2,stranger).status,403);
  const free=invoke(learn,1,stranger);
  assert.equal(free.status,200);
  assert.equal(free.body.lesson.content.tutorials.length,0);
  assert.equal(free.body.syllabus[1].curriculum_group,'tutorial');
  assert.equal(JSON.stringify(free.body).includes(video.url),false);
  const paid=invoke(learn,2,owner);
  assert.equal(paid.status,200);
  assert.equal(paid.headers['Cache-Control'],'private, no-store');
  assert.equal(paid.body.lesson.content.tutorials.length,2);
  assert.equal(JSON.stringify(paid.body.syllabus).includes(video.url),false);
  assert.equal(invoke(write,2,staff,{expected_revision:1,content:{...content(),tutorials:[]}}).body.content.revision,2);
  assert.equal(invoke(learn,2,owner).body.lesson.content.tutorials.length,0);
  const bulk='PUT /api/admin/lesson-content/import';
  const items=[{lesson_id:1,content:content()}];
  assert.equal(invoke(bulk,0,stranger,{items,confirm_published:true}).status,403);
  assert.equal(invoke(bulk,0,staff,{items}).status,409);
  assert.equal(invoke(read,1,staff).body.content.revision,0);
  assert.equal(invoke(bulk,0,staff,{items:[...items,{lesson_id:2,content:content()}],confirm_published:true}).status,409);
  assert.equal(invoke(read,1,staff).body.content.revision,0,'Entire batch must remain unwritten when a target already has content');
  assert.equal(invoke(bulk,0,staff,{items:[...items,...items],confirm_published:true}).status,400);
  const imported=invoke(bulk,0,staff,{items,confirm_published:true});
  assert.equal(imported.status,200);
  assert.deepEqual(imported.body.saved,[{lesson_id:1,revision:1}]);
  assert.equal(invoke(bulk,0,staff,{items,confirm_published:true}).status,409);
  assert.equal(invoke(read,1,staff).body.content.revision,1);
  // The fixture's original lesson table predates catalog price and cover fields.
  db.exec("ALTER TABLE lessons ADD COLUMN price INTEGER DEFAULT 0");
  const drafts='PUT /api/admin/lesson-content/import-drafts';
  const request={course_id:1,confirm:true,items:[{title:'New source lesson',content:content()}]};
  assert.equal(invoke(drafts,0,stranger,request).status,403);
  assert.equal(invoke(drafts,0,staff,{...request,items:[...request.items,{title:'Paid',content:content()}]}).status,409);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM lessons").get().n,2);
  const staged=invoke(drafts,0,staff,request);
  assert.equal(staged.status,201);
  const draftId=staged.body.saved[0].lesson_id;
  const draft=db.prepare('SELECT published,duration,price,free FROM lessons WHERE id=?').get(draftId);
  assert.deepEqual(draft,{published:0,duration:0,price:0,free:0});
  assert.equal(invoke(read,draftId,staff).body.content.revision,1);
  assert.equal(invoke(learn,draftId,owner).status,404);
  assert.equal(invoke(drafts,0,staff,request).status,409);


 }finally{db.close()}
});
