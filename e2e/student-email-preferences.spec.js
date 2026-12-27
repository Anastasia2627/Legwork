import {test,expect} from '@playwright/test';

const records=[{purpose:'newsletter',consent_at:'2026-12-01 10:00:00',unsubscribed_at:null},{purpose:'book',consent_at:'2026-12-01 10:00:00',unsubscribed_at:'2026-12-02 10:00:00'}];
const work={
 en:{empty:'No email subscriptions recorded.',unknown:'Email preferences unavailable. Try again.',verify:'Verify your email before managing subscriptions.',checking:'Checking email preferences…',verified:'Verified',unverified:'Not verified',unknownStatus:'Email status unavailable',recorded:'Consent recorded',withdrawn:'Withdrawn'},
 es:{empty:'No hay suscripciones de correo registradas.',unknown:'Preferencias de correo no disponibles. Inténtalo de nuevo.',verify:'Verifica tu correo antes de gestionar las suscripciones.',checking:'Comprobando las preferencias de correo…',verified:'Verificado',unverified:'Sin verificar',unknownStatus:'Estado de correo no disponible',recorded:'Consentimiento registrado',withdrawn:'Retirado'}
};
const good=entries=>({json:{entries}});
const unavailable={status:503,json:{error:'Isolated unavailable preferences'}};
async function fixture(page,lang,{response=unavailable,verified=true}={}){
 const f={response,emailStatus:{json:{verified,delivery_enabled:true,verification_required:true}},writes:[],reads:0,statusReads:0,next:null};
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('https://**',r=>r.abort());
 await page.route('**/api/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname;
  if(req.method()!=='GET'){f.writes.push(path);return r.fulfill({status:403,json:{error:'Read-only preference fixture'}})}
  if(path==='/api/account/email-preferences'){f.reads++;if(f.next){const handler=f.next;f.next=null;return handler(r)}return r.fulfill(f.response)}
  if(path==='/api/account/email-status'){f.statusReads++;return r.fulfill(f.emailStatus)}
  const data={'/api/me':{user:{id:17,name:'Fixture learner',role:'student',email:'fixture@example.test'},features:{}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}},'/api/content':{pages:{},documents:{}},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/notifications':{items:[]},'/api/account/deletion-request':{request:null},'/api/account/sessions':{active_sessions:1,max_sessions:4,devices:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside read-only fixture'}});
 });
 await page.emulateMedia({reducedMotion:'reduce'});
 return f;
}
const modal=page=>page.locator('#studentEmailDialog'),region=page=>page.locator('#studentEmailPreferences'),retry=page=>region(page).locator('[data-email-preferences-retry]');
async function open(page){
 await page.locator('[data-profile-dialog=studentEmailDialog]').focus();await page.keyboard.press('Enter');await expect(modal(page)).toBeVisible();
}
async function readProfile(page){
 await page.goto('/#/account?tab=profile');await expect(page.locator('.student-profile-surface')).toBeVisible();await open(page);
}
async function noConsent(page){await expect(region(page).locator('[data-student-withdraw]')).toHaveCount(0)}
async function actualHit(page,button){
 await button.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await expect.poll(()=>button.evaluate(el=>{const r=el.getBoundingClientRect(),d=el.closest('dialog').getBoundingClientRect();return r.width>=44&&r.height>=44&&r.left>=d.left&&r.right<=d.right+1&&r.top>=Math.max(0,d.top)-1&&r.bottom<=Math.min(innerHeight,d.bottom)+1&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})).toBe(true);
}
for(const lang of ['en','es'])test('Unavailable, malformed, valid empty and recorded preference states stay distinct with read-only Retry: '+lang,async({page})=>{
 const f=await fixture(page,lang),w=work[lang];await readProfile(page);const prefs=region(page);
 await expect(prefs).toHaveAttribute('data-email-preferences-state','unavailable');await expect(prefs.getByRole('status')).toHaveText(w.unknown);await noConsent(page);
 await expect(retry(page)).toHaveAccessibleName(lang==='en'?'Try again':'Reintentar');await expect(retry(page).locator('svg')).toHaveCount(1);
 await expect(modal(page).locator('.student-setting-row').first()).toContainText(w.verified);
 await expect(page.locator('.account-partial-warning')).toHaveCount(0);
 for(const width of [320,390,1440]){await page.setViewportSize({width,height:760});await actualHit(page,retry(page));expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)}
 f.response={json:{}};const before=f.reads;await retry(page).click();await expect.poll(()=>f.reads).toBe(before+1);
 await expect(prefs).toHaveAttribute('data-email-preferences-state','unavailable');await expect(prefs.getByRole('status')).toHaveText(w.unknown);await expect(retry(page)).toBeEnabled();await noConsent(page);
 f.response=good([{...records[0],unsubscribed_at:undefined}]);await retry(page).click();await expect.poll(()=>f.reads).toBe(before+2);
 await expect(prefs).toHaveAttribute('data-email-preferences-state','unavailable');await expect(retry(page)).toBeEnabled();await noConsent(page);
 f.response=good([]);await retry(page).focus();await page.keyboard.press('Enter');await expect(prefs).toHaveAttribute('data-email-preferences-state','empty');
 await expect(prefs.getByRole('status')).toHaveText(w.empty);await expect(retry(page)).toHaveCount(0);await noConsent(page);
 f.response=good(records);await page.reload();await open(page);
 await expect(prefs).toHaveAttribute('data-email-preferences-state','ready');await expect(prefs).toContainText(w.recorded);await expect(prefs).toContainText(w.withdrawn);
 await expect(prefs.locator('[data-student-withdraw]')).toHaveCount(1);await expect(prefs.locator('[data-student-withdraw]')).toHaveAttribute('data-student-withdraw','newsletter');
 expect(f.writes).toEqual([]);
});
for(const lang of ['en','es'])test('Verification prerequisite and unknown email status never masquerade as empty or as a confirmed email: '+lang,async({page})=>{
 const f=await fixture(page,lang,{response:{status:403,json:{error:'Verify your email before managing subscriptions'}},verified:false}),w=work[lang];await readProfile(page);
 const prefs=region(page);await expect(prefs.getByRole('status')).toHaveText(w.verify);await expect(modal(page).locator('.student-setting-row').first()).toContainText(w.unverified);await noConsent(page);
 const before=f.reads,checks=f.statusReads;
 f.emailStatus={json:{verified:true,delivery_enabled:true,verification_required:true}};
 await modal(page).locator('[data-check-verification]').click();
 await expect.poll(()=>f.statusReads).toBe(checks+1);expect(f.reads).toBe(before);
 await expect(prefs.getByRole('status')).toHaveText(w.unknown);
 f.response=good([]);await retry(page).click();await expect(prefs.getByRole('status')).toHaveText(w.empty);await noConsent(page);
 for(const status of [{status:503,json:{error:'Unknown email status'}},{json:{}}]){
  f.emailStatus=status;f.response=unavailable;await page.reload();await open(page);
  await expect(modal(page).locator('.student-setting-row').first()).toContainText(w.unknownStatus);
  await expect(prefs.getByRole('status')).toHaveText(w.unknown);await expect(prefs).not.toContainText(w.verify);await noConsent(page);
 }
 expect(f.writes).toEqual([]);
});
for(const lang of ['en','es'])test('Retry is deduplicated, closed and detached responses cannot replace a fresh preference view: '+lang,async({page})=>{
 const f=await fixture(page,lang),w=work[lang];await readProfile(page);
 const prefs=region(page);let release,heldRequest,hold=new Promise(r=>{release=r}),oldResponse;
 f.next=async route=>{heldRequest=route.request();await hold;return route.fulfill(good(records))};
 const before=f.reads;await retry(page).click();
 try{
  await expect.poll(()=>f.reads).toBe(before+1);oldResponse=page.waitForResponse(r=>r.request()===heldRequest);await expect(retry(page)).toBeDisabled();await expect(prefs).toHaveAttribute('aria-busy','true');await expect(prefs.getByRole('status')).toHaveText(w.checking);
  await retry(page).evaluate(el=>el.click());expect(f.reads).toBe(before+1);
  await modal(page).locator('[data-profile-close]').click();await expect(modal(page)).toBeHidden();await open(page);
  await expect(retry(page)).toBeEnabled();await expect(prefs.getByRole('status')).toHaveText(w.unknown);
  f.response=good([]);await retry(page).click();await expect(prefs.getByRole('status')).toHaveText(w.empty);await noConsent(page);
 }finally{release()}
 await (await oldResponse).finished();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await expect(prefs).toHaveAttribute('data-email-preferences-state','empty');await noConsent(page);
 // Re-enter with an unavailable list, hold its retry and navigate away.
 f.response=unavailable;await page.reload();await open(page);
 hold=new Promise(r=>{release=r});f.next=async route=>{heldRequest=route.request();await hold;return route.fulfill(good(records))};
 const again=f.reads;await retry(page).click();
 try{
  await expect.poll(()=>f.reads).toBe(again+1);oldResponse=page.waitForResponse(r=>r.request()===heldRequest);
  await page.evaluate(()=>{location.hash='#/about'});await expect(page.locator('#app h1')).toBeVisible();await expect(prefs).toHaveCount(0);
  f.response=good([]);await page.evaluate(()=>{location.hash='#/account?tab=profile'});await expect(page.locator('.student-profile-surface')).toBeVisible();await open(page);
  await expect(prefs.getByRole('status')).toHaveText(w.empty);await noConsent(page);
 }finally{release()}
 await (await oldResponse).finished();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await expect(prefs).toHaveAttribute('data-email-preferences-state','empty');await noConsent(page);
 expect(f.writes).toEqual([]);
});
