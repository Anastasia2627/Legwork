import Database from 'better-sqlite3';
import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import net from 'node:net';import crypto from 'node:crypto';
import {stripeReadiness} from '../lib/stripe-checkout.js';
const key='rk_test_fixture_never_live_123',secret='whsec_fixture_never_live_123';
const config={NODE_ENV:'test',SITE_ORIGIN:'http://127.0.0.1:1234',PAYMENT_PROVIDER:'stripe',STRIPE_MODE:'test',STRIPE_SECRET_KEY:key,STRIPE_WEBHOOK_SECRET:secret,STRIPE_CHECKOUT_PAUSED:'false'};
test('Stripe configuration is fail closed and test mode is isolated',()=>{
 assert.equal(stripeReadiness(config).enabled,true);assert.equal(stripeReadiness({...config,STRIPE_CHECKOUT_PAUSED:''}).enabled,false);assert.equal(stripeReadiness({...config,STRIPE_CHECKOUT_PAUSED:'true'}).callbacks_enabled,true);
 assert.equal(stripeReadiness({...config,NODE_ENV:'production',SITE_ORIGIN:'https://example.test'}).enabled,false);assert.equal(stripeReadiness({...config,DEPLOYMENT_STAGE:'production'}).enabled,false);assert.equal(stripeReadiness({...config,STRIPE_WEBHOOK_SECRET:''}).enabled,false);assert.ok(!JSON.stringify(stripeReadiness(config)).includes(secret));
});
const port=()=>new Promise(r=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p))})});
const signed=(event,now=Math.floor(Date.now()/1000))=>{const raw=JSON.stringify(event);return {raw,signature:`t=${now},v1=${crypto.createHmac('sha256',secret).update(`${now}.${raw}`).digest('hex')}`}};
test('Stripe mocked sessions: USD price, no double checkout, ownership, genuine callback, replay, refund and expiry',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'legwork-stripe-test-')),mock=path.join(dir,'stripe.json'),p=await port(),base='http://127.0.0.1:'+p;
 const child=spawn(process.execPath,['--import','./test/fixtures/stripe-provider.mjs','server.js'],{env:{...process.env,...config,DEPLOYMENT_STAGE:'',PORT:String(p),SITE_ORIGIN:base,DATABASE_PATH:path.join(dir,'test.sqlite'),ADMIN_PASSWORD:'LocalStripeAdminPassword-12345',SESSION_SECRET:'local-stripe-test-key-long-enough-only',MOCK_STRIPE_STATE:mock},stdio:['ignore','ignore','pipe']});
 let err='';child.stderr.on('data',d=>err+=String(d));
 const call=async(route,{method='GET',body,cookie,headers={}}={})=>{const r=await fetch(base+route,{method,headers:{...headers,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}};
 const webhook=async(event,{signature,old=false}={})=>{const s=signed(event,old?Math.floor(Date.now()/1000)-1000:undefined);const r=await fetch(base+'/api/payments/stripe/webhook',{method:'POST',headers:{'Content-Type':'application/json','Stripe-Signature':signature??s.signature},body:s.raw});return r.status};
 const evt=(id,type,object,livemode=false)=>({id:'evt_'+id,type,livemode,data:{object}});
 const states={};const state=async(id,value)=>{states[id]=value;await writeFile(mock,JSON.stringify(states));};
 try{
  let up=false;for(let i=0;i<80;i++){try{if((await fetch(base+'/health')).ok){up=true;break}}catch{}await new Promise(r=>setTimeout(r,100))}assert.ok(up,err);
  assert.deepEqual((await call('/api/payments/config')).data,{enabled:true,provider:'Stripe',currency:'USD',rate_uah_per_usd:null,note:'Secure checkout in USD.'});
  const reg=async(email)=>call('/api/auth/register',{method:'POST',body:{name:'Test learner',email,password:'SyntheticPassword#12345'}});
  const student=await reg('learner@example.org'),other=await reg('other@example.org');assert.equal(student.status,200);const cookie=student.cookie;
  const order=await call('/api/orders',{method:'POST',cookie,body:{kind:'course',item_id:1}});assert.equal(order.status,201);
  // The seed contains only lesson titles. It must not be chargeable.
  const blocked=await call('/api/payments/checkout',{method:'POST',cookie,body:{order_ids:[order.data.id]}});
  assert.equal(blocked.status,409);
  assert.match(blocked.data.error,/Lesson content/);
  assert.deepEqual((await call('/api/payments/mine',{cookie})).data.payments,[]);
  const fixtureDb=new Database(path.join(dir,'test.sqlite'));
  try{
   fixtureDb.prepare("UPDATE lessons SET video_url=? WHERE course_id=1").run('https://youtu.be/abcdefghijk');
  }finally{fixtureDb.close()}
  const first=await call('/api/payments/checkout',{method:'POST',cookie,body:{order_ids:[order.data.id],price:1}});assert.equal(first.status,201);assert.deepEqual(first.data.price,{usd_cents:16000,currency:'USD'});assert.equal(first.data.provider,'Stripe');assert.ok(!JSON.stringify(first.data).includes(key));
  const attempt=first.data.attempt_id,id=first.data.url.split('/').pop();
  const mine=await call('/api/payments/mine',{cookie});const ref=mine.data.payments[0].reference;assert.equal(mine.data.payments[0].currency,'USD');
  assert.equal((await call('/api/payments/checkout',{method:'POST',cookie,body:{order_ids:[order.data.id]}})).status,409);
  assert.equal((await call('/api/payments/continue',{method:'POST',cookie:other.cookie,body:{attempt_id:attempt}})).status,404);
  assert.equal((await call('/api/payments/continue',{method:'POST',cookie,body:{attempt_id:attempt}})).data.url,first.data.url);
  assert.equal((await call('/api/payments/status/'+attempt,{cookie:other.cookie})).status,403);
  assert.equal((await call('/api/lessons/2/watch',{cookie})).status,403);
  const event=evt('paid','checkout.session.completed',{id,metadata:{legwork_reference:ref}});
  assert.equal(await webhook(event,{signature:'invalid'}),400);assert.equal(await webhook(event,{old:true}),400);assert.equal(await webhook({...event,livemode:true}),400);
  assert.equal(await webhook(event),503,'Non-terminal Stripe state is retried rather than consumed');
  await state(id,'wrongAmount');assert.equal(await webhook(event),409);assert.equal((await call('/api/lessons/2/watch',{cookie})).status,403);
  await state(id,'paid');assert.equal(await webhook(event),200);assert.equal(await webhook(event),200);assert.equal((await call('/api/lessons/2/watch',{cookie})).status,200);assert.equal((await call('/api/payments/status/'+attempt,{cookie})).data.payment.status,'approved');
  const admin=await call('/api/auth/login',{method:'POST',body:{email:'admin@legwork.local',password:'LocalStripeAdminPassword-12345'}});assert.equal(admin.status,200);const adminCookie=admin.cookie;
  const ledger=await call('/api/admin/sales/payments?kind=stripe',{cookie:adminCookie});assert.equal(ledger.status,200);assert.equal(ledger.data.rows[0].amount,16000);assert.equal(ledger.data.rows[0].currency,'USD');assert.equal(ledger.data.metrics.find(m=>m.currency==='USD').received,16000);
  const profile=await call('/api/admin/students/'+student.data.user.id,{cookie:adminCookie});assert.equal(profile.status,200);assert.deepEqual(profile.data.paid,[{currency:'USD',amount:16000}]);
  assert.equal(await webhook(evt('refund','charge.refunded',{payment_intent:'pi_mock_1',metadata:{legwork_reference:ref}})),200);assert.equal((await call('/api/payments/status/'+attempt,{cookie})).data.payment.status,'review_required');
  // Independent learner: verified session expiry cannot grant access.
  const order2=await call('/api/orders',{method:'POST',cookie:other.cookie,body:{kind:'course',item_id:1}});assert.equal(order2.status,201);
  const payment2=await call('/api/payments/checkout',{method:'POST',cookie:other.cookie,body:{order_ids:[order2.data.id]}});assert.equal(payment2.status,201);const id2=payment2.data.url.split('/').pop(),ref2=(await call('/api/payments/mine',{cookie:other.cookie})).data.payments[0].reference;
  await state(id2,'expired');assert.equal(await webhook(evt('expired','checkout.session.expired',{id:id2,metadata:{legwork_reference:ref2}})),200);assert.equal((await call('/api/payments/status/'+payment2.data.attempt_id,{cookie:other.cookie})).data.payment.status,'declined');assert.equal((await call('/api/lessons/2/watch',{cookie:other.cookie})).status,403);
 }finally{child.kill();await new Promise(r=>child.once('exit',r));await rm(dir,{recursive:true,force:true})}
});
