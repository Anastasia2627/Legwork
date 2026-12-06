import test from 'node:test';
import assert from 'node:assert/strict';
import {threePlusOnePrice} from '../lib/bundles.js';
test('3+1 is a fixed four-class bundle discounted by the least expensive class',()=>{
 const rows=[{id:1,price:1500},{id:2,price:2500},{id:3,price:1000},{id:4,price:2000}];
 assert.deepEqual(threePlusOnePrice(rows),{original:7000,discount:1000,price:6000});
 assert.throws(()=>threePlusOnePrice(rows.slice(1)));
 assert.throws(()=>threePlusOnePrice([rows[0],rows[0],rows[2],rows[3]]));
 assert.throws(()=>threePlusOnePrice([...rows.slice(0,3),{id:4,price:0}]));
 assert.throws(()=>threePlusOnePrice([...rows.slice(0,3),undefined]));
});
