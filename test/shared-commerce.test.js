import test from 'node:test';
import assert from 'node:assert/strict';
import {canResumePayment,resumeDeadline,money} from '../public/commerce.js';
import {readBag,saveBag} from '../public/cart-storage.js';
import {uploadHomework} from '../public/homework-upload.js';

test('both types of bag entries survive a failed write together',()=>{
 const store=new Map([['legwork_cart','[2,2]'],['legwork_bundle_cart','[6]']]);
 const storage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
 assert.deepEqual(readBag(storage),{cart:[2],bundleCart:[6],empty:false});
 assert.equal(saveBag(storage,{cart:[3],bundleCart:[7]}),true);
 storage.setItem=()=>{throw Error('Quota')};
 assert.equal(saveBag(storage,{cart:[],bundleCart:[]}),false);
 assert.deepEqual(readBag(storage),{cart:[3],bundleCart:[7],empty:false});
 assert.equal(readBag(null).empty,false);
});

test('provider expiry is exclusive and a server deadline takes precedence',()=>{
 for(const [provider,hours] of [['stripe',22],['wayforpay',24]]){
  const row={provider,order_epoch:100,status:'pending'};
  const end=(100+hours*3600)*1000;
  assert.equal(resumeDeadline(row)*1000,end);
  assert.equal(canResumePayment(row,end-1),true);
  assert.equal(canResumePayment(row,end),false);
  assert.equal(canResumePayment({...row,resume_until:0},end-1),false);
  assert.equal(canResumePayment({...row,status:'approved'},end-1),false);
 }
 assert.equal(money(1050),'$10.50');
 assert.equal(money(1000),'$10');
 assert.equal(money(null),'—');
});

test('invalid files never reach the server and ambiguous upload responses fail',async t=>{
 const send=file=>uploadHomework({file,id:1,lang:'en'});
 const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({ok:true,homework_url:' '}));
 await assert.rejects(send({size:2,type:'text/plain'}),/Only PDF/);
 await assert.rejects(send({size:1024*1024+1,type:'image/png'}),/Only PDF/);
 assert.equal(fetch.mock.callCount(),0);
 await assert.rejects(send({size:12,type:'image/png'}),/could not be confirmed/);
});
