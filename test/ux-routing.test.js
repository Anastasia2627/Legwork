import test from 'node:test';
import assert from 'node:assert/strict';
import {publicRouteKeys,chooseResumeLesson} from '../public/ux-routing.js';
test('auth and policy do not require the lesson catalog unless a bag needs it',()=>{
 assert.deepEqual(publicRouteKeys('login'),['courses','content','media']);
 assert.deepEqual(publicRouteKeys('policy/privacy'),['courses','content']);
 assert.ok(publicRouteKeys('login',{hasCart:true}).includes('lessons'));
 assert.deepEqual(publicRouteKeys(''),['courses','lessons','content','media']);
 assert.equal(publicRouteKeys('',{hasCart:true}).length,5);
 for(const route of ['shop', 'checkout', 'admin/overview','account','study/3'])assert.equal(publicRouteKeys(route).length,5);
});
test('confirmed empty guest course routes do not require bundles but every other relevant route does',()=>{
 const publicCourse=['courses','course','course#prices','course/legwork-lab#prices','course/a-course'];
 for(const route of publicCourse){
  assert.deepEqual(publicRouteKeys(route,{confirmedGuest:true}),['courses','lessons','content','media']);
  assert.equal(publicRouteKeys(route).length,5);
  assert.equal(publicRouteKeys(route,{confirmedGuest:true,hasCart:true}).length,5);
 }
 for(const route of ['shop','bundle/90','checkout?buy=bundle:90','account','study/3','admin/overview'])assert.equal(publicRouteKeys(route,{confirmedGuest:true}).length,5);
});
test('resume honors recent authorized unfinished purchases, ignores inaccessible IDs',()=>{
 const a={id:1},b={id:2},c={id:3},free={id:4};
 const model={purchased:[a,b,c],ordered:[free,a,b,c],progress:new Map([[3,{completed:true}]])};
 assert.equal(chooseResumeLesson(model,[99,4,3,2]),b);
 assert.equal(chooseResumeLesson(model,[99,3]),a);
 assert.equal(chooseResumeLesson({...model,purchased:[],progress:new Map()},[4]),free);
 assert.equal(chooseResumeLesson({purchased:[],ordered:[],progress:new Map()},[]),null);
});
