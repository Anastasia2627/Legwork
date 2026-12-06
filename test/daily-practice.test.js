import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyPracticePlan,normalizePracticeOptions} from '../public/daily-practice.js';
const lesson=(id,duration)=>({id,duration,title:'Class '+id});
const ordered=[lesson(1,8),lesson(2,14),lesson(3,6),lesson(4,30),lesson(5,0)];
const model={ordered,purchased:[ordered[0],ordered[1]],progress:new Map([[3,{completed:true}]])};
test('Plan prioritizes marked accessible lessons and never exceeds the budget',()=>{
 const p=dailyPracticePlan({model,repeatIds:[99,3],rating:id=>id===2?'difficult':'',options:{budget:20,goal:'balanced'}});
 assert.deepEqual(p.rows.map(r=>r.id),[3,1]);assert.equal(p.total,14);
 assert.equal(p.rows[0].reason,'marked');assert.equal(p.rows[1].reason,'next');
});
test('Continue excludes completed, prioritizes purchased, and review only includes relevant lessons',()=>{
 const p=dailyPracticePlan({model,repeatIds:[3],options:{budget:20,goal:'continue'}});
 assert.deepEqual(p.rows.map(r=>r.id),[1]);assert.equal(p.total,8);
 const q=dailyPracticePlan({model,repeatIds:[3,99],options:{budget:10,goal:'repeat'}});
 assert.deepEqual(q.rows.map(r=>r.id),[3]);
});
test('No fitting class is reported separately; unknown duration and empty lists stay honest',()=>{
 const p=dailyPracticePlan({model:{ordered:[lesson(1,25),lesson(2,0)]},options:{budget:10,goal:'balanced'}});
 assert.equal(p.total,0);assert.equal(p.rows.length,0);assert.equal(p.alternative.id,1);
 const q=dailyPracticePlan({model:{ordered:[lesson(2,0)]}});assert.equal(q.alternative.duration,null);
 const e=dailyPracticePlan({model:{ordered:[]}});assert.equal(e.available,0);assert.equal(e.alternative,null);
 assert.deepEqual(normalizePracticeOptions({budget:999,goal:'other'}),{budget:20,goal:'balanced'});
});

test('Balanced mode mixes learning and review when possible, but retains review when no pair fits',()=>{
 const model={ordered:[lesson(1,8),lesson(2,8),lesson(3,8)],progress:new Map([[1,{completed:true}],[2,{completed:true}]])};
 const a=dailyPracticePlan({model,repeatIds:[1,2],options:{budget:20,goal:'balanced'}});
 assert.deepEqual(a.rows.map(r=>r.id),[1,3]);assert.equal(a.total,16);
 const b=dailyPracticePlan({model,repeatIds:[1,2],options:{budget:10,goal:'balanced'}});assert.deepEqual(b.rows.map(r=>r.id),[1]);
});
