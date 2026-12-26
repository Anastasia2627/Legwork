import {expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';

// Use only the fresh loopback browser-test-server; its bootstrap disables all
// external payment/mail providers. No existing course or lesson is modified.
export async function withReadyFreeLesson(browser,baseURL,run){
 expect(baseURL).toBe('http://127.0.0.1:3000');
 const context=await browser.newContext({baseURL}),owner=await context.newPage();
 const token=randomUUID(),slug='fixture-free-'+token,courseTitle='Fixture free course '+token,lessonTitle='Fixture free lesson '+token;
 try{
  await owner.route('https://**',route=>route.abort());
  await owner.goto('/#/login');
  await owner.locator('#authForm [name=email]').fill('Admin');
  await owner.locator('#authForm [name=password]').fill('LegworkTestAdminPassword-2026-only');
  await owner.locator('#authForm [type=submit]').click();await expect(owner).toHaveURL(/#\/admin\/overview$/);
  try{
   const made=await owner.request.post('/api/admin/courses',{data:{title:courseTitle,slug,description:'Synthetic free practice',price:16000,guru_price:48000,draft:true}});
   expect(made.status()).toBe(201);const course=await made.json();expect(course.active).toBe(0);
   const created=await owner.request.post('/api/admin/lessons',{data:{course_id:course.id,title:lessonTitle,price:0,duration:12,free:true,draft:true,video_url:'https://youtu.be/abcdefghijk',cover_url:'https://fixture.example.test/cover.png',description:'Synthetic free practice'}});
   expect(created.status()).toBe(201);const lesson=await created.json();expect(lesson.published).toBe(0);
   const lessonApproval=await owner.request.post('/api/admin/lessons/'+lesson.id+'/publish',{data:{confirm:true}});expect(lessonApproval.ok()).toBeTruthy();expect((await lessonApproval.json()).published).toBe(1);
   const courseApproval=await owner.request.post('/api/admin/courses/'+course.id+'/publish',{data:{confirm:true}});expect(courseApproval.ok()).toBeTruthy();expect((await courseApproval.json()).active).toBe(1);
   const catalog=await owner.request.get('/api/lessons');expect(catalog.ok()).toBeTruthy();
   const ready=(await catalog.json()).lessons.find(l=>l.id===lesson.id);expect(ready).toMatchObject({id:lesson.id,course_id:course.id,title:lessonTitle,playback_ready:true});expect(Boolean(ready.free)).toBe(true);
   await run({courseId:course.id,lessonId:lesson.id,title:lessonTitle});
  }finally{
   const overview=await owner.request.get('/api/admin/overview');expect(overview.ok(),'inspect exact disposable fixture cleanup').toBeTruthy();const data=await overview.json();
   const course=data.courses.find(c=>c.slug===slug&&c.title===courseTitle);
   if(course){
    if(course.active===1){const archived=await owner.request.post('/api/admin/courses/'+course.id+'/archive',{data:{confirm:true}});expect(archived.ok(),'archive only the disposable fixture course').toBeTruthy()}
    const lesson=data.lessons.find(l=>l.course_id===course.id&&l.title===lessonTitle);
    if(lesson){const cleared=await owner.request.patch('/api/admin/lessons/'+lesson.id,{data:{video_url:''}});expect(cleared.ok(),'clear only the synthetic fixture source').toBeTruthy()}
    const catalog=await owner.request.get('/api/courses');expect(catalog.ok()).toBeTruthy();expect((await catalog.json()).courses.some(c=>c.id===course.id)).toBe(false);
    if(lesson){const publicLessons=await owner.request.get('/api/lessons');expect(publicLessons.ok()).toBeTruthy();expect((await publicLessons.json()).lessons.some(l=>l.id===lesson.id)).toBe(false)}
   }
  }
 }finally{await context.close()}
}
