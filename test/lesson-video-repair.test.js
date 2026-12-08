import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import {registerLearningRoutes} from '../lib/learning.js';

const title='Leg Throw Over the Pole';
const demo='Lesson 8 · Leg Throw Over the Pole (Free Demo)';
const content={group:'tutorial',intro:'Private instructions',preparation:[{title:'Warmup',url:'https://youtu.be/ABCDEFGHIJK'}],tutorials:[{title:'Tutorial',url:'https://youtu.be/abcdefghijk'}],homework:'Private homework',examples:[],closing:''};
function fixture(){
 const db=new Database(':memory:');
 db.exec(`CREATE TABLE courses(id INTEGER PRIMARY KEY,slug TEXT,active INTEGER,title TEXT);
 INSERT INTO courses VALUES(1,'legwork-lab',1,'LEGWORK');
 CREATE TABLE lessons(id INTEGER PRIMARY KEY,course_id INTEGER,title TEXT,category TEXT,kind TEXT,level TEXT,duration INTEGER,price INTEGER,video_url TEXT,cover_url TEXT,free INTEGER,sort_order INTEGER,published INTEGER);
 INSERT INTO lessons(id,course_id,title,free,published,price) VALUES(8,1,'${title}',0,1,1500),(9,1,'${demo}',1,1,0),(10,1,'Other',1,1,0),(11,1,'Already',0,1,1500);
 CREATE TABLE enrollments(user_id INTEGER,course_id INTEGER,tier TEXT);
 CREATE TABLE lesson_access(user_id INTEGER,lesson_id INTEGER);
 CREATE TABLE progress(user_id INTEGER,lesson_id INTEGER,completed INTEGER,homework_url TEXT);
 CREATE TABLE homework_reviews(user_id INTEGER,lesson_id INTEGER,feedback TEXT,reviewed_at INTEGER,approved INTEGER);`);
 const routes=new Map(),auth=()=>{},admin=()=>{};
 registerLearningRoutes({get(){},put(path,...handlers){routes.set(path,handlers)}},db,{auth,admin});
 const route=routes.get('/api/admin/lesson-content/repair');
 assert.deepEqual(route.slice(0,2),[auth,admin]);
 const call=body=>{const response={statusCode:200,setHeader(){},status(code){this.statusCode=code;return this},json(data){this.data=data;return this}};route.at(-1)({body},response);return response};
 const lessons=[{title,content},{title:'Other',content},{title:'Already',content},{title:'Unknown',content}];
 db.prepare("UPDATE lessons SET video_url='https://youtu.be/abcdefghijk' WHERE id=11").run();
 return {db,call,lessons};
}
test('preview is read-only; exact paid and approved demo rows restore without leaking full paid materials',()=>{
 const {db,call,lessons}=fixture();
 const preview=call({lessons});
 assert.equal(preview.statusCode,200);
 assert.deepEqual(preview.data.ready,[8,9]);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lesson_content').get().n,0);
 assert.equal(JSON.stringify(preview.data).includes('youtu.be'),false);
 assert.equal(JSON.stringify(preview.data).includes('Private homework'),false);
 const before=db.prepare('SELECT * FROM lessons ORDER BY id').all();
 const applied=call({lessons,apply:true,expected:preview.data.ready});
 assert.equal(applied.statusCode,200);
 assert.equal(applied.data.saved.length,2);
 assert.deepEqual(db.prepare('SELECT * FROM lessons ORDER BY id').all(),before);
 const free=JSON.parse(db.prepare('SELECT content_json FROM lesson_content WHERE lesson_id=9').get().content_json);
 assert.equal(free.tutorials.length,1);
 assert.equal(free.preparation.length,0);assert.equal(free.homework,'');assert.equal(free.examples.length,0);
 assert.equal(call({lessons,apply:true,expected:[8,9]}).statusCode,409);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lesson_content').get().n,2);
 db.close();
});
test('target changes between preview and apply prevent all writes',()=>{
 const {db,call,lessons}=fixture();
 const preview=call({lessons});
 db.prepare('UPDATE lessons SET free=1 WHERE id=8').run();
 assert.equal(call({lessons,apply:true,expected:preview.data.ready}).statusCode,409);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lesson_content').get().n,0);
 assert.equal(call({lessons:[{title:demo,content}]}).statusCode,400);
 db.close();
});
