import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Database from 'better-sqlite3';
import {runVideoCutover} from '../lib/catalog-video-cutover.js';
import {validateLessonContent} from '../lib/learning.js';

function fixture(t){
 const db=new Database(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE courses(id,slug,active); INSERT INTO courses VALUES(1,'legwork-lab',1);
 CREATE TABLE lessons(id INTEGER PRIMARY KEY,course_id,title,free,price,video_url,cover_url,duration,sort_order,published);
 CREATE TABLE lesson_content(lesson_id,content_json,revision);
 CREATE TABLE enrollments(course_id); CREATE TABLE orders(kind,item_id);
 INSERT INTO lessons VALUES(1,1,'Seed 1',0,1500,NULL,'',12,1,1),(2,1,'Seed 2',0,1500,NULL,'',11,2,1),
 (24,1,'Demo',1,0,'https://www.youtube.com/watch?v=abcdefghijk','',11,24,1),
 (25,1,'Restored',0,1500,NULL,'',0,25,0);`);
 for(const table of ['lesson_access','progress','bundle_lessons','homework_reviews','homework_review_drafts','achievement_receipts','student_lesson_notes','private_learning_files','lesson_public_previews','playback_leases','playback_recent_clips'])db.exec('CREATE TABLE '+table+'(lesson_id)');
 const content=validateLessonContent({group:'tutorial',intro:'Original title',preparation:[],tutorials:[{title:'Main',url:'https://www.youtube.com/watch?v=abcdefghijk'}],homework:'Original assignment',examples:[],closing:''});
 db.prepare('INSERT INTO lesson_content VALUES(25,?,1)').run(JSON.stringify(content));
 const source=createHash('sha256').update(JSON.stringify([{title:'Restored',content}])).digest('hex');
 const settings={source,legacy:['Seed 1','Seed 2'],first:25,count:1,clips:1,price:1500,demo:24};
 return {db,settings,published:()=>db.prepare('SELECT id FROM lessons WHERE published=1 ORDER BY id').pluck().all()};
}
test('preview does not change data; apply preserves demo, purchases and all stored rows',t=>{
 const {db,settings,published}=fixture(t);
 db.exec("INSERT INTO orders VALUES('lesson',2)");
 const p=runVideoCutover(db,undefined,settings);
 assert.deepEqual(p.publish,[25]);assert.deepEqual(p.hide,[1]);assert.deepEqual(p.protected,[2]);assert.deepEqual(published(),[1,2,24]);
 assert.equal(JSON.stringify(p).includes('youtu'),false);
 runVideoCutover(db,p.revision,settings);
 assert.deepEqual(published(),[2,24,25]);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lessons').get().n,4);
 assert.equal(db.prepare('SELECT price FROM lessons WHERE id=25').get().price,1500);
 assert.deepEqual(runVideoCutover(db,undefined,settings).publish,[]);
});
test('an order, progress or course access added after preview prevents an outdated apply',t=>{
 const {db,settings,published}=fixture(t);
 const p=runVideoCutover(db,undefined,settings);
 db.exec('INSERT INTO progress VALUES(1)');
 assert.throws(()=>runVideoCutover(db,p.revision,settings),/catalog changed/);
 db.exec('INSERT INTO enrollments VALUES(1)');
 const next=runVideoCutover(db,undefined,settings);
 assert.deepEqual(next.hide,[]);assert.deepEqual(next.protected,[1,2]);
 assert.deepEqual(published(),[1,2,24]);
});
test('wrong saved titles, order, price or changed source fail closed',t=>{
 const {db,settings,published}=fixture(t);
 db.exec('UPDATE lessons SET price=1499 WHERE id=25');
 assert.throws(()=>runVideoCutover(db,undefined,settings),/order, price/);
 db.exec("UPDATE lessons SET title='Unexpected source',price=1500 WHERE id=25");
 assert.throws(()=>runVideoCutover(db,undefined,settings),/original private source/);
 assert.deepEqual(published(),[1,2,24]);
});
