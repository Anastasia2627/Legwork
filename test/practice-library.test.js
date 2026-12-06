import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceLibrary} from '../public/practice-library.js';
test('Device practice lists persist, deduplicate, and isolate accounts',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const a=practiceLibrary(1,storage),b=practiceLibrary(2,storage),guest=practiceLibrary(null,storage);
 assert.equal(a.toggle('saved',8),true);assert.equal(a.has('saved',8),true);
 assert.deepEqual(b.list('saved'),[]);assert.deepEqual(guest.list('saved'),[]);
 assert.equal(practiceLibrary(1,storage).has('saved',8),true);
 assert.equal(a.toggle('saved',8),false);assert.equal(a.toggle('review',-1),false);
 a.visit('recent',8);a.visit('recent',9);a.visit('recent',8);assert.deepEqual(a.list('recent'),[8,9]);
 for(let i=1;i<=30;i++)a.visit('studied',i);assert.equal(a.list('studied').length,20);
 map.set('legwork_practice_v1_2','{"saved":[1,1,"2",-1]}');assert.deepEqual(b.list('saved'),[1]);
});
test('Practice lists still work when browser storage is unavailable',()=>{
 const storage={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
 const a=practiceLibrary(1,storage);a.toggle('review',5);assert.equal(a.has('review',5),true);
});
