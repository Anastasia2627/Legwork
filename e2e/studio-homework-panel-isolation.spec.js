import {expect,test} from '@playwright/test';

test('Loading Homework stays isolated when the owner switches to Sales',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.goto('/#/login');
 const form=page.locator('#authForm');
 await form.locator('[name="email"]').fill('Admin');
 await form.locator('[name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await form.locator('button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview$/);
 let release,requested;
 const held=new Promise(resolve=>{release=resolve});
 const observed=new Promise(resolve=>{requested=resolve});
 await page.route('**/api/admin/homework?**',async route=>{
  requested();await held;await route.continue();
 });
 try{
  await page.goto('/#/admin/homework');
  await observed;
  await page.goto('/#/admin/business');
  await expect(page.locator('#studio-business')).toBeVisible();
  await expect(page.locator('#studioHomeworkHeading')).toHaveCount(1);
  await expect(page.locator('#studioHomeworkHeading')).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
 }finally{release();}
 await page.goto('/#/admin/homework');
 await expect(page.locator('#studio-homework > #studioHomeworkHeading')).toBeVisible();
 await expect(page.locator('#studio-homework')).not.toHaveAttribute('aria-busy','true');
});
