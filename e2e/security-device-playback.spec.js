import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';

test('mobile and desktop: private video API denies unauthorized access and session controls stay inside viewport',async({page})=>{
 const catalog=await page.request.get('/api/lessons');expect(catalog.ok()).toBeTruthy();
 const data=await catalog.json();expect(Array.isArray(data.lessons)).toBeTruthy();
 for(const lesson of data.lessons){expect(lesson.video_url).toBeUndefined();expect(lesson.video_id).toBeUndefined();expect(lesson.content_json).toBeUndefined();expect(lesson.cover_url||'').not.toMatch(/(?:youtube|youtu\.be|ytimg\.com)/i)}
 const paid=data.lessons.find(l=>!l.free);expect(paid).toBeTruthy();
 const body={clip:'main',client_id:'a'.repeat(32)};
 const anonymous=await page.request.post('/api/learning/'+paid.id+'/playback',{data:body});expect(anonymous.status()).toBe(401);
 expect((await anonymous.json()).video_id).toBeUndefined();
 const password='DeviceTestPassword!42',email='device-'+randomUUID()+'@example.com';
 const signup=await page.request.post('/api/auth/register',{data:{name:'Device test',email,password,language:'en'}});expect(signup.ok()).toBeTruthy();
 const denied=await page.request.post('/api/learning/'+paid.id+'/playback',{data:body});expect(denied.status()).toBe(403);expect((await denied.json()).video_id).toBeUndefined();
 const sessions=await page.request.get('/api/account/sessions');expect(sessions.headers()['cache-control']).toContain('no-store');
 const sessionData=await sessions.json(),current=sessionData.devices.find(d=>d.current);expect(current).toBeTruthy();expect(current.token_hash).toBeUndefined();expect(current.session_hash).toBeUndefined();
 const wrong=await page.request.post('/api/account/sessions/manage',{data:{id:current.id,action:'trust',password:'wrong'}});expect(wrong.status()).toBe(403);
 await page.goto('/#/account?tab=profile');await expect(page.locator('[data-profile-dialog="studentSessionsDialog"]')).toBeVisible();await page.locator('[data-profile-dialog="studentSessionsDialog"]').click();
 const dialog=page.locator('#studentSessionsDialog');await expect(dialog).toBeVisible();
 const choices=dialog.locator('[data-device-choice]');await expect(choices).toHaveCount(1);
 await choices.first().selectOption('trust');await dialog.locator('#manageDeviceForm input[name=password]').fill(password);await dialog.locator('#manageDeviceForm button[type=submit]').click();
 await expect.poll(async()=>{const r=await page.request.get('/api/account/sessions');return (await r.json()).devices.find(d=>d.current)?.trusted}).toBe(1);
 await page.locator('[data-profile-dialog="studentSessionsDialog"]').click();await expect(dialog).toBeVisible();
 const geometry=await dialog.evaluate(el=>({width:el.getBoundingClientRect().width,viewport:document.documentElement.clientWidth,body:document.documentElement.scrollWidth}));
 expect(geometry.width).toBeLessThanOrEqual(geometry.viewport+1);expect(geometry.body).toBeLessThanOrEqual(geometry.viewport+2);
});
