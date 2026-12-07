import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceCollections,normalizeCollections,dateRange} from '../public/practice-collections.js';
const setup=()=>{const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};return {storage,map}};
const now=()=>new Date(2026,11,7,12),allowed=new Set([1,2]);
test('Collections create, rename, persist and isolate; only accessible lessons may be added',()=>{
 const {storage}=setup(),c=practiceCollections(storage,'one',now);assert.equal(c.create('Floorwork'),'ok');assert.equal(c.create('floorwork'),'duplicate');
 assert.equal(c.add(1,99,allowed),'invalid');assert.equal(c.add(1,1,allowed),'ok');assert.equal(c.add(1,1,allowed),'duplicate');assert.equal(c.rename(1,'Warm-up'),'ok');
 assert.deepEqual(practiceCollections(storage,'one',now).snapshot().collections,[{id:1,name:'Warm-up',lessons:[1]}]);assert.deepEqual(practiceCollections(storage,'two',now).snapshot().collections,[]);
 assert.equal(c.removeLesson(1,1),'ok');assert.equal(c.remove(1),'ok');
});
test('Training dates are local; plans do not alter actual completion',()=>{
 const {storage}=setup(),c=practiceCollections(storage,'one',now);assert.deepEqual(dateRange(now()),{min:'2026-12-07',max:'2027-03-07'});
 for(const day of ['2026-12-06','2027-02-30','2027-03-08'])assert.equal(c.plan(day,1,allowed),'invalid');
 assert.equal(c.plan('2026-12-07',99,allowed),'invalid');assert.equal(c.plan('2026-12-07',1,allowed),'ok');assert.equal(c.plan('2026-12-07',1,allowed),'duplicate');
 assert.deepEqual(c.snapshot().schedule,[{day:'2026-12-07',lesson:1}]);assert.equal(c.unplan('2026-12-07',1),'ok');
});
test('Storage errors preserve existing data; malformed records are rejected',()=>{
 const {storage,map}=setup(),c=practiceCollections(storage,'one',now);c.create('Original');const before=map.get('one');storage.setItem=()=>{throw Error('quota')};
 assert.equal(c.rename(1,'Changed'),'storage');assert.equal(map.get('one'),before);assert.equal(c.snapshot().collections[0].name,'Original');
 storage.getItem=()=>{throw Error('read')};assert.equal(c.remove(1),'storage');
 assert.deepEqual(normalizeCollections({collections:[{id:1,name:'X',lessons:[1,1,-1]}],schedule:[{day:'2026-02-31',lesson:1}]}),{collections:[{id:1,name:'X',lessons:[1]}],schedule:[]});
});
