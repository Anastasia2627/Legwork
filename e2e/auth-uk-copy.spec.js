import {test,expect} from '@playwright/test';

test('Legacy Ukrainian preference falls back to readable English email instructions are readable at 320px without submitting',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 let mutations=0;
 await page.route('**/api/**',route=>{
  if(route.request().method()!=='GET'){mutations++;return route.abort();}
  if(new URL(route.request().url()).pathname==='/api/email/config')return route.fulfill({json:{registration_open:true,enabled:true,verification_required:true}});
  return route.continue();
 });
 await page.goto('/#/register');
 const registered=page.locator('#authForm');
 await expect(registered.locator('#authEmail')).toHaveAttribute('aria-describedby','authEmailHint');
 await expect(registered.locator('#authEmailHint')).toHaveText('We’ll send a confirmation link to this address.');
 await page.goto('/#/forgot-password');
 await expect(page.locator('#forgotPasswordForm')).toBeVisible();
 await expect(page.getByText('Enter your account email. If the address is registered, we will send a secure reset link. The link expires in 30 minutes.',{exact:true})).toBeVisible();
 await expect(page.locator('#forgotPasswordForm button[type=submit]')).toBeEnabled();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
 expect(mutations).toBe(0);
});
