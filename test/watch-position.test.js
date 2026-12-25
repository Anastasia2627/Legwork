import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {watchPositions} from '../lib/watch-position.js';
test('resume is private, bound to a clip and cleared on completion',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE users(id INTEGER PRIMARY KEY); CREATE TABLE lessons(id INTEGER PRIMARY KEY); INSERT INTO users VALUES(1),(2); INSERT INTO lessons VALUES(4)');
 const store=watchPositions(db);
 const row={user_id:1,lesson_id:4,clip:'main',source_digest:'a'};
 store.save(row,42);
 for(const invalid of [null,-1,2.2,90000,'30',undefined])store.save(row,invalid);
 assert.equal(store.read(1,4,'main','a'),42);
 assert.equal(store.read(2,4,'main','a'),0);
 assert.equal(store.read(1,4,'extra','a'),0);
 assert.equal(store.read(1,4,'main','b'),0);
 store.save(row,0);
 assert.equal(store.read(1,4,'main','a'),0);
 db.close();
});
