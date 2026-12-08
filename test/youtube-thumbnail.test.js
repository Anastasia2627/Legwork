import test from 'node:test';
import assert from 'node:assert/strict';
import {createYoutubeThumbnailLoader} from '../lib/youtube-thumbnail.js';
test('Thumbnail loader uses a fixed origin and deduplicates concurrent requests',async()=>{
 let calls=0;const id='abcdefghijk';const bytes=Uint8Array.from([255,216,1,2,255,217]);
 const load=createYoutubeThumbnailLoader(async(url,options)=>{calls++;assert.equal(url,'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg');assert.equal(options.redirect,'error');return new Response(bytes,{headers:{'content-type':'image/jpeg'}})});
 const [a,b]=await Promise.all([load(id),load(id)]);assert.deepEqual(a,bytes);assert.deepEqual(b,bytes);assert.equal(calls,1);assert.deepEqual(await load(id),bytes);assert.equal(calls,1);assert.equal(await load('https://example.org'),null);
});
test('Thumbnail loader rejects nonimages and oversized content',async()=>{
 const id='abcdefghijk';for(const response of [new Response('bad',{headers:{'content-type':'text/html'}}),new Response('bad',{headers:{'content-type':'image/jpeg'}}),new Response(new Uint8Array(600*1024),{headers:{'content-type':'image/jpeg'}})]){const load=createYoutubeThumbnailLoader(async()=>response);assert.equal(await load(id),null)}
});
