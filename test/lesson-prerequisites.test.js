import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedPrerequisites} from '../public/lesson-prerequisites.js';
test('Suggested preparation uses only explicit, existing, ready public lesson IDs',()=>{
 const rows=[1,2,3,4,5,6,7,8].map(id=>({id,title:'Class '+id,playback_ready:id!==3,sale_paused:id===4?1:0,published:id===5?0:1}));
 assert.deepEqual(approvedPrerequisites({id:1},rows),[]);
 assert.deepEqual(approvedPrerequisites({id:1,prerequisite_ids:[1,2,2,3,4,5,99,'6',6,7,8]},rows).map(row=>row.id),[2,6,7]);
 assert.deepEqual(approvedPrerequisites({id:1,prerequisite_ids:[2]},[{id:2,title:'Unknown readiness'}]),[]);
});
