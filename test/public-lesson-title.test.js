import test from 'node:test';
import assert from 'node:assert/strict';
import {stripFreeDemoSuffix} from '../public/public-lesson-title.js';

test('removes just the terminal demo marker, ignoring case and surrounding whitespace',()=>{
 for(const [title,expected] of [
  ['Floor (Free Demo)','Floor'],
  ['Floor\t(fReE DeMo) \n','Floor'],
  ['(Free Demo)',''],
  ['Title (Free Demo) (Free Demo)','Title (Free Demo)'],
  ['(Free Demo) class','(Free Demo) class'],
  ['Title (Free Demo )','Title (Free Demo )'],
  ['Title (Free  Demo)','Title (Free  Demo)'],
  [' ordinary ',' ordinary '],
  ['','']
 ])assert.equal(stripFreeDemoSuffix(title),expected);
});

test('preserves non-English text and leaves HTML escaping to the renderer',()=>{
 assert.equal(stripFreeDemoSuffix('Танець (Free Demo)'),'Танець');
 assert.equal(stripFreeDemoSuffix('¡Clase! (Free Demo)'),'¡Clase!');
 assert.equal(stripFreeDemoSuffix('タイトル (Free Demo)'),'タイトル');
 assert.equal(stripFreeDemoSuffix('Dance & <move> (Free Demo)'),'Dance & <move>');
});

test('retains strict string calls and existing tolerant caller normalization',()=>{
 for(const value of [null,undefined,42,false,{},NaN,0]){
  assert.throws(()=>stripFreeDemoSuffix(value),TypeError);
  assert.equal(stripFreeDemoSuffix(String(value||'')),String(value||''));
 }
});
