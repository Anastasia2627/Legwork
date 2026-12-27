import {selectStudioNav,openStudioNav} from './helpers/studio-nav.js';
import {test,expect} from '@playwright/test';

test('Student can cancel a pending order from the account and request again',async({page},info)=>{
 const email='cancel-ui-'+info.project.name+'-'+Date.now()+'@example.test';
 await page.goto('/#/register');
 await page.locator('#authForm [name="name"]').fill('Cancellation Student');
 await page.locator('#authForm [name="email"]').fill(email);
 await page.locator('#authForm [name="password"]').fill('TestStudentPassword-Safe-9951');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/account/);
 await page.goto('/#/course');
 await page.locator('#prices [data-order="course"]').first().click();
 await expect(page).toHaveURL(/#\/account\?tab=orders$/);
 const pending=page.locator('.purchase-row.is-pending'),open=pending.locator('[data-purchase-open]');
 await expect(open).toHaveCount(1);
 const oldOrder=await open.getAttribute('data-purchase-open');
 await open.click();
 const sheet=page.locator('#purchaseDetailSheet'),cancel=sheet.locator('[data-cancel-order="'+oldOrder+'"]');
 await expect(cancel).toBeVisible();
 await cancel.click();
 await expect(page.locator('.ui-confirm-dialog')).toBeVisible();
 await page.locator('.ui-confirm-dialog button[value="cancel"]').click();
 await expect(cancel).toBeVisible();
 await cancel.click();
 await page.locator('.ui-confirm-dialog button[value="confirm"]').click();
 const cancelled=page.locator('.purchase-row[data-purchase-category=cancelled]').filter({has:page.locator('[data-purchase-open="'+oldOrder+'"]')});
 await expect(cancelled).toContainText(/cancelled/i);
 await expect(page.locator('[data-cancel-order="'+oldOrder+'"]')).toHaveCount(0);
 await page.goto('/#/course');
 await page.locator('#prices [data-order="course"]').first().click();
 await expect(page).toHaveURL(/#\/account\?tab=orders$/);
 await expect(pending).toHaveCount(1);
 const nextOrder=await pending.locator('[data-purchase-open]').getAttribute('data-purchase-open');expect(nextOrder).not.toBe(oldOrder);
 await pending.locator('[data-purchase-open]').click();await expect(sheet.locator('[data-cancel-order="'+nextOrder+'"]')).toBeVisible();
});

test('Administrator can replace and clear public story media without editing source',async({page})=>{
 await page.route('https://**',route=>route.request().url()==='https://fixture.example.test/story.jpg'?route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jlh8AAAAASUVORK5CYII=','base64')}):route.abort());
 await page.goto('/#/login');
 expect(['localhost','127.0.0.1','[::1]']).toContain(new URL(page.url()).hostname);
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview$/);
 const key='home_timeline_1',target='https://fixture.example.test/story.jpg';
 const read=async()=>{
  const response=await page.request.get('/api/admin/media');expect(response.ok()).toBeTruthy();
  const slot=(await response.json()).slots.find(asset=>asset.key===key);expect(slot).toBeTruthy();
  return Object.fromEntries(['url','alt','credit','source_url'].map(name=>[name,slot[name]||'']));
 };
 const original=await read();
 const openEditor=async()=>{
  await page.goto('/#/admin/website');await expect(page.locator('#adminMount')).toBeVisible();
  const mobile=page.locator('[data-website-select]');
  await expect(mobile).toBeAttached();
  if(await mobile.isVisible())await mobile.selectOption('media');else await page.locator('[data-website-tab="media"]').click();
  const group=page.locator('details.media-admin-row').filter({has:page.locator('[data-media-slot="'+key+'"]')});
  await expect(group).toHaveCount(1);await group.locator(':scope > summary').click();
  return group.locator('[data-media-slot="'+key+'"]');
 };
 try{
  const form=await openEditor();
  await form.locator('[name="url"]').fill(target);await form.locator('[name="alt"]').fill('Fixture story image');
  const write=page.waitForResponse(res=>res.url().endsWith('/api/admin/media/'+key)&&res.request().method()==='PATCH');
  await form.locator('[type="submit"]').click();expect((await write).ok()).toBeTruthy();
  await expect(form.locator('.media-save-result')).toHaveText('Saved');
  expect(await read()).toMatchObject({url:target,alt:'Fixture story image'});
  await page.goto('/#/about');
  const first=page.locator('.home-story .home-journey-item').first();
  await expect(first.locator('img.home-journey-img')).toHaveAttribute('src',target);
  const clearForm=await openEditor();
  await clearForm.locator('[data-clear-media]').click();
  const clear=page.waitForResponse(res=>res.url().endsWith('/api/admin/media/'+key)&&res.request().method()==='PATCH');
  await page.locator('.ui-confirm-dialog button[value="confirm"]').click();expect((await clear).ok()).toBeTruthy();
  await expect(clearForm.locator('.media-save-result')).toHaveText('Saved');
  expect(await read()).toEqual({url:'',alt:'',credit:'',source_url:''});
  await page.goto('/#/about');await expect(first.locator('img.home-journey-img')).toHaveCount(0);
 }finally{
  const restored=await page.request.patch('/api/admin/media/'+key,{data:original});
  expect(restored.ok(),'Restore exact test fixture media slot').toBeTruthy();
  expect(await read()).toEqual(original);
 }
});

test('Staff content readiness links to a single full lesson editor',async({page})=>{
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview$/);
 await expect(page.locator('#adminMount')).toBeVisible();
 await selectStudioNav(page,'[data-studio-tab="school"]');
 await page.locator('details.studio-catalog-optional').filter({has:page.locator('.admin-content-readiness')}).locator(':scope > summary').click();
 const summary=page.locator('.admin-content-readiness');
 await expect(summary).toBeVisible();
 await expect(summary).toContainText('Video sources');
 await expect(summary).toContainText('Cover images');
 await expect(summary).toContainText('Descriptions');
 await expect(page.locator('[data-edit-lesson]')).toHaveCount(0);
 await expect(page.locator('[data-lesson-full]').first()).toBeAttached();
 await summary.locator('[data-jump-admin="adminLessonEditor"]').click();
 await expect(page.locator('#adminLessonEditor')).toBeFocused();
});

// Pending owner decision: these historical operational controls are not mounted
// in the current Studio. Keep the original checks visible and failing until
// the owner decides their safe placement; this is independent of readiness.
test('Owner settings keep operational diagnostics server-only',async({page})=>{
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview$/);
 await expect(page.locator('#adminMount')).toBeVisible();
 await selectStudioNav(page,'[data-studio-tab="system"]');
 const settings = page.locator('#studio-system');
 await expect(settings.locator('#studioGeneralForm')).toBeVisible();
 await expect(settings.locator('[data-owner-settings="mfa"] summary')).toBeVisible();
 await expect(page.locator('.admin-mail-health, .admin-recovery-section, [data-owner-settings="services"]')).toHaveCount(0);

 // Exercise the authenticated read paths without changing any operational state.
 const mail = await page.request.get('/api/admin/email-outbox');
 expect(mail.ok()).toBeTruthy();
 expect(await mail.json()).toMatchObject({stats: expect.any(Array), enabled: expect.any(Boolean)});
 const recovery = await page.request.get('/api/admin/recovery');
 expect(recovery.ok()).toBeTruthy();
 expect(await recovery.json()).toMatchObject({supported: false, kind: 'node-sqlite'});
});
