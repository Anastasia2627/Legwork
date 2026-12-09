import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import net from 'node:net';

function randomPort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p))})})}
async function request(base,route,{method='GET',data,cookie,origin}={}){
 const r=await fetch(base+route,{method,headers:{...(data?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...(origin?{Origin:origin}:{})},body:data?JSON.stringify(data):undefined});
 let body;try{body=await r.json()}catch{body={}}return {status:r.status,body,cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
test('student isolation, order amount, reviews, admin rules and password rotation',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'legwork-api-'));
 const port=await randomPort(),base='http://127.0.0.1:'+port;
 const adminSecret='test-only-not-for-production-314159';
 const child=spawn(process.execPath,['server.js'],{cwd:process.cwd(),env:{...process.env,PORT:String(port),NODE_ENV:'test',DATABASE_PATH:path.join(dir,'test.sqlite'),ADMIN_PASSWORD:adminSecret,SITE_ORIGIN:base},stdio:['ignore','pipe','pipe']});
 let stderr='';child.stderr.on('data',d=>stderr+=d.toString());
 try{
  let ready=false;for(let i=0;i<65;i++){try{const r=await fetch(base+'/health');if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100))}
  assert.equal(ready,true,'API should launch. '+stderr);
  const catalog=await request(base,'/api/lessons');assert.equal(catalog.status,200);assert.equal(catalog.body.lessons.length,23);assert.equal('video_url' in catalog.body.lessons[0],false,'Public catalog must not reveal private URLs');
  assert.equal(catalog.body.lessons.every(row=>typeof row.playback_ready==='boolean'),true,'Playback readiness must be explicit');
  assert.equal(catalog.body.lessons.some(row=>'private_video_url' in row||'private_content_for_readiness' in row),false,'Only the readiness flag is public');
  assert.equal((await request(base,'/api/lessons/1/watch')).status,401,'Free lessons still require an account');
  assert.equal((await request(base,'/api/learning/1')).status,401,'Course player requires a session');
  const first=await request(base,'/api/auth/register',{method:'POST',data:{name:'Student 1',email:'one@example.org',password:'LongUniquePassword-123'}});
  assert.equal(first.status,200);const student=first.cookie;assert.ok(student?.includes('legwork_session='));
  assert.equal((await request(base,'/api/lessons/1/watch',{cookie:student})).status,200);
  const freeWorkspace=await request(base,'/api/learning/1',{cookie:student});assert.equal(freeWorkspace.status,200);assert.equal(freeWorkspace.body.syllabus.length,23);
  assert.equal((await request(base,'/api/progress/1',{method:'POST',cookie:student,data:{completed:true}})).status,200); const freeAchievements=await request(base,'/api/account/achievements',{cookie:student});assert.equal(freeAchievements.body.completed,1);assert.equal(freeWorkspace.body.syllabus[0].accessible,true);assert.equal(freeWorkspace.body.syllabus[1].accessible,false);assert.equal(freeWorkspace.body.syllabus.some(x=>'video_url' in x),false,'Syllabus never discloses videos');
  assert.equal((await request(base,'/api/lessons/2/watch',{cookie:student})).status,403);
  assert.equal((await request(base,'/api/learning/2',{cookie:student})).status,403,'Course player enforces purchased access');
  assert.equal((await request(base,'/api/admin/overview',{cookie:student})).status,403);
  assert.equal((await request(base,'/api/admin/overview',{cookie:student,origin:'https://malicious.example'})).status,403);
  assert.equal((await request(base,'/api/orders',{method:'POST',cookie:student,origin:'invalid://',data:{kind:'course',item_id:1}})).status,403);
  const order=await request(base,'/api/orders',{method:'POST',cookie:student,data:{kind:'course',item_id:1,plan:'guru',amount:1}});
  assert.equal(order.status,201);assert.equal(order.body.amount,36000,'Client must not control price');
  assert.equal((await request(base,'/api/orders',{method:'POST',cookie:student,data:{kind:'course',item_id:1,plan:'guru'}})).status,409,'Duplicate pending requests rejected');
  assert.equal((await request(base,'/api/lessons/2/watch',{cookie:student})).status,403,'Request does not grant course access');
  const second=await request(base,'/api/auth/register',{method:'POST',data:{name:'Student 2',email:'two@example.org',password:'SecondPassword-12345'}});
  assert.equal(second.status,200);const stranger=second.cookie;
  const admin=await request(base,'/api/auth/login',{method:'POST',data:{email:'Admin',password:adminSecret}});assert.equal(admin.status,200);const staff=admin.cookie;
  const previewRoute='/api/admin/lessons/2/public-preview';
  const publicClip='https://media.example.org/approved-teaser.mp4';
  assert.equal((await request(base,previewRoute)).status,401);
  assert.equal((await request(base,previewRoute,{cookie:student})).status,403);
  assert.equal((await request(base,previewRoute,{method:'PUT',cookie:student,data:{url:publicClip,expected_revision:0,confirm_public:true}})).status,403);
  assert.equal((await request(base,previewRoute,{method:'PUT',cookie:staff,data:{url:publicClip,expected_revision:0}})).status,400);
  assert.equal((await request(base,previewRoute,{method:'PUT',cookie:staff,data:{url:'https://youtu.be/abcdefghijk',expected_revision:0,confirm_public:true}})).status,400);
  const approvedPreview=await request(base,previewRoute,{method:'PUT',cookie:staff,data:{url:publicClip,expected_revision:0,confirm_public:true}});
  assert.equal(approvedPreview.status,200);assert.equal(approvedPreview.body.revision,1);
  const publicPreview=(await request(base,'/api/lessons')).body.lessons.find(l=>l.id===2);
  assert.equal(publicPreview.public_preview_url,publicClip);assert.equal('video_url' in publicPreview,false);assert.equal('content_json' in publicPreview,false);
  assert.equal((await request(base,'/api/lessons/2/watch',{cookie:student})).status,403);
  assert.equal((await request(base,previewRoute,{method:'PUT',cookie:staff,data:{url:'',expected_revision:0}})).status,409);
  assert.equal((await request(base,previewRoute,{method:'PUT',cookie:staff,data:{url:'',expected_revision:1}})).status,200);
  assert.equal((await request(base,'/api/lessons')).body.lessons.find(l=>l.id===2).public_preview_url,'');
  const createdBundle=await request(base,'/api/admin/bundles',{method:'POST',cookie:staff,data:{title:'Legwork Essentials',slug:'legwork-essentials',description:'Three practice classes',direction:'Legwork',price:3400,original_price:4500,lesson_ids:[4,5,6]}});
  assert.equal(createdBundle.status,201);
  const bundleId=createdBundle.body.id;
  const changedCart=await request(base,'/api/orders/batch',{method:'POST',cookie:student,data:{lesson_ids:[7],bundle_ids:[bundleId],expected_prices:[{kind:'lesson',id:7,amount:1},{kind:'bundle',id:bundleId,amount:1}]}});
  assert.equal(changedCart.status,409);
  assert.match(changedCart.body.error,/Catalog prices changed/);
  const mixedCart=await request(base,'/api/orders/batch',{method:'POST',cookie:student,data:{lesson_ids:[7],bundle_ids:[bundleId],amount:1}});
  assert.equal(mixedCart.status,201);
  assert.equal(mixedCart.body.total,4900,'Mixed cart total must be calculated from the database');
  assert.equal(mixedCart.body.orders.length,2);
  assert.equal((await request(base,'/api/learning/7',{cookie:student})).status,403,'Cart request does not unlock lessons');
  assert.equal((await request(base,'/api/orders/batch',{method:'POST',cookie:student,data:{lesson_ids:[4],bundle_ids:[bundleId]}})).status,409,'Overlapping cart lessons are rejected');

  const publicBundles=await request(base,'/api/bundles');
  assert.equal(publicBundles.status,200);
  assert.equal(publicBundles.body.bundles[0].lesson_ids.length,3);
  assert.equal(JSON.stringify(publicBundles.body).includes('video_url'),false,'Public bundles never expose private video URLs');
  assert.equal((await request(base,'/api/admin/bundles',{cookie:stranger})).status,403);
  const bundleRequest=await request(base,'/api/orders/bundle',{method:'POST',cookie:stranger,data:{bundle_id:bundleId,amount:1}});
  assert.equal(bundleRequest.status,201);
  assert.equal(bundleRequest.body.amount,3400,'Bundle price is set by server');
  assert.equal((await request(base,'/api/learning/4',{cookie:stranger})).status,403,'Pending bundle does not grant access');
  assert.equal((await request(base,'/api/admin/orders/'+bundleRequest.body.id+'/approve',{method:'POST',cookie:staff})).status,200);
  assert.equal((await request(base,'/api/learning/4',{cookie:stranger})).status,200);
  assert.equal((await request(base,'/api/learning/6',{cookie:stranger})).status,200);
  assert.equal((await request(base,'/api/learning/7',{cookie:stranger})).status,403,'Bundle does not unlock unbundled lessons');
  assert.equal((await request(base,'/api/orders/bundle',{method:'POST',cookie:stranger,data:{bundle_id:bundleId}})).status,409);
  assert.equal((await request(base,'/api/admin/bundles/'+bundleId,{method:'PATCH',cookie:staff,data:{lesson_ids:[4,5,7]}})).status,409,'Sold bundle contents must be immutable');

  // Regression: privileged catalog creation must not turn malformed prices
  // or durations into unintended zero-price purchases.
  for(const badPrice of [-100,1.5,'Infinity','NaN',100000001,null,'']){
   const invalid=await request(base,'/api/admin/courses',{method:'POST',cookie:staff,data:{title:'Bad Course',slug:'bad-price-course',price:badPrice,guru_price:36000}});
   assert.equal(invalid.status,400,'Course creation rejected invalid price '+String(badPrice));
   const invalidLesson=await request(base,'/api/admin/lessons',{method:'POST',cookie:staff,data:{course_id:1,title:'Bad Lesson',price:badPrice,duration:12}});
   assert.equal(invalidLesson.status,400,'Lesson creation rejected invalid price '+String(badPrice));
  }
  for(const badDuration of [0,-1,1.5,601,'Infinity',null,'']){
   const invalid=await request(base,'/api/admin/lessons',{method:'POST',cookie:staff,data:{course_id:1,title:'Bad Duration',price:1500,duration:badDuration}});
   assert.equal(invalid.status,400,'Lesson creation rejected invalid duration '+String(badDuration));
  }
  assert.equal((await request(base,'/api/admin/courses',{method:'POST',cookie:student,data:{title:'Forbidden Course',slug:'forbidden-course',price:1500}})).status,403);
  const createdCourse=await request(base,'/api/admin/courses',{method:'POST',cookie:staff,data:{title:'New Studio Class',slug:'new-studio-class',description:'Structured technique',price:16000,guru_price:39000}});
  assert.equal(createdCourse.status,201);
  const createdLesson=await request(base,'/api/admin/lessons',{method:'POST',cookie:staff,data:{title:'Ankle Control',course_id:createdCourse.body.id,category:'Legwork',duration:35,price:1400,free:false}});
  assert.equal(createdLesson.status,201);
  const freshCatalog=await request(base,'/api/lessons');
  const freshLesson=freshCatalog.body.lessons.find(l=>l.id===createdLesson.body.id);
  assert.equal(freshLesson.price,1400);
  assert.equal(freshLesson.duration,35);
  assert.equal(freshLesson.free,0);
  assert.ok(!freshCatalog.body.lessons.some(l=>l.title==='Bad Lesson'||l.title==='Bad Duration'));
  const deep=await request(base,'/api/mentorships',{method:'POST',cookie:student,data:{package:'Deep',video_url:'https://youtube.com/watch?v=abcdef12345',instagram:'@first',experience:'One year',goals:'Fluidity',training_frequency:'2-3 times a week',teaching:'No'}});assert.equal(deep.status,201);
  assert.equal((await request(base,'/api/admin/mentorships/'+deep.body.id,{method:'PATCH',cookie:student,data:{feedback:'Unauthorized'}})).status,403);
  assert.equal((await request(base,'/api/admin/mentorships/'+deep.body.id,{method:'PATCH',cookie:staff,data:{feedback:'Too early'}})).status,409,'Feedback must wait for payment verification');
  const overview=await request(base,'/api/admin/overview',{cookie:staff});assert.equal(overview.body.mentorships[0].training_frequency,'2-3 times a week');
  assert.equal((await request(base,'/api/admin/mentorships/'+deep.body.id+'/verify-payment',{method:'POST',cookie:staff})).status,200);
  assert.equal((await request(base,'/api/admin/mentorships/'+deep.body.id,{method:'PATCH',cookie:staff,data:{feedback:'Practice your lines'}})).status,200);
  assert.equal((await request(base,'/api/admin/mentorships/'+deep.body.id,{method:'PATCH',cookie:staff,data:{feedback:'Practice your lines',recommendations:[{kind:'lesson',id:999999}]}})).status,400);
  assert.equal((await request(base,'/api/admin/mentorships/'+deep.body.id,{method:'PATCH',cookie:staff,data:{feedback:'Practice your lines',recommendations:[{kind:'lesson',id:2},{kind:'lesson',id:2}]}})).status,400);
  const recommendations=[{kind:'lesson',id:2},{kind:'bundle',id:bundleId}];
  assert.equal((await request(base,'/api/admin/mentorships/'+deep.body.id,{method:'PATCH',cookie:staff,data:{feedback:'Practice your lines',recommendations}})).status,200);
  const reviewed=await request(base,'/api/dashboard',{cookie:student});assert.equal(reviewed.body.mentorships[0].feedback,'Practice your lines');
  assert.deepEqual(reviewed.body.mentorships[0].recommendations,recommendations);
  assert.equal((await request(base,'/api/lessons/2/watch',{cookie:student})).status,403,'Recommendations never grant access');
  const otherDashboard=await request(base,'/api/dashboard',{cookie:stranger});assert.equal(otherDashboard.body.mentorships.some(m=>m.id===deep.body.id),false,'Other students cannot read private recommendations');
  assert.equal((await request(base,'/api/admin/mentorships/'+deep.body.id,{method:'PATCH',cookie:staff,data:{feedback:'Practice your lines'}})).status,200);
  assert.deepEqual((await request(base,'/api/dashboard',{cookie:student})).body.mentorships[0].recommendations,recommendations,'Older clients preserve recommendations if omitted');

  const changedCourse=await request(base,'/api/admin/courses/1',{method:'PATCH',cookie:staff,data:{title:'Legwork Lab',slug:'legwork-lab',description:'New overview',price:17000,guru_price:39000}});assert.equal(changedCourse.status,200);
  const newPricing=await request(base,'/api/courses');assert.equal(newPricing.body.courses[0].guru_price,39000);
  const lessonEdit=await request(base,'/api/admin/lessons/2/full',{method:'PATCH',cookie:staff,data:{title:'Warm-up for ankles',category:'Waving',kind:'Element',level:'Intermediate',price:1500,duration:14,teacher:'Svitlana Yurchak',equipment:'Pole',focus:'Feet,Knees',tags:'#legwave'}});assert.equal(lessonEdit.status,200);
  const publicLessons=await request(base,'/api/lessons');const edited=publicLessons.body.lessons.find(x=>x.id===2);assert.equal(edited.equipment,'Pole');assert.equal(edited.tags,'#legwave');assert.equal('video_url' in edited,false);
  assert.equal((await request(base,'/api/subscribe',{method:'POST',data:{email:'reader@example.org',purpose:'book'}})).status,400,'Consent is required');
  assert.equal((await request(base,'/api/subscribe',{method:'POST',data:{email:'reader@example.org',purpose:'book',consent:true}})).status,201);
  const waitlist=await request(base,'/api/admin/waitlist',{cookie:staff});assert.equal(waitlist.body.entries[0].email,'reader@example.org');
  assert.equal((await request(base,'/api/admin/orders/'+order.body.id+'/approve',{method:'POST',cookie:student})).status,403);
  assert.equal((await request(base,'/api/admin/orders/'+order.body.id+'/approve',{method:'POST',cookie:staff})).status,200);
  assert.equal((await request(base,'/api/lessons/2/watch',{cookie:student})).status,200);
  const learning=await request(base,'/api/learning/2',{cookie:student});assert.equal(learning.status,200);assert.equal(learning.body.course.tier,'guru');assert.equal(learning.body.syllabus.every(l=>l.accessible),true,'Guru student may navigate enrolled lessons');
  assert.equal((await request(base,'/api/lessons/2/watch',{cookie:stranger})).status,403,'Other user cannot watch purchased course');
  assert.equal((await request(base,'/api/learning/2',{cookie:stranger})).status,403,'Other user cannot load another user course player');
  const dash=await request(base,'/api/dashboard',{cookie:student});assert.equal(dash.body.enrollments[0].tier,'guru');
  const batch=await request(base,'/api/orders/batch',{method:'POST',cookie:stranger,data:{lesson_ids:[2,3]}});
  assert.equal(batch.status,201);assert.equal(batch.body.total,3000);assert.equal(batch.body.orders.length,2);
  assert.equal((await request(base,'/api/orders/batch',{method:'POST',cookie:stranger,data:{lesson_ids:[2,3]}})).status,409,'Cannot duplicate a pending cart');
  assert.equal((await request(base,'/api/orders/batch',{method:'POST',cookie:stranger,data:{lesson_ids:[4,9999]}})).status,409,'Invalid cart is rejected atomically');
  assert.equal((await request(base,'/api/lessons/2/watch',{cookie:stranger})).status,403,'Pending cart never grants access');
  const progress=await request(base,'/api/progress/2',{method:'POST',cookie:student,data:{completed:true,homework_url:'https://example.org/homework'}});assert.equal(progress.status,200);
  assert.equal((await request(base,'/api/account/activity',{method:'POST',cookie:stranger,data:{lesson_id:2}})).status,403);
  assert.equal((await request(base,'/api/account/activity',{method:'POST',cookie:student,data:{lesson_id:2}})).status,200);
  const hw=await request(base,'/api/admin/homework',{cookie:staff});assert.equal(hw.status,200);assert.equal(hw.body.homework.length,1);
  const feedback=await request(base,'/api/admin/homework/2/2/review',{method:'POST',cookie:staff,data:{feedback:'Good technique'}});assert.equal(feedback.status,200);
  const ownReview=await request(base,'/api/account/homework-reviews',{cookie:student});assert.equal(ownReview.body.reviews.length,1);
  const learningFeedback=await request(base,'/api/learning/2',{cookie:student});assert.equal(learningFeedback.body.lesson.teacher_feedback,'Good technique');assert.equal(learningFeedback.body.lesson.homework_url,'https://example.org/homework');
  const otherReview=await request(base,'/api/account/homework-reviews',{cookie:stranger});assert.equal(otherReview.body.reviews.length,0);
  const badge=await request(base,'/api/account/achievements',{cookie:student});assert.equal(badge.body.badges.length,1);assert.equal(badge.body.streak,1);
  const change=await request(base,'/api/account/change-password',{method:'POST',cookie:student,data:{current_password:'LongUniquePassword-123',new_password:'ChangedPassword-45678'}});assert.equal(change.status,200);
  assert.equal((await request(base,'/api/dashboard',{cookie:student})).status,401,'Old sessions must be revoked');
  assert.equal((await request(base,'/api/auth/login',{method:'POST',data:{email:'one@example.org',password:'LongUniquePassword-123'}})).status,401);
  assert.equal((await request(base,'/api/auth/login',{method:'POST',data:{email:'one@example.org',password:'ChangedPassword-45678'}})).status,200);
 }finally{child.kill('SIGTERM');await rm(dir,{recursive:true,force:true})}
},{timeout:18000});
