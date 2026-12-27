import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const extract=(start,end)=>{
 const from=source.indexOf(start),to=source.indexOf(end,from);
 assert.ok(from>=0&&to>from,'Expected cache source boundaries');
 return source.slice(from,to);
};
// Exercise the production functions with controlled transport and isolated state.
const factory=new Function('api','state','syncHeader','t','EDITORIAL_DEFAULTS',
 extract('const publicLoaded=new Set()','const publicKeys=')+
 extract('function loadPublicKey(key){','async function ensurePublicData(')+
 extract('async function refreshPublicCatalog(','const mediaInline=')+
 'return {loadPublicKey,invalidatePublicBundles,refreshPublicCatalog,publicLoaded,publicPending};');
const row=id=>({id,title:'Item '+id,slug:'item-'+id});
function fixture(){
 const requests=[];
 const api=path=>new Promise((resolve,reject)=>requests.push({path,resolve,reject}));
 const state={courses:[],lessons:[],bundles:[row(0)],catalogFailed:true,serviceIssue:false};
 let headerSyncs=0;
 const cache=factory(api,state,()=>headerSyncs++,value=>value,{});
 const resolveCatalog=(requests,bundleId)=>{
  for(const r of requests){
   const key=r.path.slice(1);
   r.resolve({[key]:[row(key==='bundles'?bundleId:1)]});
  }
 };
 return {...cache,state,requests,resolveCatalog,headerSyncs:()=>headerSyncs};
}
for(const rejection of [false,true]){
 test('retired bundle GET '+(rejection?'rejection':'success')+' joins one current pending read',async()=>{
  const f=fixture();
  const old=f.loadPublicKey('bundles');
  assert.equal(f.loadPublicKey('bundles'),old);
  f.invalidatePublicBundles();
  assert.deepEqual(f.state.bundles,[]);
  const fresh=f.loadPublicKey('bundles');
  assert.notEqual(old,fresh);
  assert.equal(f.requests.length,2);
  if(rejection)f.requests[0].reject(Error('retired request failed'));
  else f.requests[0].resolve({bundles:[row(10)]});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.publicPending.get('bundles'),fresh);
  assert.equal(f.loadPublicKey('bundles'),fresh);
  assert.equal(f.requests.length,2);
  assert.deepEqual(f.state.bundles,[]);
  assert.equal(f.state.serviceIssue,false);
  f.requests[1].resolve({bundles:[row(20)]});
  assert.deepEqual(await Promise.all([old,fresh]),[true,true]);
  assert.deepEqual(f.state.bundles,[row(20)]);
  assert.equal(f.publicPending.has('bundles'),false);
  assert.equal(await f.loadPublicKey('bundles'),true);
  assert.equal(f.requests.length,2);
 });
}
test('retired success after fresh GET settles cannot restore old bundle state',async()=>{
 const f=fixture(),old=f.loadPublicKey('bundles');
 f.invalidatePublicBundles();
 const fresh=f.loadPublicKey('bundles');
 f.requests[1].resolve({bundles:[row(20)]});
 await fresh;
 f.requests[0].resolve({bundles:[row(10)]});
 assert.equal(await old,true);
 assert.deepEqual(f.state.bundles,[row(20)]);
 assert.equal(f.requests.length,2);
});
for(const rejection of [false,true]){
 test('direct catalog refresh retries invalidated '+(rejection?'rejection':'success')+' only while route current',async()=>{
  const f=fixture(),run=f.refreshPublicCatalog(()=>true);
  assert.equal(f.requests.length,3);
  f.invalidatePublicBundles();
  if(rejection){
   f.requests[2].reject(Error('retired bundle read failed'));
   f.resolveCatalog(f.requests.slice(0,2),10);
  }else f.resolveCatalog(f.requests.slice(0,3),10);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.requests.length,6);
  assert.deepEqual(f.state.bundles,[]);
  assert.equal(f.headerSyncs(),0);
  f.resolveCatalog(f.requests.slice(3),20);
  assert.equal(await run,true);
  assert.deepEqual(f.state.bundles,[row(20)]);
  assert.equal(f.headerSyncs(),1);
  assert.equal(f.state.catalogFailed,false);
 });
}
test('direct refresh loses current route before invalidated GET settles; no retry or stale application',async()=>{
 const f=fixture();let current=true;
 const run=f.refreshPublicCatalog(()=>current);
 f.invalidatePublicBundles();current=false;
 f.resolveCatalog(f.requests.slice(),10);
 assert.equal(await run,false);
 assert.equal(f.requests.length,3);
 assert.deepEqual(f.state.bundles,[]);
 assert.deepEqual(f.state.courses,[]);
 assert.equal(f.publicLoaded.size,0);
 assert.equal(f.headerSyncs(),0);
});
test('direct retired rejection with stale route never retries or updates state',async()=>{
 const f=fixture();let current=true;
 const run=f.refreshPublicCatalog(()=>current);
 f.invalidatePublicBundles();current=false;
 f.requests[2].reject(Error('retired read failed'));
 f.resolveCatalog(f.requests.slice(0,2),10);
 await assert.rejects(run,/retired read failed/);
 assert.equal(f.requests.length,3);
 assert.deepEqual(f.state.bundles,[]);
 assert.equal(f.headerSyncs(),0);
});

test('recovery clears only the matching error and rejects malformed catalog data',async()=>{
 const f=fixture();
 for(const key of ['lessons','bundles']){
  const pending=f.loadPublicKey(key);
  f.requests.at(-1).resolve({[key]:[{id:1}]});
  assert.equal(await pending,false);
 }
 for(const key of ['lessons','bundles']){
  const pending=f.loadPublicKey(key);
  f.requests.at(-1).resolve({[key]:[row(1)]});
  assert.equal(await pending,true);
  assert.equal(f.state.serviceIssue,key==='lessons');
 }
});
