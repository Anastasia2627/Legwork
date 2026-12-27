import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {registerLessonLinks} from '../lib/lesson-links.js';

test('school demo and ordered prerequisites are owner-controlled and reflect current publication',t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec('CREATE TABLE lessons(id INTEGER PRIMARY KEY); INSERT INTO lessons VALUES(1),(2),(3),(4);');
 db.transaction=fn=>()=>{db.exec('BEGIN');try{fn();db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}};
 const rows=[1,2,3,4].map(id=>({id,title:String(id),free:id===2,playback_ready:id!==4}));
 const publicLessons=()=>structuredClone(rows);
 const auth=()=>{},admin=()=>{};
 let save;
 const app={
  get(){},
  put(path,...middleware){
   assert.deepEqual(middleware.slice(0,2),[auth,admin]);
   save=middleware.at(-1);
  }
 };
 const decorate=registerLessonLinks(app,db,{auth,admin,publicLessons});
 const previous={demo_id:null,prerequisite_ids:[]};
 function write(ids,demo_id=2){
  const res={status(n){this.code=n;return this},json(body){this.body=body}};
  save({params:{id:'1'},body:{previous,prerequisite_ids:ids,demo_id}},res);
  return res;
 }
 for(const ids of [[1],[2,2],[4],[99],[2,3,2,3]])assert.equal(write(ids).code,400);
 assert.equal(write([],3).code,400);
 assert.equal(write([3,2]).body.ok,true);
 assert.equal(write([2]).code,409);
 rows[1].title='Renamed class';
 let result=decorate(publicLessons());
 assert.deepEqual(result[0].prerequisite_ids,[3,2]);
 assert.equal(result[1].featured_demo,true);
 rows[1].sale_paused=1;
 rows.splice(2,1);
 result=decorate(publicLessons());
 assert.equal(result[0].prerequisite_ids,undefined);
 assert.equal(result[1].featured_demo,undefined);
});
