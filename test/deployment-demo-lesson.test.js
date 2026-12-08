import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {demoTitle,publishDeploymentDemoLesson} from '../cloudflare/deployment-demo-lesson.js';
import {selectPlaybackVideo} from '../lib/playback-protection.js';
import {studentLessonContent} from '../lib/learning.js';

const env=(extra={})=>({LEGWORK_DEMO_LESSON_8:JSON.stringify({schema:'legwork-demo-lesson-v1',stage:'production',course_slug:'legwork-lab',lesson_number:8,source_title:'Leg Throw Over the Pole',tutorial_url:'https://youtu.be/abcdefghijk',...extra})});
function database(){
 const db=new DatabaseSync(':memory:');
 db.transaction=fn=>()=>{db.exec('BEGIN');try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}};
 db.exec(`CREATE TABLE courses(id INTEGER PRIMARY KEY,slug TEXT,active INTEGER);
 INSERT INTO courses VALUES(1,'legwork-lab',1);
 CREATE TABLE lessons(id INTEGER PRIMARY KEY,course_id INTEGER,title TEXT,category TEXT,kind TEXT,level TEXT,duration INTEGER,price INTEGER,video_url TEXT,cover_url TEXT,free INTEGER,sort_order INTEGER,published INTEGER,equipment TEXT);
 CREATE TABLE lesson_content(lesson_id INTEGER PRIMARY KEY,curriculum_group TEXT,content_json TEXT,revision INTEGER);
 INSERT INTO lessons(id,course_id,title,free,sort_order,published,price) VALUES
 (1,1,'Prestart · The basics',1,1,1,0),(8,1,'Leg Throw Over the Pole',0,8,1,1500),(9,1,'Paid draft',0,9,0,1700);
 INSERT INTO lesson_content VALUES(8,'tutorial','{}',2);`);
 return db;
}
test('publishes exactly one separate free demo with one authenticated tutorial, preserving all existing lessons',()=>{
 const db=database();
 const rows=()=>db.prepare('SELECT * FROM lessons WHERE id<=9 ORDER BY id').all();
 const before=rows();
 const out=publishDeploymentDemoLesson(db,env(),'production');
 assert.equal(publishDeploymentDemoLesson(db,env(),'production'),null);
 const row=db.prepare('SELECT * FROM lessons WHERE id=?').get(out.id);
 assert.equal(row.title,demoTitle);
 assert.equal(row.published,1);assert.equal(row.free,1);assert.equal(row.price,0);assert.equal(row.video_url,null);
 const raw=db.prepare('SELECT content_json FROM lesson_content WHERE lesson_id=?').get(out.id).content_json;
 assert.equal(selectPlaybackVideo(row,raw,'tutorials-0').url,'https://www.youtube.com/watch?v=abcdefghijk');
 assert.equal(selectPlaybackVideo(row,raw,'preparation-0'),null);
 assert.equal(selectPlaybackVideo(row,raw,'tutorials-1'),null);
 assert.deepEqual(studentLessonContent(JSON.parse(raw)).tutorials,[{title:'Leg Throw Over the Pole'}]);
 assert.deepEqual(rows(),before);
 assert.equal(db.prepare('SELECT revision FROM lesson_content WHERE lesson_id=8').get().revision,2);
 db.close();
});
test('ignores absent bindings and rejects the wrong lesson, stage, clip origin or extra private data without writes',()=>{
 const db=database();
 assert.equal(publishDeploymentDemoLesson(db,{},'production'),null);
 for(const invalid of [{lesson_number:9},{stage:'staging'},{tutorial_url:'http://youtu.be/abcdefghijk'},{tutorial_url:'https://youtu.be.example.org/abcdefghijk'},{homework:'other material'}])
  assert.throws(()=>publishDeploymentDemoLesson(db,env(invalid),'production'));
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lessons').get().n,3);
 db.close();
});
test('rolls back when content cannot be saved; an existing draft with the exact demo title is not promoted',()=>{
 const db=database();
 db.exec("CREATE TRIGGER deny_demo BEFORE INSERT ON lesson_content BEGIN SELECT RAISE(ABORT,'test failure'); END");
 assert.throws(()=>publishDeploymentDemoLesson(db,env(),'production'));
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lessons').get().n,3);
 db.prepare('INSERT INTO lessons(course_id,title,free,published) VALUES(1,?,0,0)').run(demoTitle);
 assert.equal(publishDeploymentDemoLesson(db,env(),'production'),null);
 assert.equal(db.prepare('SELECT published FROM lessons WHERE title=?').get(demoTitle).published,0);
 db.close();
});

test('restores only an already published, empty, zero-price demo without changing its metadata',()=>{
 const db=database();
 const id=Number(db.prepare('INSERT INTO lessons(course_id,title,free,published,price,sort_order) VALUES(1,?,1,1,0,10)').run(demoTitle).lastInsertRowid);
 const before=db.prepare('SELECT * FROM lessons WHERE id=?').get(id);
 assert.deepEqual(publishDeploymentDemoLesson(db,env(),'production'),{id,repaired:true});
 assert.deepEqual(db.prepare('SELECT * FROM lessons WHERE id=?').get(id),before);
 const raw=db.prepare('SELECT content_json FROM lesson_content WHERE lesson_id=?').get(id).content_json;
 assert.equal(selectPlaybackVideo(before,raw,'tutorials-0').url,'https://www.youtube.com/watch?v=abcdefghijk');
 assert.equal(publishDeploymentDemoLesson(db,env(),'production'),null);
 db.close();
});
test('demo repair does not change an existing paid lesson or ambiguous duplicate titles',()=>{
 const db=database();
 db.prepare('INSERT INTO lessons(course_id,title,free,published,price) VALUES(1,?,0,1,1500)').run(demoTitle);
 assert.equal(publishDeploymentDemoLesson(db,env(),'production'),null);
 db.prepare('INSERT INTO lessons(course_id,title,free,published,price) VALUES(1,?,1,1,0)').run(demoTitle);
 assert.equal(publishDeploymentDemoLesson(db,env(),'production'),null);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lesson_content').get().n,1);
 db.close();
});
