import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {registerPracticeCollections} from '../lib/practice-collections.js';
import {practiceCollections} from '../public/practice-collections.js';
test('collections isolate accounts, protect against stale writes, and validate input',()=>{
 const db=new DatabaseSync(':memory:');db.transaction=fn=>fn;
 db.exec('CREATE TABLE users(id INTEGER PRIMARY KEY); INSERT INTO users VALUES(1),(2)');
 let handler;registerPracticeCollections({post:(path,auth,cb)=>handler=cb},db,()=>{});
 const request=(id,payload)=>{let result;handler({user:{id},body:{owner:id,...payload}},{setHeader(){},status(code){return {json(){result=code}}},json(data){result=data}});return result};
 const collections=[{id:1,name:'Floorwork',lessons:[7,8]}];
 assert.deepEqual(request(1,{}),{revision:0,collections:[]});
 assert.deepEqual(request(1,{revision:0,collections}),{revision:1,collections});
 assert.deepEqual(request(2,{}),{revision:0,collections:[]});
 assert.equal(request(2,{owner:1}),403);
 assert.equal(request(1,{revision:1,collections:[{id:1,name:'',lessons:[]}]}),400);
 assert.equal(request(1,{revision:0,collections:[]}).conflict,true);
 assert.deepEqual(request(1,{}),{revision:1,collections});db.close();
});
test('device collections keep existing data and import to an empty account',async()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const local=practiceCollections(storage,'a');assert.equal(local.create('Floorwork'),'ok');
 let account={revision:0,collections:[]};
 const remote=practiceCollections(storage,'a',{current:()=>true,send:async payload=>{if(payload.revision!==undefined){assert.equal(payload.revision,account.revision);account={revision:account.revision+1,collections:payload.collections}}return structuredClone(account)}});
 await remote.sync();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(account.revision,1);assert.equal(account.collections[0].name,'Floorwork');
 const second=practiceCollections(storage,'b',{current:()=>true,send:async()=>structuredClone(account)});
 await second.sync();assert.equal(second.snapshot().collections[0].name,'Floorwork');
});
