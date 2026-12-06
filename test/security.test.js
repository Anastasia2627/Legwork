import test from 'node:test';import assert from 'node:assert/strict';import {hashPassword,verifyPassword,safeExternalUrl,tokenHash,cleanText,sessionToken,createAccountLoginGuard} from '../lib/security.js';test('hashed password verifies safely',()=>{const hashed=hashPassword('Secret-123');assert.equal(verifyPassword('Secret-123',hashed),true);assert.equal(verifyPassword('wrong',hashed),false);assert.equal(hashed.includes('Secret-123'),false)});test('safe urls',()=>{assert.equal(safeExternalUrl('https://youtube.com/watch?v=abc'),true);assert.equal(safeExternalUrl('javascript:alert(1)'),false);assert.equal(safeExternalUrl('http://localhost/'),false)});test('tokens are hashed',()=>assert.equal(tokenHash('abc').length,64));test('input constrained',()=>assert.equal(cleanText(' aaaa ',2),'aa'));
 test('Malformed passwords and hashes fail closed without throwing',()=>{const valid=hashPassword('ValidPassword-2026');for(const p of [null,{},[],42,'','x'.repeat(129)])assert.equal(verifyPassword(p,valid),false);for(const hash of [null,{},42,'bad','a:b',valid+':extra',valid.slice(0,-1)])assert.equal(verifyPassword('ValidPassword-2026',hash),false);assert.equal(verifyPassword('ValidPassword-2026',valid),true);});

test('session cookie rejects lookalike names, partial tokens and duplicates',()=>{
 const token='a'.repeat(64),other='b'.repeat(64);
 assert.equal(sessionToken('theme=dark; legwork_session='+token+'; locale=en'),token);
 for(const header of [null,'','other-legwork_session='+token,'legwork_session='+token+'-extra','legwork_session='+token+'; legwork_session='+other,'legwork_session=bad; legwork_session='+token])assert.equal(sessionToken(header),null);
});

test('Account login failures are isolated, durable and bounded by a fixed window',async()=>{
 const {default:Database}=await import('better-sqlite3');
 const db=new Database(':memory:');
 try{
  db.exec('CREATE TABLE users(id INTEGER PRIMARY KEY); INSERT INTO users VALUES(1),(2)');
  let time=100000;
  const opts={limit:3,windowMs:15000,clock:()=>time};
  const guard=createAccountLoginGuard(db,opts);
  guard.fail(1);guard.fail(1);
  assert.equal(guard.retryAfter(1),0);
  guard.fail(1);assert.equal(guard.retryAfter(1),15);
  assert.equal(guard.retryAfter(2),0);
  const restarted=createAccountLoginGuard(db,opts);
  time+=5000;restarted.fail(1);
  assert.equal(restarted.retryAfter(1),10,'Blocked attempts do not extend the deadline');
  time+=10000;
  assert.equal(restarted.retryAfter(1),0);
  restarted.fail(1);restarted.fail(1);restarted.fail(1);
  assert.equal(restarted.retryAfter(1),15);
  restarted.clear(1);assert.equal(restarted.retryAfter(1),0);
 }finally{db.close()}
});
