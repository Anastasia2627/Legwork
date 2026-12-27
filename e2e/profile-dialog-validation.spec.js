import {test,expect} from '@playwright/test';

const synthetic='Fixture only 123456!';
const devices=[{id:'fixture-current',label:'Same browser',current:true,trusted:false},{id:'fixture-other',label:'Same browser',current:false,trusted:true}];
async function fixture(page,lang){
 const writes=[];
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('https://**',r=>r.abort());
 await page.route('**/api/**',r=>{
  const req=r.request(),path=new URL(req.url()).pathname;
  if(req.method()!=='GET'){writes.push(path);return r.fulfill({status:403,json:{error:'Read-only profile fixture'}})}
  const data={'/api/me':{user:{id:17,name:'Fixture learner',role:'student',email:'fixture@example.test'},features:{}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}},'/api/content':{pages:{},documents:{}},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/notifications':{items:[]},'/api/account/email-status':{verified:true},'/api/account/deletion-request':{request:null},'/api/account/sessions':{active_sessions:2,max_sessions:4,devices},'/api/account/email-preferences':{entries:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/account/achievements':{streak:0,completed:0,badges:[]},'/api/account/homework-reviews':{reviews:[]}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside read-only fixture'}});
 });
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/#/account?tab=profile');
 await expect(page.locator('.student-profile-surface')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('lang',lang);
 return writes;
}
const security=page=>page.locator('[data-profile-dialog="studentSecurityDialog"]');
async function openSecurityChild(page,id){
 await security(page).focus();await page.keyboard.press('Enter');
 const parent=page.locator('#studentSecurityDialog');await expect(parent).toBeVisible();
 const button=parent.locator('[data-profile-dialog="'+id+'"]');await button.focus();await page.keyboard.press('Enter');
 const child=page.locator('#'+id);await expect(child).toBeVisible();await expect(parent).toBeHidden();return child;
}
async function discard(page,dialog,{accept=true,closeButton=false}={}){
 const confirmation=page.waitForEvent('dialog');
 const dismissal=closeButton?dialog.locator('[data-profile-close]').click():page.keyboard.press('Escape');
 const prompt=await confirmation;expect(prompt.type()).toBe('confirm');
 await (accept?prompt.accept():prompt.dismiss());await dismissal;
 if(accept){await expect(dialog).toBeHidden();await expect(dialog).not.toHaveAttribute('data-dirty','true');await expect(security(page)).toBeFocused()}
 else await expect(dialog).toBeVisible();
}
async function visibleAlert(dialog,alert){
 await expect(alert).toBeVisible();await expect(alert).toHaveAttribute('role','alert');
 await expect.poll(()=>alert.evaluate(el=>{
  const r=el.getBoundingClientRect(),host=el.closest('dialog').getBoundingClientRect();
  const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return r.left>=host.left&&r.right<=host.right+1&&r.top>=Math.max(0,host.top)-1&&r.bottom<=Math.min(innerHeight,host.bottom)+1&&el.contains(hit);
 })).toBe(true);
}
const widths=[320,390,1440];
for(const lang of ['en','es'])test('Confirmed discard clears every session form, declined discard preserves both: '+lang,async({page})=>{
 const writes=await fixture(page,lang);
 for(const width of widths){
  await page.setViewportSize({width,height:760});
  const dialog=await openSecurityChild(page,'studentSessionsDialog'),choices=dialog.locator('[data-device-choice]');
  await expect(choices).toHaveCount(2);
  await expect(choices.nth(0)).toHaveAccessibleName(lang==='en'?'Device action 1 · Same browser · This device':'Acción del dispositivo 1 · Same browser · Este dispositivo');
  await expect(choices.nth(1)).toHaveAccessibleName(lang==='en'?'Device action 2 · Same browser':'Acción del dispositivo 2 · Same browser');
  const first=dialog.locator('#manageDeviceForm [name=password]'),second=dialog.locator('#revokeSessionsForm [name=password]');
  await choices.first().selectOption('trust');await first.fill(synthetic);await second.fill(synthetic+' other');
  await discard(page,dialog,{accept:false});
  await expect(first).toHaveValue(synthetic);await expect(second).toHaveValue(synthetic+' other');await expect(choices.first()).toHaveValue('trust');
  await discard(page,dialog,{closeButton:width===390});
  await openSecurityChild(page,'studentSessionsDialog');
  await expect(first).toHaveValue('');await expect(second).toHaveValue('');await expect(choices.first()).toHaveValue('');await expect(choices.last()).toHaveValue('');
  await expect(dialog.locator('[data-profile-validation]')).toBeHidden();
  await dialog.locator('[data-profile-close]').click();await expect(dialog).toBeHidden();
 }
 expect(writes).toEqual([]);
});
for(const lang of ['en','es'])test('Password mismatch remains visibly and accessibly inside the native dialog until corrected: '+lang,async({page})=>{
 const writes=await fixture(page,lang);
 for(const width of widths){
  await page.setViewportSize({width,height:760});
  const dialog=await openSecurityChild(page,'studentPasswordDialog'),form=dialog.locator('#passwordForm'),alert=form.locator('[data-profile-validation]'),current=form.locator('[name=current_password]'),next=form.locator('[name=new_password]'),confirm=form.locator('[name=confirm_password]');
  await current.fill(synthetic);await next.fill(synthetic+' next');await confirm.fill(synthetic+' mismatch');
  await form.locator('button').click();
  await visibleAlert(dialog,alert);
  await expect(alert).toHaveText(lang==='en'?'Passwords do not match':'Las contraseñas no coinciden');
  await expect(confirm).toBeFocused();await expect(confirm).toHaveAttribute('aria-invalid','true');await expect(confirm).toHaveAttribute('aria-describedby','studentPasswordValidation');
  await expect(current).toHaveValue(synthetic);await expect(next).toHaveValue(synthetic+' next');await expect(confirm).toHaveValue(synthetic+' mismatch');
  await confirm.fill(synthetic+' another');await expect(alert).toBeVisible();await expect(confirm).toHaveAttribute('aria-invalid','true');
  await confirm.fill(synthetic+' next');await expect(alert).toBeHidden();await expect(confirm).not.toHaveAttribute('aria-invalid','true');await expect(confirm).not.toHaveAttribute('aria-describedby','studentPasswordValidation');
  await expect(current).toHaveValue(synthetic);await expect(next).toHaveValue(synthetic+' next');
  await discard(page,dialog,{closeButton:true});
  await openSecurityChild(page,'studentPasswordDialog');
  await expect(current).toHaveValue('');await expect(next).toHaveValue('');await expect(confirm).toHaveValue('');await expect(alert).toBeHidden();
  await dialog.locator('[data-profile-close]').click();
 }
 expect(writes).toEqual([]);
});
for(const lang of ['en','es'])test('Device choice validation identifies zero/multiple actions in modal and clears only when exactly one is selected: '+lang,async({page})=>{
 const writes=await fixture(page,lang);
 for(const width of widths){
  await page.setViewportSize({width,height:760});
  const dialog=await openSecurityChild(page,'studentSessionsDialog'),form=dialog.locator('#manageDeviceForm'),alert=form.locator('[data-profile-validation]'),choices=form.locator('[data-device-choice]'),password=form.locator('[name=password]'),first=choices.first(),other=choices.last();
  await password.fill(synthetic);await form.locator('button[type=submit]').click();
  await visibleAlert(dialog,alert);await expect(alert).toHaveText(lang==='en'?'Choose exactly one device action':'Elige exactamente una acción');
  await expect(first).toBeFocused();await expect(first).toHaveAttribute('aria-invalid','true');await expect(first).toHaveAttribute('aria-describedby','studentDeviceValidation');
  await first.selectOption('trust');await expect(alert).toBeHidden();await expect(first).not.toHaveAttribute('aria-invalid','true');
  await other.selectOption('untrust');await form.locator('button[type=submit]').click();
  await visibleAlert(dialog,alert);await expect(first).toBeFocused();await expect(first).toHaveAttribute('aria-invalid','true');await expect(other).toHaveAttribute('aria-invalid','true');await expect(other).toHaveAttribute('aria-describedby','studentDeviceValidation');
  await expect(password).toHaveValue(synthetic);await expect(first).toHaveValue('trust');await expect(other).toHaveValue('untrust');
  await password.fill(synthetic+' unchanged validation');await expect(alert).toBeVisible();
  await other.selectOption('');await expect(alert).toBeHidden();await expect(first).not.toHaveAttribute('aria-invalid','true');await expect(other).not.toHaveAttribute('aria-invalid','true');await expect(other).not.toHaveAttribute('aria-describedby','studentDeviceValidation');
  await discard(page,dialog);
  await openSecurityChild(page,'studentSessionsDialog');await expect(password).toHaveValue('');await expect(alert).toBeHidden();await dialog.locator('[data-profile-close]').click();
 }
 expect(writes).toEqual([]);
});
