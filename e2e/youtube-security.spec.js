import {test,expect} from '@playwright/test';
import {selectStudioNav} from './helpers/studio-nav.js';

// Restore the local disposable fixture even if a playback assertion fails.
const originalVideo=new WeakMap();
test.afterEach(async({page})=>{
 if(!originalVideo.has(page))return;
 const value=originalVideo.get(page);originalVideo.delete(page);
 const dismissDirty=dialog=>dialog.accept();page.on('dialog',dismissDirty);
 try{
  await page.goto('/#/admin/school');await page.reload();
  const cleanup=page.locator('[data-lesson-full="2"]'),details=cleanup.locator('xpath=..');
  await expect(details).toBeAttached();
  if(!await details.evaluate(el=>el.open))await details.locator('summary').click();
  const field=cleanup.locator('[name="video_url"]');
  if(await field.inputValue()!==value){await field.fill(value);await cleanup.locator('button[type="submit"]').click();await expect(page.locator('#toast')).toContainText('Lesson details updated')}
 }finally{page.off('dialog',dismissDirty)}
});

test('Only authorized users can load a YouTube iframe for a paid lesson',async({page})=>{
 const id='abcdefghijk';
 await page.addInitScript(()=>{window.YT={Player:class{constructor(_frame,{events}){queueMicrotask(()=>events.onReady({target:this}))}getAvailablePlaybackRates(){return [1]}getCurrentTime(){return 0}getDuration(){return 120}getPlayerState(){return 2}getVolume(){return 100}isMuted(){return false}getPlaybackRate(){return 1}setPlaybackRate(){}destroy(){}}}});
 // The access test exercises the real school server, not external YouTube availability.
 await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'<html><body>Embedded player fixture</body></html>'}));
 await page.goto('/#/study/2');
 await expect(page.locator('#studyVideoHost iframe')).toHaveCount(0);
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview/);
 await selectStudioNav(page,'[data-studio-tab="school"]');
 const editor=page.locator('[data-lesson-full="2"]');
 await editor.locator('xpath=..').locator('summary').click();
 originalVideo.set(page,await editor.locator('[name="video_url"]').inputValue());
 await editor.locator('[name="video_url"]').fill('https://youtu.be/'+id);
 await editor.locator('button[type="submit"]').click();
 await expect(page.locator('#toast')).toContainText('Lesson details updated');
 await page.goto('/#/study/2');
 const grant=page.waitForResponse(r=>r.url().endsWith('/api/learning/2/playback')&&r.request().method()==='POST');
 await page.locator('#studyVideoHost .study-play-button').click();
 const authorization=await (await grant).json();
 expect(authorization.video_id).toBe(id);
 expect(authorization.lease_id).toMatch(/^[a-f0-9]{32}$/);
 expect(authorization.watermark).toMatch(/^LGW-[A-F0-9]{20}$/);
 const iframe=page.locator('#studyVideoHost iframe');
 await expect(iframe).toHaveCount(1);
 const url=new URL(await iframe.getAttribute('src'));
 expect(url.origin).toBe('https://www.youtube-nocookie.com');expect(url.pathname).toBe('/embed/'+id);
 expect(Object.fromEntries(url.searchParams)).toMatchObject({rel:'0',playsinline:'1',autoplay:'1',enablejsapi:'1',controls:'0'});
 await expect(iframe).toHaveAttribute('referrerpolicy','strict-origin-when-cross-origin');
 const stopped=page.waitForRequest(r=>r.url().endsWith('/api/learning/playback/stop')&&r.method()==='POST');
 await page.evaluate(()=>location.hash='#/admin/overview');
 await stopped;await expect(iframe).toHaveCount(0);
 await expect(page).toHaveURL(/#\/admin\/overview/);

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
