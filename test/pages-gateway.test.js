import test from 'node:test';
import assert from 'node:assert/strict';
import gateway from '../pages-gateway/public/_worker.js';
const site='https://legwork.pages.dev',backend='https://legwork-school.vlasiuk-anastasiia15.workers.dev';
test('Pages gateway forwards the entire site to the original Worker with existing cookies and safe origin translation',async()=>{
 let sent;const env={SCHOOL:{fetch:async r=>{sent=r;return new Response(JSON.stringify({ok:true}),{headers:{'Set-Cookie':'legwork_session=fixture; Path=/; HttpOnly; Secure; SameSite=Lax','Content-Type':'application/json','Location':backend+'/#/account'}})}}};
 const response=await gateway.fetch(new Request(site+'/api/auth/login?q=1',{method:'POST',headers:{Origin:site,'Sec-Fetch-Site':'same-origin',Cookie:'legwork_session=fixture','Content-Type':'application/json','X-Forwarded-For':'spoofed'},body:'{"test":true}'}),env);
 assert.equal(sent.url,backend+'/api/auth/login?q=1');assert.equal(sent.headers.get('Origin'),backend);assert.equal(sent.headers.get('Cookie'),'legwork_session=fixture');assert.equal(sent.headers.get('X-Forwarded-For'),null);assert.equal(sent.redirect,'manual');assert.equal(await sent.text(),'{"test":true}');
 assert.match(response.headers.get('Set-Cookie'),/HttpOnly; Secure; SameSite=Lax/);assert.equal(response.headers.get('Location'),site+'/#/account');assert.equal(response.headers.get('Cache-Control'),'private, no-store');
});
test('Gateway fails closed on preview hosts, internal paths, cross-site writes and missing binding',async()=>{
 let count=0;const env={SCHOOL:{fetch:async()=>{count++;return new Response('OK')}}};
 for(const [url,init,status] of [['https://preview.legwork.pages.dev/',{},404],[site+'/internal/public-seo',{},404],[site+'/api/auth/register',{method:'POST',headers:{Origin:'https://other.example'}},403],[site+'/api/auth/register',{method:'POST'},403],[site+'/api/auth/register',{method:'POST',headers:{Origin:site,'Sec-Fetch-Site':'cross-site'}},403]])assert.equal((await gateway.fetch(new Request(url,init),env)).status,status);
 assert.equal(count,0);assert.equal((await gateway.fetch(new Request(site),{})).status,503);
 assert.equal((await gateway.fetch(new Request(site+'/health'),env)).status,200);
 // Signed callbacks still reach the original signature verifier.
 assert.equal((await gateway.fetch(new Request(site+'/api/email/resend/webhook',{method:'POST',body:'signed-fixture'}),env)).status,200);assert.equal(count,2);
});
