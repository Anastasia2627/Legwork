import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import net from 'node:net';

const port=()=>new Promise(resolve=>{const server=net.createServer();server.listen(0,'127.0.0.1',()=>{const p=server.address().port;server.close(()=>resolve(p))})});
const request=async(base,url,{cookie,method='GET',data,origin}={})=>{
 const response=await fetch(base+url,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(origin?{Origin:origin}:{}),...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});
 return {status:response.status,body:await response.json().catch(()=>({})),headers:response.headers,cookie:response.headers.get('set-cookie')?.split(';')[0]};
};
test('role and entitlement matrix denies cross-account access and stale or duplicate checkout',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'legwork-access-matrix-')),number=await port(),base='http://127.0.0.1:'+number;
 const adminPassword='Access-Matrix-Admin-Password-2026';
 const env={
  ...process.env,PORT:String(number),NODE_ENV:'test',SITE_ORIGIN:base,STAFF_DELEGATION_ENABLED:'false',LOYALTY_ENABLED:'false',REFERRALS_ENABLED:'false',MARKETING_CAMPAIGNS_ENABLED:'false',
  DATABASE_PATH:path.join(dir,'test.sqlite'),SESSION_SECRET:'legwork-access-test-unique-session-secret-2026',
  ADMIN_PASSWORD:adminPassword,PAYMENT_PROVIDER:'wayforpay',
  WAYFORPAY_MERCHANT_ACCOUNT:'legwork_test_merchant',WAYFORPAY_SECRET_KEY:'test-merchant-secret-for-local-only-no-transactions',
  WAYFORPAY_UAH_PER_USD:'40.00'
 };
 const child=spawn(process.execPath,['server.js'],{cwd:process.cwd(),env,stdio:['ignore','pipe','pipe']});
 let stderr='';child.stderr.on('data',chunk=>stderr+=chunk.toString());
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(base+'/health')).ok;if(ready)break}catch{}await new Promise(done=>setTimeout(done,80))}
  assert.ok(ready,'Server did not start: '+stderr);
  const guestPaths=['/api/learning/2','/api/lessons/2/watch','/api/dashboard','/api/account/data-export',
   '/api/admin/overview','/api/admin/media','/api/admin/security-audit','/api/admin/certificates',
   '/api/admin/homework','/api/admin/bundles','/api/admin/deletion-requests','/api/payments/mine','/api/admin/staff','/api/staff/work','/api/staff/mfa/status'];
  for(const url of guestPaths)assert.equal((await request(base,url)).status,401,url+' should require login');
  const alice=await request(base,'/api/auth/register',{method:'POST',data:{name:'Alice Matrix',email:'alice-matrix@example.org',password:'AliceMatrixPassword-2026'}});
  const bob=await request(base,'/api/auth/register',{method:'POST',data:{name:'Bob Matrix',email:'bob-matrix@example.org',password:'BobMatrixPassword-2026'}});
  assert.equal(alice.status,200);assert.equal(bob.status,200);
  assert.match(alice.headers.get('set-cookie')||'',/Max-Age=604800/);
  const studentPaths=['/api/admin/overview','/api/admin/media','/api/admin/security-audit','/api/admin/certificates','/api/admin/homework','/api/admin/bundles','/api/admin/deletion-requests','/api/admin/payments','/api/admin/staff','/api/staff/work','/api/staff/mfa/status'];
  for(const url of studentPaths)assert.equal((await request(base,url,{cookie:alice.cookie})).status,403,url+' should reject non-admin');
  assert.equal((await request(base,'/api/admin/search?q=Alice')).status,401);
  assert.equal((await request(base,'/api/admin/search?q=Alice',{cookie:alice.cookie})).status,403);
  assert.equal((await request(base,'/api/admin/enroll',{cookie:alice.cookie,method:'POST',data:{user_id:alice.body.user.id,course_id:1}})).status,403);
  assert.equal((await request(base,'/api/admin/lessons/2/full',{cookie:alice.cookie,method:'PATCH',data:{video_url:'https://youtu.be/dQw4w9WgXcQ'}})).status,403);
  assert.equal((await request(base,'/api/learning/2',{cookie:alice.cookie})).status,403);
  assert.equal((await request(base,'/api/lessons/2/watch',{cookie:alice.cookie})).status,403);
  assert.equal((await request(base,'/api/progress/2',{cookie:alice.cookie,method:'POST',data:{completed:true}})).status,403);
  assert.equal((await request(base,'/api/account/activity',{cookie:alice.cookie,method:'POST',data:{lesson_id:2}})).status,403);
  assert.equal((await request(base,'/api/orders',{cookie:alice.cookie,method:'POST',data:{kind:'lesson',item_id:1}})).status,409,'Free lesson cannot be charged');
  assert.equal((await request(base,'/api/orders',{cookie:alice.cookie,method:'POST',data:{kind:'lesson',item_id:999999}})).status,404);
  const orderLesson=await request(base,'/api/orders',{cookie:alice.cookie,method:'POST',data:{kind:'lesson',item_id:2}});
  const orderCourse=await request(base,'/api/orders',{cookie:alice.cookie,method:'POST',data:{kind:'course',item_id:1}});
  assert.equal(orderLesson.status,201);assert.equal(orderCourse.status,201);
  assert.equal((await request(base,'/api/learning/2',{cookie:alice.cookie})).status,403,'Pending requests do not grant access');
  assert.equal((await request(base,'/api/orders/'+orderCourse.body.id+'/cancel',{cookie:bob.cookie,method:'POST',data:{}})).status,404);
  assert.equal((await request(base,'/api/payments/checkout',{cookie:bob.cookie,method:'POST',data:{order_ids:[orderCourse.body.id]}})).status,409,'Only order owner can initiate payment');
  assert.equal((await request(base,'/api/orders',{cookie:alice.cookie,method:'POST',origin:'https://attacker.example',data:{kind:'course',item_id:1}})).status,403,'Cross-site writes must be rejected');
  const admin=await request(base,'/api/auth/login',{method:'POST',data:{email:'Admin',password:adminPassword}});
  assert.equal(admin.status,200);
  assert.match(admin.headers.get('set-cookie')||'',/Max-Age=43200/,'Admin sessions expire in 12 hours');
  const aliceId=alice.body.user.id,bobId=bob.body.user.id,studentPath='/api/admin/students/'+aliceId;
  assert.equal((await request(base,'/api/admin/students?export=1',{cookie:alice.cookie})).status,403);
  const directory=await request(base,'/api/admin/students?q=alice&sort=name',{cookie:admin.cookie});
  assert.equal(directory.status,200);assert.equal(directory.body.total,1);assert.equal(directory.body.metrics.total_students,2);
  assert.equal(directory.body.metrics.new_this_month,2);assert.ok(directory.body.students[0].registered_at);
  assert.equal((await request(base,'/api/admin/students?sort=invalid',{cookie:admin.cookie})).status,400);
  const profile=await request(base,studentPath,{cookie:admin.cookie});
  assert.equal(profile.status,200);assert.equal(profile.body.paid.length,0,'Pending orders are not confirmed revenue');
  assert.ok(!JSON.stringify(profile.body).includes('password_hash'));
  const noteData={note:'staff-only integration fixture'};
  assert.equal((await request(base,studentPath+'/notes',{method:'POST',cookie:alice.cookie,data:noteData})).status,403);
  const noteCreated=await request(base,studentPath+'/notes',{method:'POST',cookie:admin.cookie,data:noteData});
  assert.equal(noteCreated.status,201);const noteUrl=studentPath+'/notes/'+noteCreated.body.id;
  assert.equal((await request(base,noteUrl,{method:'PATCH',cookie:admin.cookie,data:{note:'edited',expected_revision:1}})).status,200);
  assert.equal((await request(base,noteUrl,{method:'PATCH',cookie:admin.cookie,data:{note:'stale',expected_revision:1}})).status,409);
  assert.equal((await request(base,'/api/admin/students/'+bobId+'/notes/'+noteCreated.body.id,{method:'PATCH',cookie:admin.cookie,data:{note:'wrong owner',expected_revision:2}})).status,409);
  const privateExport=await request(base,'/api/account/data-export',{cookie:alice.cookie});
  assert.ok(!JSON.stringify(privateExport.body).includes('staff-only integration fixture'));assert.ok(!JSON.stringify(privateExport.body).includes('student_private_notes'));
  assert.equal((await request(base,noteUrl+'/delete',{method:'POST',cookie:admin.cookie,data:{expected_revision:2,confirm:false}})).status,400);
  assert.equal((await request(base,noteUrl+'/delete',{method:'POST',cookie:admin.cookie,data:{expected_revision:2,confirm:true}})).status,200);
  const grant=await request(base,'/api/admin/enroll',{method:'POST',cookie:admin.cookie,data:{user_id:bobId,course_id:1,tier:'self'}});
  assert.equal(grant.status,200);
  const revoke='/api/admin/students/'+bobId+'/courses/1/revoke';
  assert.equal((await request(base,revoke,{method:'POST',cookie:bob.cookie,data:{confirm:true}})).status,403);
  assert.equal((await request(base,revoke,{method:'POST',cookie:admin.cookie,data:{confirm:true}})).status,200);
  assert.equal((await request(base,revoke,{method:'POST',cookie:admin.cookie,data:{confirm:true}})).status,409);
  for(const route of ['/api/admin/sales/orders','/api/admin/sales/payments','/api/admin/sales/analytics','/api/admin/sales/orders/'+orderCourse.body.id]){
   assert.equal((await request(base,route,{cookie:alice.cookie})).status,403);
   assert.equal((await request(base,route)).status,401);
  }
  const orderList=await request(base,'/api/admin/sales/orders?status=pending&sort=amount',{cookie:admin.cookie});
  assert.equal(orderList.status,200);assert.equal(orderList.body.total,2);assert.equal(orderList.body.metrics.pending,2);
  const detail=await request(base,'/api/admin/sales/orders/'+orderCourse.body.id,{cookie:admin.cookie});
  assert.equal(detail.status,200);assert.equal(detail.body.order.amount,detail.body.order.original_amount);assert.equal(detail.body.history[0].kind,'order_created');
  const analytics=await request(base,'/api/admin/sales/analytics?days=7&granularity=day',{cookie:admin.cookie});
  assert.equal(analytics.status,200);assert.equal(analytics.body.revenue,0);assert.equal(analytics.body.series.length,7);assert.equal(analytics.body.refunds,null);assert.equal(analytics.body.average_order_value,null);
  const promo=await request(base,'/api/admin/promos',{method:'POST',cookie:admin.cookie,data:{code:'STUDIO6',kind:'percent',value:10,scope:'lesson',expires_at:0,starts_at:0,minimum_amount:100,max_uses:0,per_user:1,product_keys:['lesson:2']}});
  assert.equal(promo.status,201);
  const promoId=promo.body.id;
  const promoList=await request(base,'/api/admin/promos?q=STUDIO6&status=disabled',{cookie:admin.cookie});
  assert.equal(promoList.status,200);assert.equal(promoList.body.promos[0].max_uses,0);assert.deepEqual(promoList.body.promos[0].product_keys,['lesson:2']);
  assert.equal((await request(base,'/api/admin/promos/'+promoId+'/delete',{method:'POST',cookie:alice.cookie,data:{confirm:true}})).status,403);
  assert.equal((await request(base,'/api/admin/promos/'+promoId+'/delete',{method:'POST',cookie:admin.cookie,data:{confirm:true}})).status,200);
  for(const route of ['/api/admin/studio/loyalty','/api/admin/studio/loyalty/members','/api/admin/studio/loyalty/transactions','/api/admin/studio/loyalty/member/'+aliceId,'/api/admin/studio/referrals','/api/admin/studio/bundles','/api/admin/studio/waitlist']){
    assert.equal((await request(base,route,{cookie:alice.cookie})).status,403);
    assert.equal((await request(base,route)).status,401);
    assert.equal((await request(base,route,{cookie:admin.cookie})).status,/(loyalty|referrals)/.test(route)?409:200);
  }
  for(const route of ['/api/admin/rewards/'+aliceId+'/award','/api/admin/rewards/'+aliceId+'/redeem','/api/admin/referrals/'+aliceId+'/review','/api/admin/newsletter-campaigns'])assert.equal((await request(base,route,{cookie:admin.cookie,method:'POST',data:{}})).status,409);
  assert.equal((await request(base,'/api/admin/staff/'+aliceId,{cookie:admin.cookie,method:'PUT',data:{}})).status,409);
  assert.equal((await request(base,'/api/account/referrals/code',{cookie:alice.cookie,method:'POST',data:{}})).status,409);
  assert.equal((await request(base,'/api/account/rewards',{cookie:alice.cookie})).status,409);
  const waitlist=await request(base,'/api/admin/studio/waitlist',{cookie:admin.cookie});
  assert.equal(waitlist.body.metrics.notified,null);assert.equal(waitlist.body.metrics.converted,null);
  assert.equal((await request(base,'/api/admin/studio/waitlist/withdraw',{method:'POST',cookie:alice.cookie,data:{email:'fixture@example.org',purpose:'book',confirm:true}})).status,403);
  assert.equal((await request(base,'/api/admin/newsletter-campaigns/1/queue',{method:'POST',cookie:admin.cookie,data:{expected_revision:1,expected_count:1,confirm_send:true}})).status,409);
  const overview=await request(base,'/api/admin/overview',{cookie:admin.cookie});assert.equal(overview.status,200);assert.equal(overview.body.counts.pending_orders,2);assert.ok(overview.body.counts.users>=3);
  const promos=await request(base,'/api/admin/promos?q=NONEXISTENT&offset=0',{cookie:admin.cookie});assert.equal(promos.status,200);assert.equal(promos.body.total,0);assert.equal(promos.body.has_more,false);
  assert.equal((await request(base,'/api/admin/promos?offset=-1',{cookie:admin.cookie})).status,400);
  assert.equal((await request(base,'/api/admin/promos',{cookie:alice.cookie})).status,403);
  assert.equal((await request(base,'/api/admin/attention')).status,401);
  assert.equal((await request(base,'/api/admin/attention',{cookie:alice.cookie})).status,403);
  const attention=await request(base,'/api/admin/attention',{cookie:admin.cookie});assert.equal(attention.status,200);assert.equal(attention.body.items.find(x=>x.code==='orders_pending').count,2);assert.equal(attention.body.items.find(x=>x.code==='homework_pending').count,0);assert.match(attention.headers.get('cache-control'),/no-store/);
  assert.ok(!JSON.stringify(attention.body).includes('alice-matrix@example.org'));
  const prefsPath='/api/admin/attention/preferences',settings={orders:false,homework:true,mentorship:false};
  assert.equal((await request(base,prefsPath)).status,401);
  assert.equal((await request(base,prefsPath,{cookie:alice.cookie,method:'PUT',data:settings})).status,403);
  const defaults=await request(base,prefsPath,{cookie:admin.cookie});
  assert.deepEqual(defaults.body.preferences,{orders:true,homework:true,mentorship:true});
  assert.match(defaults.headers.get('cache-control'),/no-store/);
  assert.equal((await request(base,prefsPath,{cookie:admin.cookie,method:'PUT',data:{...settings,orders:'false'}})).status,400);
  assert.equal((await request(base,prefsPath,{cookie:admin.cookie,method:'PUT',data:settings})).status,200);
  assert.deepEqual((await request(base,prefsPath,{cookie:admin.cookie})).body.preferences,settings);
  const alerts=(await request(base,'/api/admin/attention',{cookie:admin.cookie})).body.items;
  assert.equal(alerts.find(x=>x.code==='orders_pending').count,2);
  assert.equal(alerts.find(x=>x.code==='orders_pending').enabled,false);
  assert.equal(alerts.find(x=>x.code==='mentorship_new').enabled,false);
  assert.equal(alerts.find(x=>x.code==='mail_failed').enabled,true);

  const search=await request(base,'/api/admin/search?q=alice-matrix',{cookie:admin.cookie});assert.equal(search.status,200);assert.equal(search.body.students.length,1);assert.equal(search.body.students[0].id,alice.body.user.id);assert.equal(search.body.orders.length,2);assert.ok(!JSON.stringify(search.body).includes('password_hash'));assert.match(search.headers.get('cache-control'),/no-store/);
  const byId=await request(base,'/api/admin/search?q='+encodeURIComponent('#'+orderCourse.body.id),{cookie:admin.cookie});assert.ok(byId.body.orders.some(o=>o.id===orderCourse.body.id));
  assert.equal((await request(base,'/api/admin/search?q=x',{cookie:admin.cookie})).status,400);
  const approved=await request(base,'/api/admin/orders/'+orderCourse.body.id+'/approve',{cookie:admin.cookie,method:'POST',data:{}});
  assert.equal(approved.status,200);
  assert.equal((await request(base,'/api/learning/2',{cookie:alice.cookie})).status,200);
  assert.equal((await request(base,'/api/lessons/2/watch',{cookie:alice.cookie})).status,200);
  assert.equal((await request(base,'/api/learning/2',{cookie:bob.cookie})).status,403);
  assert.equal((await request(base,'/api/lessons/2/watch',{cookie:bob.cookie})).status,403);
  assert.equal((await request(base,'/api/orders',{cookie:alice.cookie,method:'POST',data:{kind:'lesson',item_id:2}})).status,409,'Already-owned lesson cannot be sold twice');
  assert.equal((await request(base,'/api/orders/batch',{cookie:alice.cookie,method:'POST',data:{lesson_ids:[2],bundle_ids:[]}})).status,409);
  assert.equal((await request(base,'/api/payments/checkout',{cookie:alice.cookie,method:'POST',data:{order_ids:[orderLesson.body.id]}})).status,409,'Stale lesson order must not generate a charge');
  assert.equal((await request(base,'/api/admin/orders/'+orderLesson.body.id+'/approve',{cookie:admin.cookie,method:'POST',data:{}})).status,409,'Staff cannot manually approve an order for a lesson already owned via a course');
  const bobOrder=await request(base,'/api/orders',{cookie:bob.cookie,method:'POST',data:{kind:'course',item_id:1}});
  assert.equal(bobOrder.status,201);
  const bobCheckout=await request(base,'/api/payments/checkout',{cookie:bob.cookie,method:'POST',data:{order_ids:[bobOrder.body.id]}});
  assert.equal(bobCheckout.status,201,'Valid unowned course should still be payable');
  const bobAttempt=bobCheckout.body.attempt_id;
  assert.ok(bobAttempt>0);
  assert.equal((await request(base,'/api/payments/status/'+bobAttempt,{cookie:alice.cookie})).status,403);
  assert.equal((await request(base,'/api/payments/status/'+bobAttempt,{cookie:bob.cookie})).status,200);
  const aliceExport=await request(base,'/api/account/data-export',{cookie:alice.cookie});
  assert.equal(aliceExport.status,200);assert.equal(aliceExport.body.profile.email,'alice-matrix@example.org');
  assert.ok(!JSON.stringify(aliceExport.body).includes('bob-matrix@example.org'));
  const bobExport=await request(base,'/api/account/data-export',{cookie:bob.cookie});
  assert.equal(bobExport.body.profile.email,'bob-matrix@example.org');
  assert.ok(!JSON.stringify(bobExport.body).includes('alice-matrix@example.org'));
  assert.equal((await request(base,'/api/admin/security-audit',{cookie:alice.cookie})).status,403);
 }finally{
  child.kill('SIGTERM');
  await new Promise(resolve=>setTimeout(resolve,150));
  await rm(dir,{recursive:true,force:true});
 }
},{timeout:60000});
