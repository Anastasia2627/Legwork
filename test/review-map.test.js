import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewMap} from '../public/review-map.js';
test('Only accessible distinct lessons contribute, completion and reflection are independent',()=>{
 const data=reviewMap({model:{ordered:[{id:1,course_id:1,title:'A'},{id:2,course_id:1,title:'B'},{id:3,course_id:2,title:'C'},{id:3,course_id:2,title:'Duplicate'}],progress:new Map([[1,{completed:1}],[2,{completed:false}],[99,{completed:true}]])},courseNames:new Map([[1,'Course A']]),rating:id=>({1:'difficult',2:'comfortable',3:'invalid'})[id],repeatIds:[1,3,99]});
 assert.deepEqual(data.totals,{available:3,completed:1,review:2,assessed:2});
 assert.equal(data.groups[0].title,'Course A');assert.equal(data.groups[0].completed,1);assert.equal(data.groups[0].review,1);
 assert.equal(data.groups[0].rows[0].completed,true);assert.equal(data.groups[0].rows[0].reflection,'difficult');
 assert.equal(data.groups[0].rows[1].completed,false);assert.equal(data.groups[0].rows[1].review,false);
 assert.equal(data.groups[1].rows[0].reflection,'');
});
test('Empty library has no progress claim',()=>assert.deepEqual(reviewMap({model:{ordered:[]}}),{groups:[],totals:{available:0,completed:0,review:0,assessed:0}}));
