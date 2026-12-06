import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chooseImportBatch} from '../public/admin-lesson-content.js';

const entry=(index,intro='',reason='')=>({index,reason,target:{id:index+1},row:{content:{intro}}});

test('auto-selection skips protected/unmapped rows and enforces the 25-lesson limit',()=>{
 const entries=[entry(0,'','Existing structured content'),{...entry(1),target:null},...Array.from({length:30},(_,i)=>entry(i+2))];
 assert.deepEqual(chooseImportBatch(entries),Array.from({length:25},(_,i)=>i+2));
});

test('auto-selection measures UTF-8 payload and can skip an oversized entry',()=>{
 const entries=[entry(0,'é'.repeat(30000)),entry(1,'é'.repeat(20000)),entry(2,'small')];
 assert.deepEqual(chooseImportBatch(entries),[0,2]);
 assert.deepEqual(chooseImportBatch([entry(0,'x'.repeat(100000))]),[]);
});
