import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import {registerPlaybackProtection,PLAYBACK_GRANT_LIMIT,UNIQUE_CLIP_LIMIT} from '../lib/playback-protection.js';
import {youtubeEmbedUrl,youtubeErrorKind} from '../public/youtube-player.js';

test('embed parameters retain native player and bind API to school origin',()=>{
 const url=new URL(youtubeEmbedUrl('abcdefghijk','https://school.example'));
 assert.equal(url.hostname,'www.youtube-nocookie.com');
 assert.equal(url.searchParams.get('origin'),'https://school.example');
 assert.equal(url.searchParams.get('enablejsapi'),'1');
 assert.equal(url.searchParams.get('playsinline'),'1');
 assert.equal(url.searchParams.get('controls'),'1');
 assert.equal(url.searchParams.get('fs'),'1');
 const custom=new URL(youtubeEmbedUrl('abcdefghijk','https://school.example',true));
 assert.equal(custom.searchParams.get('controls'),'0');
 assert.equal(custom.searchParams.get('disablekb'),'1');
 assert.equal(custom.searchParams.get('fs'),'0');
 assert.throws(()=>youtubeEmbedUrl('invalid/id','https://school.example'));
 assert.equal(youtubeErrorKind(150),'embedding');
 assert.equal(youtubeErrorKind(100),'missing');
 assert.equal(youtubeErrorKind(153),'configuration');
});
test('per-account grant limit survives stopping and restarting playback',()=>{
 const db=new Database(':memory:');
 try{
  db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY); CREATE TABLE lessons(id INTEGER PRIMARY KEY,title TEXT,video_url TEXT); CREATE TABLE lesson_content(lesson_id INTEGER PRIMARY KEY,content_json TEXT); INSERT INTO users VALUES(1,'Student'); INSERT INTO sessions VALUES('session-a'); INSERT INTO lessons VALUES(1,'Lesson','https://www.youtube.com/watch?v=abcdefghijk');");
  const routes=new Map(),app={post:(p,...h)=>routes.set(p,h.at(-1)),get:()=>{}};
  registerPlaybackProtection(app,db,{auth(){},admin(){},access:()=>true,sessionBinding:()=> 'session-a'});
  function call(path,body){
   let result={status:200,headers:{},body:null};const res={setHeader:(k,v)=>result.headers[k]=v,status(n){result.status=n;return this},json(x){result.body=x;return this}};
   routes.get(path)({user:{id:1},params:{id:'1'},body},res);return result;
  }
  const start='/api/learning/:id/playback',stop='/api/learning/playback/stop',payload={client_id:'a'.repeat(32),clip:'main'};
  for(let i=0;i<PLAYBACK_GRANT_LIMIT;i++){
   const r=call(start,payload);assert.equal(r.status,200);assert.equal(r.headers['Cache-Control'],'private, no-store');call(stop,{lease_id:r.body.lease_id});
  }
  const denied=call(start,payload);assert.equal(denied.status,429);assert.equal(denied.body.code,'PLAYBACK_RATE_LIMIT');assert.equal(denied.body.video_id,undefined);
  db.prepare('UPDATE playback_grant_limits SET window_start=0 WHERE user_id=1').run();
  assert.equal(call(start,payload).status,200);
 }finally{db.close()}
});

test('revoking access or changing a clip source prevents renewal, even on the same account',()=>{
 const db=new Database(':memory:');
 try{
  db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY); CREATE TABLE lessons(id INTEGER PRIMARY KEY,title TEXT,video_url TEXT); CREATE TABLE lesson_content(lesson_id INTEGER PRIMARY KEY,content_json TEXT); INSERT INTO users VALUES(1,'Student'); INSERT INTO sessions VALUES('session-a'),('session-b'); INSERT INTO lessons VALUES(1,'Lesson','https://www.youtube.com/watch?v=abcdefghijk');");
  const routes=new Map(),app={post:(p,...h)=>routes.set(p,h.at(-1)),get:()=>{}};
  let allowed=true,session='session-a';
  registerPlaybackProtection(app,db,{auth(){},admin(){},access:()=>allowed,sessionBinding:()=>session});
  function call(path,body,id=1){
   const result={status:200,headers:{},body:null};const res={setHeader:(k,v)=>result.headers[k]=v,status(n){result.status=n;return this},json(x){result.body=x;return this}};
   routes.get(path)({user:{id:1},params:{id:String(id)},body},res);return result;
  }
  const start='/api/learning/:id/playback',beat='/api/learning/playback/heartbeat',payload={client_id:'a'.repeat(32),clip:'main'};
  const r=call(start,payload);assert.equal(r.status,200);
  session='session-b';assert.equal(call(start,payload).status,409);assert.equal(call(beat,{lease_id:r.body.lease_id}).status,409);
  session='session-a';assert.equal(call(beat,{lease_id:r.body.lease_id}).status,200);
  db.prepare('UPDATE lessons SET video_url=? WHERE id=1').run('https://youtu.be/abcdefghijX');
  assert.equal(call(beat,{lease_id:r.body.lease_id}).status,409);
  const renewed=call(start,payload);assert.equal(renewed.body.video_id,'abcdefghijX');
  allowed=false;assert.equal(call(beat,{lease_id:renewed.body.lease_id}).status,409);
  const denied=call(start,payload);assert.equal(denied.status,403);assert.equal(denied.body.video_id,undefined);
  allowed=true;
  const insert=db.prepare('INSERT INTO lessons VALUES(?,?,?)');
  for(let id=2;id<=UNIQUE_CLIP_LIMIT+1;id++)insert.run(id,'Lesson '+id,'https://youtu.be/abcdefghijX');
  for(let id=2;id<=UNIQUE_CLIP_LIMIT;id++){
   db.prepare('UPDATE playback_grant_limits SET window_start=0 WHERE user_id=1').run();
   assert.equal(call(start,payload,id).status,200);
  }
  db.prepare('UPDATE playback_grant_limits SET window_start=0 WHERE user_id=1').run();
  assert.equal(call(start,payload,UNIQUE_CLIP_LIMIT+1).status,429);
  assert.equal(call(start,payload,1).status,200);
 }finally{db.close()}
});
