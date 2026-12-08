import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceCollections,normalizeCollections} from '../public/practice-collections.js';
const setup=()=>{const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};return {storage,map}};
const allowed=new Set([1,2]);
test('Collections create, rename, persist and isolate; only accessible lessons may be added',()=>{
 const {storage}=setup(),c=practiceCollections(storage,'one');assert.equal(c.create('Floorwork'),'ok');assert.equal(c.create('floorwork'),'duplicate');
 assert.equal(c.add(1,99,allowed),'invalid');assert.equal(c.add(1,1,allowed),'ok');assert.equal(c.add(1,1,allowed),'duplicate');assert.equal(c.rename(1,'Warm-up'),'ok');
 assert.deepEqual(practiceCollections(storage,'one').snapshot().collections,[{id:1,name:'Warm-up',lessons:[1]}]);assert.deepEqual(practiceCollections(storage,'two').snapshot().collections,[]);
 assert.equal(c.removeLesson(1,1),'ok');assert.equal(c.remove(1),'ok');
});
test('Removed planner leaves prior device records intact while collections remain editable',()=>{
 const {storage,map}=setup(),legacy=[{day:'2026-12-07',lesson:1}];
 map.set('one',JSON.stringify({collections:[],schedule:legacy}));
 const c=practiceCollections(storage,'one');
 assert.equal(c.plan,undefined);assert.equal(c.unplan,undefined);
 assert.deepEqual(c.snapshot(),{collections:[]});
 assert.equal(c.create('Warm-up'),'ok');assert.equal(c.add(1,1,allowed),'ok');
 assert.deepEqual(JSON.parse(map.get('one')).schedule,legacy);
 assert.deepEqual(c.snapshot().collections,[{id:1,name:'Warm-up',lessons:[1]}]);
});
test('Storage errors preserve existing data; malformed records are rejected',()=>{
 const {storage,map}=setup(),c=practiceCollections(storage,'one');c.create('Original');const before=map.get('one');storage.setItem=()=>{throw Error('quota')};
 assert.equal(c.rename(1,'Changed'),'storage');assert.equal(map.get('one'),before);assert.equal(c.snapshot().collections[0].name,'Original');
 storage.getItem=()=>{throw Error('read')};assert.equal(c.remove(1),'storage');
 assert.deepEqual(normalizeCollections({collections:[{id:1,name:'X',lessons:[1,1,-1]}],schedule:[{day:'2026-02-31',lesson:1}]}),{collections:[{id:1,name:'X',lessons:[1]}]});
});
