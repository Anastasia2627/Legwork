import test from 'node:test';
import assert from 'node:assert/strict';
import {renderLazyLessonArtwork} from '../public/public-lesson-artwork.js';

test('retains the exact decorative lazy image markup and delegated attribute escape',()=>{
 let calls=0;
 const markup=renderLazyLessonArtwork('/api/lessons/42/thumbnail',value=>{
  calls++;assert.equal(value,'/api/lessons/42/thumbnail');return value;
 });
 assert.equal(calls,1);
 assert.equal(markup,'<img data-lesson-artwork src="/api/lessons/42/thumbnail" alt="" loading="lazy" decoding="async">');
});

test('raw source is passed unchanged to the existing escaping boundary',()=>{
 const src='x" onload="alert(1)&<';
 const markup=renderLazyLessonArtwork(src,value=>{
  assert.equal(value,src);return 'x&quot; onload=&quot;alert(1)&amp;&lt;';
 });
 assert.equal(markup,'<img data-lesson-artwork src="x&quot; onload=&quot;alert(1)&amp;&lt;" alt="" loading="lazy" decoding="async">');
});

test('source normalization and absence policy remain in the caller',()=>{
 for(const src of [null,undefined,'',0,false]){
  assert.equal(renderLazyLessonArtwork(src,value=>{
   assert.equal(value,src);return '';
  }),'<img data-lesson-artwork src="" alt="" loading="lazy" decoding="async">');
 }
});
