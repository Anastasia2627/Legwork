import {test,expect} from '@playwright/test';
for(const initial of ['malformed','unavailable'])test('Unknown email configuration does not allow password-reset submission: '+initial,async({page})=>{
 let ready=false,sends=0;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/email/config'){
   if(!ready&&initial==='unavailable')return route.fulfill({status:503,json:{error:'Fixture unavailable'}});
   return route.fulfill({json:ready?{registration_open:false,enabled:true,verification_required:false}:{}});
  }
  if(path==='/api/auth/forgot-password'){sends++;return route.fulfill({json:{message:'If an account exists, check your email.'}})}
  const data={'/api/me':{user:null},'/api/courses':{courses:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/forgot-password');
 const form=page.locator('#forgotPasswordForm'),email=form.locator('[name=email]'),submit=form.locator('[type=submit]');
 await email.fill('fixture@example.test');await expect(submit).toBeDisabled();
 await form.dispatchEvent('submit');expect(sends).toBe(0);
 ready=true;await form.locator('[data-route-retry]').click();await expect(email).toHaveValue('fixture@example.test');await expect(submit).toBeEnabled();
 await submit.click();await expect(form.locator('.auth-recovery-status')).toBeVisible();expect(sends).toBe(1);
 await page.goto('/#/register');await expect(page.locator('#authForm')).toHaveCount(0);await expect(page.locator('.auth-panel')).toContainText('New accounts are temporarily unavailable');
});

test('Re-entering the same synthetic verification link shares one consume request',async({page})=>{
 const token='a'.repeat(64);let consumes=0,release;const held=new Promise(resolve=>{release=resolve});
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/auth/verify-email'){consumes++;await held;return route.fulfill({json:{message:'Fixture link confirmed'}})}
  const data={'/api/me':{user:null},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/verify-email/'+token);
 try{
  await expect.poll(()=>consumes).toBe(1);await page.evaluate(()=>location.hash='#/');await expect(page.locator('.funnel-home')).toBeVisible();
  await page.evaluate(token=>location.hash='#/verify-email/'+token,token);await expect(page.locator('[data-skeleton=status]')).toBeVisible();expect(consumes).toBe(1);
 }finally{release()}
 await expect(page.locator('#app')).toContainText('Fixture link confirmed');expect(consumes).toBe(1);
 expect(await page.evaluate(token=>Object.values(sessionStorage).some(value=>value.includes(token)),token)).toBe(false);
});

test('Confirmation resend errors and authoritative status are visible inside the profile modal',async({page})=>{
 let sends=0,reads=0,verified=false;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/auth/resend-verification'){sends++;return sends===1?route.fulfill({status:429,json:{error:'Fixture limit'}}):route.fulfill({json:{message:'Fixture queued'}})}
  if(path==='/api/account/email-status'){reads++;return route.fulfill({json:{verified,delivery_enabled:true,verification_required:true}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture',email:'fixture@example.test'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/deletion-request':{request:null},'/api/account/sessions':{active_sessions:1,max_sessions:4},'/api/account/email-preferences':{entries:[]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/account?tab=profile');await page.locator('[data-profile-dialog=studentEmailDialog]').click();
 const modal=page.locator('#studentEmailDialog'),status=modal.locator('[data-verification-status]'),resend=modal.locator('#resendVerification');
 await resend.click();await expect(status).toBeVisible();expect(await status.textContent()).not.toBe('');expect(sends).toBe(1);
 await resend.click();await expect(status).toContainText('Email delivery is not confirmed');expect(sends).toBe(2);
 const before=reads;verified=true;await modal.locator('[data-check-verification]').click();await expect(status).toHaveText('This account email is confirmed.');expect(reads).toBe(before+1);await expect(resend).toBeHidden();
});
