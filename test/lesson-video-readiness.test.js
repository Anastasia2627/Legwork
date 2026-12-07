import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonVideoReadiness} from '../lib/learning.js';

const url='https://www.youtube.com/watch?v=abcdefghijk';
const base={group:'tutorial',intro:'',intro_videos:[],preparation:[],preparation_notes:'',tutorials:[],tutorial_notes:'',homework:'',examples:[],closing:'',closing_videos:[]};
const entry={title:'Main tutorial',url};

test('Legacy and structured main tutorials are equally valid publication sources',()=>{
 assert.deepEqual(lessonVideoReadiness(url,null),{ready:true,structuredCount:0,invalidContent:false});
 assert.deepEqual(lessonVideoReadiness('',JSON.stringify({...base,tutorials:[entry]})),{ready:true,structuredCount:1,invalidContent:false});
 assert.deepEqual(lessonVideoReadiness('',JSON.stringify(base)),{ready:false,structuredCount:0,invalidContent:false});
});

test('Preparation, intro and examples do not replace a missing main tutorial',()=>{
 assert.equal(lessonVideoReadiness('',JSON.stringify({...base,preparation:[entry],intro_videos:[entry],examples:[entry]})).ready,false);
});

test('Malformed saved structured content cannot be marked ready even with a legacy link',()=>{
 for(const raw of ['invalid JSON','{}',JSON.stringify({...base,tutorials:[{title:'Broken',url:'https://example.org/video'}]})]){
  assert.deepEqual(lessonVideoReadiness(url,raw),{ready:false,structuredCount:0,invalidContent:true});
 }
});
