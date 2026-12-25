import test from 'node:test';
import assert from 'node:assert/strict';
import {mockStudentAccountBoot} from '../e2e/helpers/student-account-boot.js';

test('synthetic boot fixture is loopback-only and supports exact account read shapes',async()=>{
 const routes=[];
 const page={route:async(match,handle)=>routes.push({match,handle})};
 const user=await mockStudentAccountBoot(page,{id:88,name:'Fixture'});
 assert.deepEqual(user,{id:88,name:'Fixture',role:'student'});
 assert.equal(routes.length,4);
 async function request(path,method='GET',body,origin='http://127.0.0.1:3000'){
  const match=routes.find(r=>r.match(new URL(path,origin)));
  if(!match)return 'unmatched';
  return match.handle({request:()=>({method:()=>method,postDataJSON:()=>{if(body instanceof Error)throw body;return body}}),fallback:()=> 'fallback',fulfill:({json,headers})=>{assert.equal(headers['Cache-Control'],'private, no-store');return json}});
 }
 assert.deepEqual(await request('/api/me'),{user,features:{}});
 assert.deepEqual(await request('/api/account/notifications'),{items:[],unread:0});
 assert.deepEqual(await request('/api/account/saved-classes','POST',{owner:88,changes:[]}),{ids:[]});
 assert.deepEqual(await request('/api/account/practice-collections','POST',{owner:88}),{revision:0,collections:[]});
 assert.equal(await request('/api/account/saved-classes','POST',{owner:88,changes:[[1,true]]}),'fallback');
 assert.equal(await request('/api/account/saved-classes','POST',{owner:89,changes:[]}),'fallback');
 assert.equal(await request('/api/account/practice-collections','POST',{owner:88,revision:0,collections:[]}),'fallback');
 assert.equal(await request('/api/account/practice-collections','POST',{owner:89}),'fallback');
 assert.equal(await request('/api/account/saved-classes','POST',new Error('Invalid JSON')),'fallback');
 assert.equal(await request('/api/me','POST'),'fallback');
 assert.equal(await request('/api/account/saved-classes'),'fallback');
 for(const path of ['/api/auth/login','/api/account/notifications/read','/api/dashboard','/api/payments/mine','/api/learning/1','/api/account/activity'])assert.equal(await request(path),'unmatched');
 assert.equal(await request('/api/me','GET',undefined,'https://example.invalid'),'unmatched');
 await assert.rejects(mockStudentAccountBoot(page,{origin:'https://example.invalid'}),/loopback/);
 assert.equal(routes.length,4);
});
