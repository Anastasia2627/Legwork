import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import http from 'node:http';
import {temporaryDirectory} from '../test-support/temporary-directory.js';
import {loopbackPort,jsonRequest,waitForHealth} from '../test-support/loopback-http.js';
import {stopTestServer} from '../test-support/stop-test-server.js';

function launch(directory,port,extra={}){
 const base='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['scripts/browser-test-server.mjs'],{cwd:process.cwd(),env:{
  ...process.env,TMPDIR:directory,TEMP:directory,TMP:directory,NODE_ENV:'test',PORT:String(port),SITE_ORIGIN:base,
  ADMIN_PASSWORD:'BrowserFixtureAdmin-TestOnly-2026',SESSION_SECRET:'browser-fixture-session-test-only-long-secret-2026',
  ...extra
 },stdio:['ignore','ignore','pipe']});
 let errors='';child.stderr.on('data',part=>errors+=part);
 return {child,base,errors:()=>errors};
}
test('browser test runs use fresh private databases and never inherit external paths or providers',{timeout:30000},async t=>{
 const directory=await temporaryDirectory(t,'legwork-browser-isolation-test-');
 const legacy=join(directory,'existing.sqlite'),media=join(directory,'existing-media'),mail=join(directory,'existing-mail'),dotenv=join(directory,'developer.env');
 await writeFile(legacy,'untouched database sentinel');await mkdir(media);await writeFile(join(media,'sentinel'),'untouched media');await writeFile(mail,'untouched mail');
 const envContent='DATABASE_PATH='+legacy+'\nPAYMENT_PROVIDER=wayforpay\n';await writeFile(dotenv,envContent);
 const env={DATABASE_PATH:legacy,MEDIA_UPLOAD_DIR:media,MAIL_TEST_OUTBOX_PATH:mail,DOTENV_CONFIG_PATH:dotenv,DOTENV_CONFIG_OVERRIDE:'true',PAYMENT_PROVIDER:'stripe',
  STRIPE_MODE:'live',STRIPE_SECRET_KEY:'sk_live_fixture_not_real',SMTP_HOST:'smtp.invalid',SMTP_FROM:'synthetic@example.invalid',SMTP_PORT:'587',SMTP_NO_AUTH:'true',
  MARKETING_CAMPAIGNS_ENABLED:'true',TRUST_PROXY_HOPS:'1',SECURITY_AUDIT_RETENTION_DAYS:'30',DEPLOYMENT_STAGE:'production',PUBLIC_INDEXING_ENABLED:'true'};
 const port=await loopbackPort();
 for(let run=0;run<2;run++){
  const {child,base,errors}=launch(directory,port,env);
  try{
   const request=jsonRequest(base);
   assert.ok(await waitForHealth(request),errors());
   assert.equal((await request('/api/payments/config')).body.enabled,false);
   assert.equal((await request('/api/email/config')).body.enabled,false);
   assert.equal((await request('/api/me')).body.features.campaigns,false);
   const home=await fetch(base+'/');assert.match(await home.text(),/<meta name="robots" content="noindex,nofollow"/);
   const admin=await request('/api/auth/login',{method:'POST',data:{email:'Admin',password:'BrowserFixtureAdmin-TestOnly-2026'}});
   assert.equal(admin.status,200);
   const operations=await request('/api/admin/operations/status',{cookie:admin.cookie});
   assert.equal(operations.status,200);assert.equal(operations.body.environment,'node');
   assert.equal(operations.body.checks.payment_provider_requested,false);assert.equal(operations.body.checks.mail_configured,false);
   const audit=await request('/api/admin/security-audit',{cookie:admin.cookie});
   assert.equal(audit.status,200);assert.equal(audit.body.retention_days,180);
   assert.equal((await request('/api/auth/register',{method:'POST',data:{name:'Fixture student',email:'same-fixture@example.invalid',password:'SyntheticPassword-2026!'}})).status,200,'same email must be fresh each run');
   const runFolders=(await readdir(directory)).filter(name=>name.startsWith('legwork-browser-run-'));
   assert.equal(runFolders.length,1);
   assert.ok((await readdir(join(directory,runFolders[0]))).includes('school.sqlite'));
  }finally{await stopTestServer(child)}
  assert.equal(child.exitCode,0);
  assert.equal((await readdir(directory)).filter(name=>name.startsWith('legwork-browser-run-')).length,0);
 }
 assert.equal(await readFile(legacy,'utf8'),'untouched database sentinel');
 assert.deepEqual(await readdir(media),['sentinel']);
 assert.equal(await readFile(join(media,'sentinel'),'utf8'),'untouched media');
 assert.equal(await readFile(mail,'utf8'),'untouched mail');
 assert.equal(await readFile(dotenv,'utf8'),envContent);
});

test('browser fixture refuses non-test invocation and cleans up a failed occupied-port startup',{timeout:15000},async t=>{
 const directory=await temporaryDirectory(t,'legwork-browser-bind-test-');
 const occupied=http.createServer((req,res)=>res.end('unrelated fixture'));
 await new Promise(resolve=>occupied.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>occupied.close(resolve)));
 const port=occupied.address().port;
 for(const extra of [{NODE_ENV:'production'},{}]){
  const {child,errors}=launch(directory,port,extra);
  const [code]=await once(child,'close');
  assert.notEqual(code,0);
  assert.match(errors(),extra.NODE_ENV?/requires NODE_ENV=test/:/EADDRINUSE/);
  assert.deepEqual(await readdir(directory),[]);
  assert.equal(await (await fetch('http://127.0.0.1:'+port)).text(),'unrelated fixture');
 }
});
