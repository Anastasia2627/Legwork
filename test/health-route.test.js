import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHealthRoute} from '../lib/health.js';

test('Health route performs a fresh read-only database probe and keeps the existing HTTP response contract',()=>{
 let route,failAt=null;
 const calls=[];
 const app={get(path,handler){assert.equal(path,'/health');assert.equal(route,undefined);route=handler}};
 const db={prepare(sql){calls.push(['prepare',sql]);assert.equal(sql,'SELECT 1 AS ready');if(failAt==='prepare')throw Error('Fixture unavailable');return {get(){calls.push(['get']);if(failAt==='get')throw Error('Fixture read failed');return {ready:1}}}}};
 const invoke=()=>{
  const response={status:200,headers:{},body:null};
  const res={set(key,value){response.headers[key]=value;return this},status(code){response.status=code;return this},json(body){response.body=body;return this}};
  route({},res);
  return response;
 };
 registerHealthRoute(app,db);
 assert.deepEqual(calls,[],'The probe must run at request time, not at registration');
 assert.deepEqual(invoke(),{status:200,headers:{'Cache-Control':'no-store'},body:{ok:true}});
 failAt='prepare';
 assert.deepEqual(invoke(),{status:503,headers:{},body:{ok:false}});
 failAt='get';
 assert.deepEqual(invoke(),{status:503,headers:{},body:{ok:false}});
 failAt=null;
 assert.deepEqual(invoke(),{status:200,headers:{'Cache-Control':'no-store'},body:{ok:true}});
 assert.deepEqual(calls,[
  ['prepare','SELECT 1 AS ready'],['get'],
  ['prepare','SELECT 1 AS ready'],
  ['prepare','SELECT 1 AS ready'],['get'],
  ['prepare','SELECT 1 AS ready'],['get'],
 ]);
});
