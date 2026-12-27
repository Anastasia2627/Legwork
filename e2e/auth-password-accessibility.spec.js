import {test,expect} from '@playwright/test';
test('Sign-in separates the password field, visibility control and recovery action',async({page})=>{
 await page.setViewportSize({width:320,height:850});
 await page.goto('/#/login');
 const form=page.locator('#authForm');
 const input=form.getByLabel('Password',{exact:true});
 const toggle=form.getByRole('button',{name:'Show password',exact:true});
 await expect(input).toHaveAttribute('type','password');
 await expect(form.locator('.auth-password-field').getByRole('link',{name:'Forgot password?'})).toBeVisible();
 await form.getByLabel('Email',{exact:true}).focus();await page.keyboard.press('Tab');await expect(input).toBeFocused();
 await page.keyboard.press('Tab');await expect(toggle).toBeFocused();
 await page.keyboard.press('Space');await expect(input).toHaveAttribute('type','text');
 await expect(form.getByRole('button',{name:'Hide password',exact:true})).toBeFocused();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
 await form.getByRole('link',{name:'Forgot password?'}).click();
 await expect(page.locator('#forgotPasswordForm')).toBeVisible();
});

for(const lang of ['en','es'])test('Auth recovery actions and reset fields retain accessible labels and touch targets / '+lang,async({page})=>{
 const t=(en,es)=>lang==='es'?es:en,writes=[];
 await page.addInitScript(l=>localStorage.setItem('legwork_lang',l),lang);
 await page.route('**/api/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(req.method()!=='GET'){writes.push(path);return route.fulfill({status:403,json:{error:'Read-only auth fixture'}})}
  const data={'/api/me':{user:null},'/api/email/config':{registration_open:true,enabled:true,verification_required:true},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  return route.fulfill({json:data[path]||{}});
 });
 const touch=async locator=>{
  await expect(locator).toBeVisible();const b=await locator.boundingBox();
  expect(b.width).toBeGreaterThanOrEqual(44);expect(b.height).toBeGreaterThanOrEqual(44);
  expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual((await page.viewportSize()).width+1);
 };
 for(const [path,selectors] of [
  ['/#/login',['#authForm .auth-password-recovery','#authForm>.description a']],
  ['/#/register',['#authForm>.description a']],
  ['/#/forgot-password',['#forgotPasswordForm>a']],
  ['/#/reset-password/'+'a'.repeat(64),['#resetPasswordForm>a']]
 ]){
  await page.goto(path);await expect(page.locator('html')).toHaveAttribute('lang',lang);
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});
   for(const selector of selectors)await touch(page.locator(selector));
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  }
 }
 const form=page.locator('#resetPasswordForm'),password=form.locator('[name=password]'),confirm=form.locator('[name=confirm_password]');
 const newName=t('New password (at least 12 characters)','Contraseña nueva (al menos 12 caracteres)'),confirmName=t('Confirm new password','Confirmar contraseña nueva');
 const first=form.getByRole('button',{name:t('Show new password','Mostrar contraseña nueva'),exact:true}),second=form.getByRole('button',{name:t('Show confirmation password','Mostrar contraseña de confirmación'),exact:true});
 await expect(password).toHaveAccessibleName(newName);await expect(confirm).toHaveAccessibleName(confirmName);
 await expect(password).toHaveAttribute('autocomplete','new-password');await expect(confirm).toHaveAttribute('autocomplete','new-password');
 await expect(password).toHaveAttribute('minlength','12');await expect(confirm).toHaveAttribute('minlength','12');
 expect(await form.locator('label').evaluateAll(labels=>labels.every(l=>l.htmlFor&&l.control?.tagName==='INPUT'&&!l.querySelector('button')))).toBe(true);
 await expect(first).toHaveAttribute('aria-controls','resetPassword');await expect(second).toHaveAttribute('aria-controls','resetConfirmPassword');
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});await touch(first);await touch(second);
 }
 await password.focus();await page.keyboard.press('Tab');await expect(first).toBeFocused();await page.keyboard.press('Space');
 const hideFirst=form.getByRole('button',{name:t('Hide new password','Ocultar contraseña nueva'),exact:true});
 await expect(hideFirst).toBeFocused();await expect(hideFirst).toHaveAttribute('aria-pressed','true');await expect(password).toHaveAttribute('type','text');await expect(confirm).toHaveAttribute('type','password');
 await expect(password).toHaveAccessibleName(newName);await expect(confirm).toHaveAccessibleName(confirmName);
 await page.keyboard.press('Tab');await expect(confirm).toBeFocused();await page.keyboard.press('Tab');await expect(second).toBeFocused();await page.keyboard.press('Space');
 const hideSecond=form.getByRole('button',{name:t('Hide confirmation password','Ocultar contraseña de confirmación'),exact:true});
 await expect(hideSecond).toBeFocused();await expect(confirm).toHaveAttribute('type','text');
 await expect(confirm).toHaveAccessibleName(confirmName);await expect(password).toHaveAccessibleName(newName);
 await hideFirst.click();await expect(password).toHaveAttribute('type','password');await expect(confirm).toHaveAttribute('type','text');
 await password.fill('FixturePasswordOne-2026');await confirm.fill('FixturePasswordTwo-2026');
 await form.locator('button[type=submit]').click();await expect(form.locator('[role=alert]')).toBeVisible();expect(writes).toEqual([]);
 await confirm.fill('FixturePasswordOne-2026');await expect(form.locator('[role=alert]')).toBeHidden();expect(writes).toEqual([]);
});
