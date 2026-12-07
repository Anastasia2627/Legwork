import test from 'node:test';
import assert from 'node:assert/strict';
import {isShopHash,isDetailHash,normalizeShopReturn,shopReturnStore} from '../public/shop-return.js';
test('Only exact internal catalog and detail routes can be restored',()=>{
 assert.equal(isShopHash('#/shop?q=leg&sort=title'),true);
 assert.equal(isShopHash('#/shopper'),false);assert.equal(isShopHash('#/shop?x=#bad'),false);
 assert.equal(isDetailHash('#/bundle/10'),true);assert.equal(isDetailHash('#/lesson/1?x=1'),false);
 assert.equal(normalizeShopReturn({hash:'https://elsewhere.example',detail:'',y:1}),null);
 assert.deepEqual(normalizeShopReturn({hash:'#/shop?q=leg',detail:'#/lesson/1',y:125.3,rails:[-3,100,Infinity]}),{hash:'#/shop?q=leg',detail:'#/lesson/1',y:125,rails:[0,100,0]});
});
test('Navigation context persists in session storage and degrades safely when unavailable',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const store=shopReturnStore(storage),value={hash:'#/shop?sort=title',detail:'#/lesson/1',y:200,rails:[20]};
 store.save(value);assert.deepEqual(shopReturnStore(storage).read(),value);
 storage.getItem=()=>{throw Error('unavailable')};assert.deepEqual(store.read(),value);
 store.save(null);assert.equal(store.read(),null);
});

test('Write failure keeps the current navigation context in memory',()=>{
 const store=shopReturnStore({getItem:()=>null,setItem:()=>{throw Error('quota')}}),value={hash:'#/shop?q=leg',detail:'#/lesson/1',y:20,rails:[]};
 store.save(value);assert.deepEqual(store.read(),value);
});
