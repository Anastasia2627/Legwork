import test from 'node:test';
import assert from 'node:assert/strict';
import {durationMinutes,bundleDuration,compareDuration,metadataText} from '../public/catalog-metadata.js';
test('Missing durations and equipment remain unknown',()=>{
 for(const value of [null,undefined,'',false,0,-1,'NaN',601,12.5])assert.equal(durationMinutes(value),null);
 assert.equal(durationMinutes('20'),20);assert.equal(durationMinutes(12),12);assert.equal(metadataText(null),'');assert.equal(metadataText(' Pole '),'Pole');
});
test('Bundle totals require every listed duration; unknown durations sort last',()=>{
 const lessons=[{id:1,duration:10},{id:2,duration:20},{id:3,duration:null}];
 assert.equal(bundleDuration({lesson_ids:[1,2]},lessons),30);
 for(const lesson_ids of [[1,3],[1,99],[1,1],[]])assert.equal(bundleDuration({lesson_ids},lessons),null);
 assert.deepEqual([null,30,10,null,20].sort(compareDuration),[10,20,30,null,null]);
});
