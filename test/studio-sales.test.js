import test from 'node:test';
import assert from 'node:assert/strict';
import {revenueBuckets} from '../lib/studio-sales.js';
test('revenue buckets fill only the requested period and preserve exact sums',()=>{
 const now=Date.parse('2026-12-08T12:00:00Z');
 const rows=[{day:'2026-12-02',amount:200},{day:'2026-12-08',amount:450}];
 for(const granularity of ['day','week','month']){
  const result=revenueBuckets(rows,7,granularity,now);
  assert.equal(result.reduce((sum,row)=>sum+row.amount,0),650);
 }
 assert.equal(revenueBuckets([],7,'day',now).length,7);
 assert.ok(revenueBuckets([],7,'day',now).every(row=>row.amount===0));
});
