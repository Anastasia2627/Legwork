import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {registerSavedClasses} from '../lib/saved-classes.js';
test('account bookmarks merge, remove, isolate and skip drafts',()=>{
 const db=new DatabaseSync(':memory:');
 db.transaction=fn=>fn;
 db.exec('CREATE TABLE users(id INTEGER PRIMARY KEY); CREATE TABLE courses(id INTEGER PRIMARY KEY,active INTEGER); CREATE TABLE lessons(id INTEGER PRIMARY KEY,course_id INTEGER,published INTEGER); INSERT INTO users VALUES(1),(2); INSERT INTO courses VALUES(1,1); INSERT INTO lessons VALUES(1,1,1),(2,1,0)');
 let handle;
 registerSavedClasses({post:(url,auth,cb)=>handle=cb},db,()=>{});
 function send(id,changes,owner=id){
  let result;
  handle({user:{id},body:{owner,changes}},{setHeader(){},status(code){return {json(){result=code}}},json(data){result=data.ids}});
  return result;
 }
 assert.deepEqual(send(1,[[1,true],[2,true]]),[1]);
 assert.deepEqual(send(2,[]),[]);
 assert.equal(send(2,[],1),403);
 assert.equal(send(1,[[1,'false']]),400);
 assert.deepEqual(send(1,[]),[1]);
 assert.deepEqual(send(1,[[1,false]]),[]);
 db.close();
});
