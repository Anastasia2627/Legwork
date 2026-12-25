import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import {registerPublicCatalogRoutes} from '../lib/public-catalog.js';

const video='https://www.youtube.com/watch?v=abcdefghijk';
const structured=JSON.stringify({
 group:'tutorial',intro:'',intro_videos:[],preparation:[],preparation_notes:'',
 tutorials:[{title:'Fixture tutorial',url:video}],tutorial_notes:'',homework:'',
 examples:[],closing:'',closing_videos:[]
});

test('Public catalog extraction preserves publication, metadata, readiness and order',()=>{
 const db=new Database(':memory:');
 try{
  db.exec(`
   CREATE TABLE courses(id INTEGER PRIMARY KEY,slug TEXT,title TEXT,description TEXT,price INTEGER,guru_price INTEGER,active INTEGER);
   CREATE TABLE guru_course_terms(course_id INTEGER PRIMARY KEY,days INTEGER);
   CREATE TABLE lessons(id INTEGER PRIMARY KEY,course_id INTEGER,title TEXT,category TEXT,kind TEXT,level TEXT,duration INTEGER,price INTEGER,free INTEGER,sale_paused INTEGER,sort_order INTEGER,cover_url TEXT,video_url TEXT,tags TEXT,equipment TEXT,focus TEXT,teacher TEXT,published INTEGER);
   CREATE TABLE lesson_content(lesson_id INTEGER PRIMARY KEY,content_json TEXT,curriculum_group TEXT);
   CREATE TABLE lesson_public_previews(lesson_id INTEGER PRIMARY KEY,clip_url TEXT);
   INSERT INTO courses VALUES(1,'one','One','Fixture',16000,48000,1),(2,'two','Two','Fixture',1000,2000,1),(3,'draft','Draft','Hidden',0,0,0),(4,'archive','Archive','Hidden',0,0,2);
   INSERT INTO guru_course_terms VALUES(1,180);
  `);
  const lesson=db.prepare('INSERT INTO lessons VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const add=(id,course,title,sort,published,free=0,paused=0,url=video,cover=null,duration=null)=>{
   lesson.run(id,course,title,'Legwork','Element','Basic',duration,900,free,paused,sort,cover,url,null,'Pole',null,'Teacher',published);
  };
  // Ties sort by ID, courses sort before lesson rank, hidden courses and drafts never appear.
  add(11,1,'Paid',5,1,0,0,video,'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg');
  add(10,1,'Free '+video,5,1,1,0,video,'/media/fixture.webp',12);
  add(12,1,'Hidden draft',1,0);
  add(20,2,'Paused paid',1,1,0,1,'');
  add(30,3,'Hidden course',1,1);
  add(40,4,'Archived course',1,1);
  db.prepare('INSERT INTO lesson_content VALUES(?,?,?)').run(11,'invalid JSON','tutorial');
  db.prepare('INSERT INTO lesson_content VALUES(?,?,?)').run(20,structured,'tutorial');
  db.exec("INSERT INTO lesson_public_previews VALUES(10,'https://example.org/demo.mp4'),(11,'https://youtu.be/abcdefghijk')");

  const routes=new Map();
  registerPublicCatalogRoutes({get(path,handler){routes.set(path,handler)}},db);
  assert.deepEqual([...routes.keys()],['/api/courses','/api/lessons']);
  const get=path=>{
   let body;
   routes.get(path)({}, {json(value){body=value}});
   return body;
  };
  assert.deepEqual(get('/api/courses'),{courses:[
   {id:1,slug:'one',title:'One',description:'Fixture',price:16000,guru_price:48000,guru_feedback_days:180},
   {id:2,slug:'two',title:'Two',description:'Fixture',price:1000,guru_price:2000,guru_feedback_days:0}
  ]});
  const rows=get('/api/lessons').lessons;
  assert.deepEqual(rows.map(row=>row.id),[10,11,20]);
  assert.deepEqual(rows[0],{
   id:10,course_id:1,title:'Free [video]',category:'Legwork',kind:'Element',level:'Basic',
   duration:12,price:900,free:1,sale_paused:0,sort_order:5,cover_url:'/media/fixture.webp',
   thumbnail_available:1,tags:null,equipment:'Pole',focus:null,teacher:'Teacher',slug:'one',
   curriculum_group:'unassigned',public_preview_url:'https://example.org/demo.mp4',playback_ready:true
  });
  assert.deepEqual(rows.map(row=>({id:row.id,ready:row.playback_ready,thumbnail:row.thumbnail_available,paused:row.sale_paused,preview:row.public_preview_url,cover:row.cover_url,group:row.curriculum_group})),[
   {id:10,ready:true,thumbnail:1,paused:0,preview:'https://example.org/demo.mp4',cover:'/media/fixture.webp',group:'unassigned'},
   {id:11,ready:false,thumbnail:1,paused:0,preview:'',cover:'',group:'tutorial'},
   {id:20,ready:true,thumbnail:0,paused:1,preview:'',cover:'',group:'tutorial'}
  ]);
  for(const row of rows)for(const key of ['video_url','video_id','content_json','private_video_url','private_content_for_readiness'])assert.equal(key in row,false);
  assert.equal(JSON.stringify(rows).includes('abcdefghijk'),false);
  // No new caching: changes to the catalogue are visible on the next request.
  db.exec("UPDATE lessons SET title='Updated' WHERE id=10; UPDATE courses SET active=2 WHERE id=2;");
  assert.deepEqual(get('/api/courses').courses.map(row=>row.id),[1]);
  assert.deepEqual(get('/api/lessons').lessons.map(row=>[row.id,row.title]),[[10,'Updated'],[11,'Paid']]);
 }finally{db.close()}
});
