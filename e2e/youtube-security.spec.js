import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';

// Keep synthetic media out of every existing lesson and the public catalog.
const playbackFixtures=new WeakMap();
test.afterEach(async({page})=>{
 const record=playbackFixtures.get(page);if(!record)return;playbackFixtures.delete(page);
 let id=record.id;
 if(!id){const inventory=await page.request.get('/api/admin/overview');expect(inventory.ok(),'could not inspect hidden playback fixture cleanup').toBeTruthy();id=(await inventory.json()).lessons.find(l=>l.title===record.title&&l.published===0)?.id}
 if(id){const cleaned=await page.request.patch('/api/admin/lessons/'+id,{data:{video_url:''}});expect(cleaned.ok(),'could not clear synthetic source on hidden fixture').toBeTruthy()}
});

test('Real playback grants reject unauthorized users and allow an owner-only isolated synthetic lesson',async({page,browser})=>{
 const syntheticVideo='abcdefghijk',body={clip:'main',client_id:'a'.repeat(32)};
 await page.addInitScript(()=>{window.YT={Player:class{constructor(_frame,{events}){queueMicrotask(()=>events.onReady({target:this}))}getAvailablePlaybackRates(){return [1]}getCurrentTime(){return 0}getDuration(){return 120}getPlayerState(){return 2}getVolume(){return 100}isMuted(){return false}getPlaybackRate(){return 1}setPlaybackRate(){}destroy(){}}}});
 // Real local server grants, never an external media request.
 await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'<html><body>Embedded player fixture</body></html>'}));
 await page.route('https://www.youtube.com/iframe_api',r=>r.abort());
 const publicCatalog=await (await page.request.get('/api/lessons')).json();
 const paid=publicCatalog.lessons.find(l=>l.id===2&&!l.free);expect(paid).toBeTruthy();
 expect(paid.video_url).toBeUndefined();expect(paid.video_id).toBeUndefined();
 const guest=await page.request.post('/api/learning/'+paid.id+'/playback',{data:body});
 expect(guest.status()).toBe(401);expect((await guest.json()).video_id).toBeUndefined();
 await page.goto('/#/study/'+paid.id);await expect(page.locator('#studyVideoHost iframe')).toHaveCount(0);
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview/);
 const localOrigin=new URL(page.url());expect(['127.0.0.1','localhost'].includes(localOrigin.hostname)).toBeTruthy();
 const title='Private playback fixture '+randomUUID(),record={title,id:null};playbackFixtures.set(page,record);
 const created=await page.request.post('/api/admin/lessons',{data:{title,course_id:paid.course_id,price:1500,duration:12,video_url:'https://youtu.be/'+syntheticVideo,draft:true,free:false}});
 expect(created.status()).toBe(201);
 const result=await created.json();expect(result.published).toBe(0);
 record.id=result.id;expect(Number.isSafeInteger(record.id)).toBe(true);
 const hidden=(await (await page.request.get('/api/lessons')).json()).lessons;
 expect(hidden.some(l=>l.id===record.id)).toBe(false);
 const student=await browser.newContext({baseURL:localOrigin.origin});
 try{
  const signup=await student.request.post('/api/auth/register',{data:{name:'Playback fixture student',email:'playback-'+randomUUID()+'@example.test',password:'FixturePlaybackPassword-2026!',language:'en'}});
  expect(signup.ok()).toBeTruthy();
  for(const id of [paid.id,record.id]){
   const denied=await student.request.post('/api/learning/'+id+'/playback',{data:body});
   expect(denied.status()).toBe(403);expect((await denied.json()).video_id).toBeUndefined();
  }
 }finally{await student.close()}
 await page.route('**/api/lessons/'+record.id+'/thumbnail',r=>r.fulfill({status:404,body:''}));
 await page.goto('/#/study/'+record.id);
 await expect(page.locator('.study-title')).toHaveText(title);
 await expect(page.locator('#studyVideoHost iframe')).toHaveCount(0);
 const grant=page.waitForResponse(r=>r.url().endsWith('/api/learning/'+record.id+'/playback')&&r.request().method()==='POST');
 await page.locator('#studyVideoHost .study-play-button').click();
 const response=await grant;expect(response.status()).toBe(200);
 const authorization=await response.json();
 expect(authorization.video_id).toBe(syntheticVideo);
 expect(authorization.lease_id).toMatch(/^[a-f0-9]{32}$/);
 expect(authorization.watermark).toMatch(/^LGW-[A-F0-9]{20}$/);
 const iframe=page.locator('#studyVideoHost iframe');await expect(iframe).toHaveCount(1);
 const url=new URL(await iframe.getAttribute('src'));
 expect(url.origin).toBe('https://www.youtube-nocookie.com');expect(url.pathname).toBe('/embed/'+syntheticVideo);
 expect(Object.fromEntries(url.searchParams)).toMatchObject({rel:'0',playsinline:'1',autoplay:'1',enablejsapi:'1',controls:'0'});
 await expect(iframe).toHaveAttribute('referrerpolicy','strict-origin-when-cross-origin');
 const stopped=page.waitForRequest(r=>r.url().endsWith('/api/learning/playback/stop')&&r.method()==='POST');
 await page.evaluate(()=>location.hash='#/admin/overview');
 expect((await stopped).postDataJSON().lease_id).toBe(authorization.lease_id);
 await expect(iframe).toHaveCount(0);await expect(page).toHaveURL(/#\/admin\/overview/);
});

test('Account security is accessible from student profile',async({page},info)=>{
 const email='session-controls-'+info.project.name+'-'+Date.now()+'@example.test';
 await page.goto('/#/register');
 await page.locator('#authForm [name="name"]').fill('Security Controls Student');
 await page.locator('#authForm [name="email"]').fill(email);
 await page.locator('#authForm [name="password"]').fill('StrongUniqueSessionPassword-2026');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/account/);
 await page.goto('/#/account?tab=profile');
 const openSessions=async()=>{await page.locator('[data-profile-dialog="studentSecurityDialog"]').click();await page.locator('[data-profile-dialog="studentSessionsDialog"]').click()};
 await openSessions();
 await expect(page.locator('#revokeSessionsForm')).toBeVisible();
 await page.locator('#revokeSessionsForm [name="password"]').fill('StrongUniqueSessionPassword-2026');
 await page.locator('#revokeSessionsForm button[type="submit"]').click();
 await expect(page.locator('#toast')).toContainText('Other devices have been signed out');
 await openSessions();
 await expect(page.locator('#revokeSessionsForm')).toBeVisible();
});
