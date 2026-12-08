import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import {publicLessonMetadata,studentLessonContent} from '../lib/learning.js';
import {playbackRiskRows} from '../lib/playback-risk.js';

test('public lesson metadata drops private URLs and video IDs in direct thumbnails',()=>{
 const row=publicLessonMetadata({id:1,title:'Lesson https://youtu.be/abcdefghijk',video_url:'https://youtu.be/abcdefghijk',video_id:'abcdefghijk',content_json:'secret',cover_url:'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',public_preview_url:'https://youtube.com/watch?v=abcdefghijk'});
 assert.equal(row.video_url,undefined);assert.equal(row.video_id,undefined);assert.equal(row.content_json,undefined);assert.equal(row.cover_url,'');assert.equal(row.public_preview_url,'');assert.ok(!JSON.stringify(row).includes('abcdefghijk'));
 const protectedContent=studentLessonContent({tutorials:[{title:'Example',url:'https://youtu.be/abcdefghijk'}],intro:'https://youtu.be/abcdefghijk'});
 assert.deepEqual(protectedContent.tutorials,[{title:'Example'}]);assert.ok(!JSON.stringify(protectedContent).includes('abcdefghijk'));
 assert.equal(publicLessonMetadata({cover_url:'/media/image/123',public_preview_url:'https://example.com/teaser.mp4'}).public_preview_url,'https://example.com/teaser.mp4');
});
test('risk scores require repeated signals and exclude owner and old events',()=>{
 const db=new Database(':memory:');
 try{
  db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,role TEXT); CREATE TABLE security_audit(actor_user_id INTEGER,action TEXT,occurred_at INTEGER); INSERT INTO users VALUES(1,'Learner','student'),(2,'Owner','admin'),(3,'Other','student');");
  const insert=db.prepare('INSERT INTO security_audit VALUES(?,?,?)'),now=1700000000000;
  for(let i=0;i<3;i++){insert.run(1,'playback.concurrent_denied',now-i);insert.run(2,'playback.concurrent_denied',now-i);insert.run(3,'playback.concurrent_denied',now-7200000)}
  insert.run(1,'playback.rate_limited',now);assert.equal(playbackRiskRows(db,now)[0].score,25);
  insert.run(1,'playback.rate_limited',now);assert.deepEqual(playbackRiskRows(db,now).map(x=>[x.user_id,x.score]),[[1,65]]);
 }finally{db.close()}
});
