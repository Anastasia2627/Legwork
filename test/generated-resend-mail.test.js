import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import Database from 'better-sqlite3';
import {createMailService} from '../cloudflare/generated/mailing.js';
import {registerResendWebhooks} from '../lib/resend-webhook.js';

test('Cloudflare generated mail sends stable idempotency key and persists Resend receipt',async()=>{
 const db=new Database(':memory:');
 db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,email TEXT,role TEXT,password_hash TEXT)");
 const app=express(),pending=[],sent=[];
 const ctx={waitUntil(promise){pending.push(Promise.resolve(promise))},storage:{setAlarm:async()=>{}}};
 const env={RESEND_API_KEY:'re_test_secret',MAIL_FROM:'LEGWORK <hello@example.org>'};
 const previous={SITE_ORIGIN:process.env.SITE_ORIGIN,SESSION_SECRET:process.env.SESSION_SECRET,NODE_ENV:process.env.NODE_ENV,REGISTRATION_OPEN:process.env.REGISTRATION_OPEN};
 const originalFetch=globalThis.fetch;
 process.env.SITE_ORIGIN='https://legwork.example';
 process.env.SESSION_SECRET='32-character-test-secret-for-outbox-integrity';
 process.env.NODE_ENV='production';
 process.env.REGISTRATION_OPEN='false';
 globalThis.fetch=async(url,init)=>{
  assert.equal(url,'https://api.resend.com/emails');
  sent.push(init);
  return {ok:true,status:200,json:async()=>({id:'em_test_123'})};
 };
 try{
  const mail=createMailService(app,db,{auth:()=>{},hashPassword:()=>'',cleanText:x=>x,env,ctx});
  registerResendWebhooks(app,db,{secret:''});
  assert.equal(mail.enabled,true);
  assert.equal(mail.registrationOpen,false,'Email credentials alone must not open production enrollment');
  assert.equal(mail.campaignsEnabled(),false);
  assert.equal(mail.notify('subscriber@example.org','newsletter:campaign:1:fixture','News','Do not send'),false);
  db.prepare("INSERT INTO mail_outbox(recipient,event_key,payload,next_attempt,created_at) VALUES(?,?,?,?,?)").run('subscriber@example.org','newsletter:campaign:2:fixture','retained ciphertext',0,0);
  await mail.dispatch();assert.equal(sent.length,0);
  assert.deepEqual(db.prepare("SELECT status,attempts,payload FROM mail_outbox WHERE event_key='newsletter:campaign:2:fixture'").get(),{status:'pending',attempts:0,payload:'retained ciphertext'});
  assert.equal(mail.notify('student@example.org','teacher:feedback:1','Legwork · Feedback ready','See feedback in your account'),true);
  await Promise.all(pending);
  const record=db.prepare('SELECT status,provider_id,delivery_status,attempts,payload FROM mail_outbox WHERE event_key=\'teacher:feedback:1\'').get();
  assert.equal(record.status,'sent');
  assert.equal(record.provider_id,'em_test_123');
  assert.equal(record.delivery_status,'accepted');
  assert.equal(record.payload,'','Do not retain sensitive message content after provider accepted send');
  assert.equal(record.attempts,1);
  assert.equal(sent.length,1);
  assert.match(sent[0].headers['Idempotency-Key'],/^legwork-[a-f0-9]{64}$/);
  assert.equal(sent[0].headers.Authorization,'Bearer re_test_secret');
  assert.equal(JSON.parse(sent[0].body).text,'See feedback in your account');
  assert.equal(mail.notify('student@example.org','teacher:feedback:1','Legwork · Feedback ready','See feedback in your account'),true);
  await Promise.all(pending);
  assert.equal(sent.length,1,'Unique event keys must not re-send accepted email');
 }finally{
  globalThis.fetch=originalFetch;
  for(const [key,value] of Object.entries(previous)){if(value===undefined)delete process.env[key];else process.env[key]=value}
  db.close();
 }
});

test('Generated Cloudflare mail dispatch waits for committed auth token and drops invalidated recovery mail',async()=>{
 const db=new Database(':memory:');
 db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,email TEXT,role TEXT,password_hash TEXT)");
 const app=express(),pending=[],sent=[];
 const ctx={waitUntil(p){pending.push(Promise.resolve(p))},storage:{setAlarm:async()=>{}}};
 const env={RESEND_API_KEY:'re_test_secret',MAIL_FROM:'LEGWORK <hello@example.org>'};
 const prev={SITE_ORIGIN:process.env.SITE_ORIGIN,SESSION_SECRET:process.env.SESSION_SECRET,NODE_ENV:process.env.NODE_ENV};
 const originalFetch=globalThis.fetch;
 process.env.SITE_ORIGIN='https://legwork.example';
 process.env.SESSION_SECRET='32-character-test-secret-for-outbox-integrity';
 process.env.NODE_ENV='production';
 globalThis.fetch=async(url,init)=>{sent.push(init);return {ok:true,status:200,json:async()=>({id:'em_auth_'+sent.length})}};
 try{
  const mail=createMailService(app,db,{auth:()=>{},hashPassword:()=>'',cleanText:x=>x,env,ctx});
  registerResendWebhooks(app,db,{secret:''});
  const user={id:1,email:'student@example.org',role:'student'};
  db.prepare('INSERT INTO users(id,email,role,password_hash) VALUES(?,?,?,?)').run(1,user.email,user.role,'fixture');
  assert.equal(db.transaction(()=>mail.signup(user,true))(),true);
  await Promise.all(pending.splice(0));
  assert.equal(sent.length,1,'Valid committed token must be delivered');
  assert.match(JSON.parse(sent[0].body).text,/#\/verify-email\/[a-f0-9]{64}/);
  const second={id:2,email:'second@example.org',role:'student'};
  db.prepare('INSERT INTO users(id,email,role,password_hash) VALUES(?,?,?,?)').run(2,second.email,second.role,'fixture');
  assert.equal(mail.signup(second),true);
  // Invalidate before the deferred dispatch, as after a superseding request or account change.
  db.prepare('UPDATE email_tokens SET used_at=? WHERE user_id=?').run(Math.floor(Date.now()/1000),2);
  await Promise.all(pending.splice(0));
  assert.equal(sent.length,1);
  const stale=db.prepare('SELECT status,payload FROM mail_outbox WHERE recipient=?').get(second.email);
  assert.deepEqual(stale,{status:'cancelled',payload:''});
 }finally{
  globalThis.fetch=originalFetch;
  for(const [k,v] of Object.entries(prev)){if(v===undefined)delete process.env[k];else process.env[k]=v}
  db.close();
 }
});
