import test from 'node:test';
import assert from 'node:assert/strict';
import {checkoutContentReady,stripeStorefront} from '../lib/payments.js';
import {stripePurchaseVerified} from '../lib/stripe-checkout.js';

const env={
 NODE_ENV:'production',DEPLOYMENT_STAGE:'production',SITE_ORIGIN:'https://school.example.org',
 PAYMENT_PROVIDER:'stripe',STRIPE_MODE:'live',STRIPE_CHECKOUT_PAUSED:'false',
 STRIPE_SECRET_KEY:'sk_live_'+'x'.repeat(20),STRIPE_WEBHOOK_SECRET:'whsec_'+'x'.repeat(20)
};
const documents=rows=>({prepare(sql){
 assert.match(sql,/published_content_json IS NOT NULL/);
 return {all:()=>rows};
}});
const terms={key:'terms',lang:'en',content_json:JSON.stringify('Purchase conditions')};
test('Live Stripe requires a published policy, live credentials and an explicit unpause',()=>{
 const db=documents([terms]);
 assert.equal(stripeStorefront(db,env).enabled,true);
 for(const rows of [[],[{...terms,lang:'es'}],[{...terms,content_json:'invalid'}]]){
  const result=stripeStorefront(documents(rows),env);
  assert.equal(result.enabled,false);
  assert.equal(result.callbacksEnabled,true);
 }
 for(const change of [{STRIPE_MODE:'test'},{STRIPE_SECRET_KEY:''},{STRIPE_WEBHOOK_SECRET:''},{STRIPE_CHECKOUT_PAUSED:undefined},{DEPLOYMENT_STAGE:'staging'}]){
  assert.equal(stripeStorefront(db,{...env,...change}).enabled,false);
 }
});
test('Stripe only fulfills a settled, matching, unrefunded charge',()=>{
 const attempt={reference:'LGW-1234567890123456',usd_cents:16000,stripe_session_id:'cs_live_123'};
 const metadata={legwork_reference:attempt.reference};
 const charge={paid:true,amount_refunded:0,disputed:false};
 const intent={id:'pi_123',status:'succeeded',amount_received:16000,currency:'usd',metadata,latest_charge:charge};
 const session={id:'cs_live_123',mode:'payment',status:'complete',payment_status:'paid',livemode:true,currency:'usd',amount_total:16000,client_reference_id:attempt.reference,metadata,payment_intent:intent};
 const verified=patch=>stripePurchaseVerified({...session,...patch},attempt,{live:true});
 assert.ok(verified({}));
 for(const patch of [{id:'cs_live_456'},{amount_total:1},{payment_status:'unpaid'},{livemode:false},{metadata:{}},{currency:'eur'}])assert.ok(!verified(patch));
 for(const patch of [{disputed:true},{paid:false},{amount_refunded:10}])assert.ok(!verified({payment_intent:{...intent,latest_charge:{...charge,...patch}}}));
});

test('Broken media blocks card payments for individual lessons, courses and bundles',()=>{
 const ready={free:0,video_url:'https://youtu.be/abcdefghijk'};
 const db=rows=>({prepare:()=>({all:()=>rows})});
 for(const kind of ['course','lesson','bundle']){
  const orders=[{kind,item_id:4}];
  assert.ok(checkoutContentReady(db([ready]),orders));
  for(const rows of [[],[{video_url:''}],[ready,{...ready,content_json:'{'}]]){
   assert.equal(checkoutContentReady(db(rows),orders),false);
  }
 }
 assert.equal(checkoutContentReady(db([{...ready,free:1}]),[{kind:'course'}]),false);
 const preview={free:1,video_url:''};
 assert.ok(checkoutContentReady(db([ready,preview]),[{kind:'course'}]));
 assert.equal(checkoutContentReady(db([ready,preview]),[{kind:'bundle'}]),false);
 assert.equal(checkoutContentReady(db([]),[{kind:'mentorship'}]),true);
});
