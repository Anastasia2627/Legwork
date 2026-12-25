import {selectStudioNav} from './helpers/studio-nav.js';
import {test,expect} from '@playwright/test';

test('Security activity is visible to school administrators without displaying secrets',async({page})=>{
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview/);
 await selectStudioNav(page,'[data-studio-tab="system"]');
 const disclosure=page.locator('[data-owner-settings="security-activity"]');
 await expect(disclosure).toBeVisible();
 const section=disclosure.locator('.admin-security-section');
 await expect(section).toHaveCount(0);
 await disclosure.locator(':scope > summary').click();
 await expect(section).toBeVisible();
 await expect(section).toContainText('Security activity');
 await expect(section.locator('.studio-security-table tbody tr').first()).toBeVisible();
 await expect(section).toContainText('auth · login');
 await expect(section).not.toContainText('LegworkTestAdminPassword-2026-only');
});


test('Security activity is lazy, ignores a stale read, and retries locally without showing unexpected detail fields',async({page})=>{
 let calls=0,release;const held=new Promise(resolve=>{release=resolve});
 const event={id:1,occurred_at:Date.now(),actor_user_id:1,actor_name:'Fixture owner',action:'auth.login',outcome:'success',http_status:200,target_type:'account',target_id:'1',details:{course_id:'17',password:'never-show-fixture-secret'}};
 await page.route('**/api/admin/security-audit?limit=35',async route=>{
  calls++;
  if(calls===1){await held;try{await route.fulfill({json:{events:[{...event,actor_name:'Stale response marker'}]}})}catch{}return}
  if(calls===2)return route.fulfill({status:503,json:{error:'Fixture unavailable'}});
  return route.fulfill({json:{events:[event,{...event,id:2,action:'auth.login_rejected',outcome:'denied',http_status:403}]}});
 });
 try{
  await page.goto('/#/login');
  await page.locator('#authForm [name="email"]').fill('Admin');
  await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
  await page.locator('#authForm button[type="submit"]').click();
  await expect(page).toHaveURL(/#\/admin\/overview/);
  await selectStudioNav(page,'[data-studio-tab="system"]');
  const disclosure=page.locator('[data-owner-settings="security-activity"]'),summary=disclosure.locator(':scope > summary');
  await expect(summary).toBeVisible();expect(calls).toBe(0);
  await summary.click();await expect.poll(()=>calls).toBe(1);
  await page.evaluate(()=>location.hash='#/admin/overview');await expect(page).toHaveURL(/#\/admin\/overview/);
  release();
  await expect(page.locator('#studio-overview')).not.toContainText('Stale response marker');
  await selectStudioNav(page,'[data-studio-tab="system"]');
  await expect(disclosure).not.toHaveAttribute('open','');
  await summary.click();await expect.poll(()=>calls).toBe(2);
  await expect(disclosure.getByRole('alert')).toContainText('Security activity could not be loaded');
  await expect(disclosure.locator('.admin-security-section')).toHaveCount(0);
  await disclosure.getByRole('button',{name:'Retry',exact:true}).click();
  const section=disclosure.locator('.admin-security-section');
  await expect(section.locator('tbody tr')).toHaveCount(2);
  await section.getByRole('combobox',{name:'Status'}).selectOption('success');
  await expect(section.locator('tbody tr')).toHaveCount(1);
  await section.getByRole('searchbox',{name:'Search events'}).fill('missing');
  await expect(section.locator('tbody tr')).toHaveCount(0);
  await section.getByRole('searchbox',{name:'Search events'}).fill('Fixture owner');
  const trigger=section.getByRole('button',{name:'Event details'});await trigger.click();
  const detail=section.getByRole('dialog',{name:'Event details'});
  await expect(detail).toContainText('course_id');await expect(detail).toContainText('17');
  await expect(detail).not.toContainText('never-show-fixture-secret');
  await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
  await summary.click();await expect(section).toHaveCount(0);
  expect(calls).toBe(3);
 }finally{release()}
});

test('Student identity cannot mount an owner security activity disclosure',async({page})=>{
 let auditReads=0;
 await page.route('**/api/admin/security-audit?limit=35',route=>{auditReads++;return route.fulfill({status:403,json:{error:'Forbidden'}})});
 await page.route('**/api/me',route=>route.fulfill({json:{user:{id:81,role:'student',name:'Fixture student'}}}));
 await page.route('**/api/account/notifications',route=>route.fulfill({json:{items:[]}}));
 await page.route('**/api/account/saved-classes',route=>route.fulfill({json:{ids:[]}}));
 await page.route('**/api/dashboard',route=>route.fulfill({json:{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]}}));
 await page.goto('/#/admin/system');
 await expect(page.locator('#app')).toContainText('Only the school administrator can open this workspace.');
 await expect(page.locator('#adminMount')).toHaveCount(0);
 await expect(page.locator('[data-owner-settings="security-activity"]')).toHaveCount(0);
 expect(auditReads).toBe(0);
});
