import {test,expect} from '@playwright/test';

test('A stalled sign-up unlocks the form without automatically submitting again',async({page})=>{
 await page.route('**/api/email/config',route=>route.fulfill({json:{registration_open:true,enabled:true}}));
 let release,started;
 const gate=new Promise(resolve=>{release=resolve});
 const seen=new Promise(resolve=>{started=resolve});
 let calls=0;
 await page.route('**/api/auth/register',async route=>{
  calls++;started();await gate;await route.abort().catch(()=>{});
 });
 try{
  await page.goto('/#/register');
  const form=page.locator('#authForm');
  await form.locator('[name=name]').fill('Timeout Student');
  await form.locator('[name=email]').fill('timeout@example.test');
  await form.locator('[name=password]').fill('StrongTestPassword-2026');
  await page.clock.install();
  await form.locator('button[type=submit]').click();
  await seen;
  await expect(form.locator('button[type=submit]')).toBeDisabled();
  await page.clock.fastForward(19000);
  await expect(form.locator('.auth-form-error')).toContainText('Your account may already have been created');
  await expect(form.locator('button[type=submit]')).toBeEnabled();
  await expect(form.locator('[name=email]')).toHaveValue('timeout@example.test');
  expect(calls).toBe(1);
 }finally{release()}
});

test('A stalled reset request explains the uncertain result and preserves a usable form',async({page})=>{
 let release,started;
 const gate=new Promise(resolve=>{release=resolve});
 const seen=new Promise(resolve=>{started=resolve});
 let calls=0;
 await page.route('**/api/auth/reset-password',async route=>{
  calls++;started();await gate;await route.abort().catch(()=>{});
 });
 try{
  await page.goto('/#/reset-password/'+ 'a'.repeat(64));
  const form=page.locator('#resetPasswordForm');
  await form.locator('[name=password]').fill('StrongNewPassword-2026');
  await form.locator('[name=confirm_password]').fill('StrongNewPassword-2026');
  await page.clock.install();
  await form.locator('button[type=submit]').click();
  await seen;
  await expect(form.locator('button[type=submit]')).toBeDisabled();
  await page.clock.fastForward(19000);
  await expect(form.locator('.auth-form-error')).toContainText('Your password may already have changed');
  await expect(form.locator('button[type=submit]')).toBeEnabled();
  expect(calls).toBe(1);
 }finally{release()}
});
