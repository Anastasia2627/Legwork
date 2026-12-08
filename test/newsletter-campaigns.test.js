import test from 'node:test';import assert from 'node:assert/strict';import Database from 'better-sqlite3';import {registerMarketingRoutes} from '../lib/marketing.js';
test('newsletter campaign only queues consenting recipients once and unsubscribe is scoped',()=>{
 const db=new Database(':memory:');try{
 db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY);INSERT INTO users VALUES(1);CREATE TABLE email_suppressions(email TEXT PRIMARY KEY);CREATE TABLE mail_outbox(event_key TEXT PRIMARY KEY,status TEXT);");
 const routes=new Map(),app={get:(url,...handlers)=>routes.set('GET '+url,handlers.at(-1)),post:(url,...handlers)=>routes.set('POST '+url,handlers.at(-1)),put:(url,...handlers)=>routes.set('PUT '+url,handlers.at(-1))};
 let enabled=false;const sent=[],mail={enabled:true,campaignsEnabled:()=>enabled,notify:(email,key,subject,body)=>{sent.push({email,key,subject,body});db.prepare("INSERT INTO mail_outbox VALUES(?,'pending')").run(key);return true}};
 registerMarketingRoutes(app,db,{auth:()=>{},admin:()=>{},mail});
 const call=(method,url,body={},params={})=>{const result={status:200};const res={setHeader(){},status(n){result.status=n;return this},json(v){result.body=v;return this}};routes.get(method+' '+url)({body,params,user:{id:1},query:{}},res);return result};
 for(const [email,purpose,consent] of [['yes@example.org','newsletter','a'],['book@example.org','book','b'],['blocked@example.org','newsletter','c']])db.prepare('INSERT INTO marketing_signups(email,purpose,unsubscribe_hash) VALUES(?,?,?)').run(email,purpose,consent);
 db.exec("INSERT INTO email_suppressions VALUES('blocked@example.org')");
 assert.equal(call('POST','/api/admin/newsletter-campaigns',{subject:'News',body:'New class',lang:'en'}).status,409);enabled=true;
 const c=call('POST','/api/admin/newsletter-campaigns',{subject:'News',body:'New class',lang:'en'});assert.equal(c.status,201);assert.equal(sent.length,0);
 enabled=false;
 const params={id:String(c.body.id)},url='/api/admin/newsletter-campaigns/:id/queue';
 assert.equal(call('POST',url,{expected_revision:1,expected_count:1,confirm_send:true},params).status,409);assert.equal(sent.length,0);assert.equal(db.prepare('SELECT status FROM newsletter_campaigns WHERE id=?').get(c.body.id).status,'draft');enabled=true;
 assert.equal(call('POST',url,{expected_revision:1,expected_count:2,confirm_send:true},params).status,409);assert.equal(sent.length,0);
 assert.equal(call('POST',url,{expected_revision:1,expected_count:1,confirm_send:true},params).status,201);assert.equal(sent.length,1);assert.equal(sent[0].email,'yes@example.org');
 assert.equal(call('POST',url,{expected_revision:1,expected_count:1,confirm_send:true},params).status,409);
 const token=sent[0].body.match(/unsubscribe\/([a-f0-9]{64})/)[1];assert.equal(call('POST','/api/subscriptions/unsubscribe',{token}).status,200);assert.ok(db.prepare("SELECT unsubscribed_at FROM marketing_signups WHERE email='yes@example.org'").get().unsubscribed_at);assert.equal(db.prepare("SELECT unsubscribed_at FROM marketing_signups WHERE email='book@example.org'").get().unsubscribed_at,null);
 }finally{db.close()}
});
