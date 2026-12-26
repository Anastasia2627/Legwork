import {selectStudioNav,openStudioNav} from './helpers/studio-nav.js';
import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {withReadyFreeLesson} from './helpers/ready-free-lesson.js';
import {mockUsefulCatalog} from './helpers/compact-catalog-fixture.js';
import {EDITORIAL_DEFAULTS} from '../public/editorial-fallback.js';

const createdFixtureBundles=new WeakMap();
test.afterEach(async({page})=>{
 const record=createdFixtureBundles.get(page);if(!record)return;createdFixtureBundles.delete(page);
 let id=record.id;
 if(!id){const inventory=await page.request.get('/api/admin/bundles');expect(inventory.ok(),'could not inspect fixture bundle cleanup').toBeTruthy();id=(await inventory.json()).bundles.find(b=>b.slug===record.slug)?.id}
 if(id){const disabled=await page.request.patch('/api/admin/bundles/'+id,{data:{active:false}});expect(disabled.ok(),'could not deactivate created fixture bundle').toBeTruthy()}
});

test('Public navigation and catalog filters',async({page,browser,baseURL},info)=>{
 test.setTimeout(90000);await page.route('https://**',route=>route.abort());
 await page.goto('/#/');
 await expect(page.locator('.funnel-hero h1')).toHaveText('Master legwork. Move your own way.');
 await page.goto('/#/course');
 await expect(page.locator('.lab-course-identity')).toHaveText('Legwork Lab');
 await expect(page.locator('#prices .price-card')).toHaveCount(2);
 await withReadyFreeLesson(browser,baseURL,async({lessonId,title})=>{
  await page.goto('/#/shop');await page.reload();
  await expect(page.locator('h1')).toContainText(/video lessons/i);
  const card=page.locator('.shop-results-grid .public-catalog-card').filter({has:page.getByRole('heading',{name:title,exact:true})});
  await expect(card.locator('a.public-catalog-cover')).toHaveAttribute('href','#/lesson/'+lessonId);
  await expect(card.locator('h3 a')).toHaveAttribute('href','#/lesson/'+lessonId);
 });
 await mockUsefulCatalog(page);await page.setViewportSize({width:390,height:820});await page.reload();await expect(page.locator('.shop-results-grid .public-catalog-card').first()).toBeVisible();
 await page.locator('#shopFiltersToggle').click();
 await page.locator('#shopFilterPanel [data-shop-filter="category"][data-shop-value="Legwork"]').click();
 await expect(page).toHaveURL(/category=Legwork/);
 await expect(page.locator('.shop-results-grid .public-catalog-card').first()).toBeVisible();
 await expect(page.locator('#shopFilterPanel')).toHaveClass(/is-open/);
 await page.locator('#shopFiltersClose').click();
 await expect(page.locator('.shop-catalog')).not.toHaveAttribute('inert','');
 await page.locator('#shopSearch').fill('Knee Circle');
 await page.locator('#shopSearch').press('Enter');
 await expect(page.locator('.shop-results-grid .public-catalog-card')).toHaveCount(1);
});

test('Student can register and complete introductory lesson in classroom',async({page,browser,baseURL},info)=>{
 test.setTimeout(90000);await page.route('https://**',route=>route.abort());
 await withReadyFreeLesson(browser,baseURL,async({lessonId,title})=>{
  const email='e2e-'+info.project.name+'-'+randomUUID()+'@example.test';
  await page.goto('/#/register');
  await page.locator('#authForm [name="name"]').fill('Test Student');
  await page.locator('#authForm [name="email"]').fill(email);
  await page.locator('#authForm [name="password"]').fill('LongRandomTestPassword!2410');
  await page.locator('#authForm button[type="submit"]').click();
  await expect(page).toHaveURL(/#\/account/);
  await expect(page.locator('.student-overview .overview-welcome').getByRole('heading',{level:1,name:/^hi,? test!?$/i})).toBeVisible();
  const me=await page.evaluate(async()=>await (await fetch('/api/me')).json());expect(me.user).toMatchObject({name:'Test Student',role:'student'});
  const access=await page.request.get('/api/learning/'+lessonId);expect(access.status()).toBe(200);
  await page.goto('/#/lesson/'+lessonId);
  await page.locator('.lesson-detail-purchase a[href="#/study/'+lessonId+'"]').click();
  await expect(page).toHaveURL(new RegExp('#/study/'+lessonId+'$'));
  await expect(page.locator('.study-title')).toHaveText(title);
  await expect(page.locator('.study-shell')).toHaveClass(/is-single/);
  await expect(page.locator('#studySidebar')).toHaveCount(0);await expect(page.locator('#toggleSyllabus')).toHaveCount(0);
  await expect(page.locator('iframe')).toHaveCount(0);
  const marked=page.waitForResponse(r=>r.url().endsWith('/api/progress/'+lessonId)&&r.request().method()==='POST');
  await page.locator('#studyComplete').click();expect((await marked).ok()).toBeTruthy();
  await expect(page.locator('#studyComplete')).toContainText(/Completed|Completada/);
  const progress=await page.request.get('/api/dashboard');expect(progress.ok()).toBeTruthy();const dashboard=await progress.json();expect(dashboard.progress.find(p=>p.lesson_id===lessonId)?.completed).toBe(1);expect(dashboard.orders).toEqual([]);
  await page.goto('/#/account?tab=achievements');
  await expect(page.locator('.student-achievements .overview-metric').filter({hasText:'Completed lessons'}).locator('strong')).toHaveText('1');
 });
});

test('Non-admin student cannot open paid classroom',async({page},info)=>{
 const email='unpaid-'+info.project.name+'-'+Date.now()+'@example.test';
 await page.goto('/#/register');
 await page.locator('#authForm [name="name"]').fill('Unpaid Student');
 await page.locator('#authForm [name="email"]').fill(email);
 await page.locator('#authForm [name="password"]').fill('LongRandomTestPassword!8765');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/account/);
 await page.goto('/#/study/2');
 await expect(page).toHaveURL(/#\/lesson\/2$/);
 expect(await page.evaluate(async()=>(await fetch('/api/learning/2')).status)).toBe(403);
 await expect(page.locator('.study-content')).toHaveCount(0);await expect(page.locator('.study-content iframe')).toHaveCount(0);
});

test('Admin sign-in opens staff dashboard',async({page})=>{
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview$/);
 await expect(page.locator('#adminMount')).toBeVisible();
 await selectStudioNav(page,'[data-studio-tab="homework"]');
 await expect(page.locator('.admin-workspace')).toBeVisible();
 await expect(page.locator('#studioHomeworkHeading > .studio-commerce-head h3')).toHaveText('Homework');
});

test('Admin can publish a bundle with exact amounts; ready public contents add one item to the bag',async({page},info)=>{
 const suffix=info.project.name.toLowerCase().replace(/[^a-z0-9-]/g,'-')+'-'+randomUUID().slice(0,8),slug='practice-bundle-'+suffix,title='Practice bundle '+suffix,ids=[4,5,6];
 let createdId=null;
  await page.goto('/#/login');
  await page.locator('#authForm [name="email"]').fill('Admin');
  await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
  await page.locator('#authForm button[type="submit"]').click();
  await expect(page).toHaveURL(/#\/admin\/overview$/);
  createdFixtureBundles.set(page,{slug,id:null});
  await selectStudioNav(page,'[data-studio-tab="bundles"]');
  const view=page.locator('#studioBundles');
  await view.getByRole('button',{name:'Create bundle',exact:true}).click();
  const dialog=view.getByRole('dialog',{name:'Create bundle'}),form=dialog.locator('form');
  await form.locator('[name="title"]').fill(title);await form.locator('[name="slug"]').fill(slug);
  for(const id of ids)await form.locator('input[name="lessons"][value="'+id+'"]').check();
  await form.locator('[name="price"]').fill('32.00');await form.locator('[name="original"]').fill('45.00');
  await form.locator('details summary').click();
  await form.locator('[name="direction"]').fill('Legwork');await form.locator('[name="description"]').fill('Three technique lessons');
  const saved=page.waitForResponse(r=>r.url().endsWith('/api/admin/bundles')&&r.request().method()==='POST');
  page.once('dialog',d=>d.accept());
  await form.getByRole('button',{name:'Create bundle',exact:true}).click();
  const response=await saved;expect(response.status()).toBe(201);
  const payload=response.request().postDataJSON();
  expect(payload).toMatchObject({slug,title,price:3200,original_price:4500});
  expect([...payload.lesson_ids].sort((a,b)=>a-b)).toEqual(ids);
  createdId=(await response.json()).id;expect(Number.isSafeInteger(createdId)).toBe(true);
  createdFixtureBundles.get(page).id=createdId;
  await expect(view.locator('.studio-bundle-item').filter({hasText:title})).toBeVisible();
  const published=(await (await page.request.get('/api/bundles')).json()).bundles.find(b=>b.id===createdId);
  expect(published).toMatchObject({id:createdId,slug,title,price:3200,original_price:4500,lesson_ids:ids});
  const catalog=(await (await page.request.get('/api/lessons')).json()).lessons;
  const members=catalog.filter(l=>ids.includes(l.id));expect(members).toHaveLength(ids.length);
  await page.goto('/#/shop');
  const card=page.locator('.shop-results-grid .public-catalog-card').filter({has:page.getByRole('heading',{name:title,exact:true})});
  await expect(card).toBeVisible();
  if(members.some(l=>l.playback_ready===false)){
   // The disposable seed has no actual paid media. Preserve the real
   // unavailable state, then isolate only public readiness for the bag UI.
   await expect(card.locator('.public-catalog-price')).toHaveText('Not available yet');
   await expect(card.locator('[data-cart-bundle]')).toHaveCount(0);
   await page.route('**/api/lessons',async route=>{
    const original=await route.fetch(),data=await original.json();
    return route.fulfill({response:original,json:{...data,lessons:data.lessons.map(l=>ids.includes(l.id)?{...l,playback_ready:true}:l)}});
   });
   await page.reload();
  }
  await card.getByRole('button',{name:'Add to bag: '+title,exact:true}).click();
  await expect(card.getByRole('button',{name:'In bag · View bag: '+title,exact:true})).toHaveAttribute('aria-pressed','true');
  await page.locator('#cartBtn').click();
  await expect(page.locator('#cartDrawer')).toHaveClass(/open/);
  await expect(page.locator('#cartBody .cart-item')).toHaveCount(1);
  await expect(page.locator('#cartBody')).toContainText(title);
  await expect(page.locator('#cartBody')).toContainText('$32');
});

test('Payment controls stay disabled without merchant configuration',async({page},info)=>{
 const email='payment-off-'+info.project.name+'-'+Date.now()+'@example.test';
 await page.goto('/#/register');
 await page.locator('#authForm [name="name"]').fill('Payment Preview');
 await page.locator('#authForm [name="email"]').fill(email);
 await page.locator('#authForm [name="password"]').fill('Strong-Temporary-Password-2026');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/account/);
 await page.goto('/#/course');
 await page.locator('#prices [data-order="course"]').first().click();
 await expect(page).toHaveURL(/#\/account\?tab=orders$/);
 const pending=page.locator('.purchase-row.is-pending').filter({hasText:'Legwork Lab'});
 await expect(pending).toContainText('Independent');await expect(pending).toContainText('$160');await expect(pending).toContainText('Awaiting payment');
 await expect(pending).toContainText('Online payment is currently unavailable.');
 await expect(page.locator('[data-pay-single],[data-resume-payment],#beginPayment')).toHaveCount(0);
 const ledger=await page.evaluate(async()=>await (await fetch('/api/payments/mine')).json());expect(ledger.payments).toEqual([]);
});

test('Forgot password and invalid reset links show safe messages',async({page})=>{
 await page.goto('/#/login');
 await expect(page.locator('a[href="#/forgot-password"]')).toBeVisible();
 await page.locator('a[href="#/forgot-password"]').click();
 await expect(page.locator('.auth-workspace h1, .auth-minimal h1').first()).toContainText('Reset your password');
 await page.locator('#forgotPasswordForm [name="email"]').fill('unknown-student@example.test');
 const send=page.locator('#forgotPasswordForm button[type=submit]');
 if(await send.isEnabled()){await send.click();await expect(page.locator('#forgotPasswordForm .auth-recovery-status')).toContainText('If the address is registered')}else{await expect(page.locator('#app')).toContainText('Password reset by email is temporarily unavailable');await expect(send).toBeDisabled()}
 await page.goto('/#/reset-password/invalid');
 await expect(page.locator('#app h1, #app h2').first()).toContainText('INVALID RESET LINK');
});

test('Certificate verification and authorized staff controls appear without issuing a certificate',async({page})=>{
 let writes=0;page.on('request',r=>{if(r.url().includes('/api/admin/certificates')&&r.method()!=='GET')writes++});
 await page.goto('/#/verify-certificate/invalid');
 const verification=page.locator('.certificate-verification-page');
 await expect(verification.getByRole('heading')).toHaveText('Certificate not found');
 await expect(verification).toContainText('No issued certificate matches this reference.');
 await expect(verification.locator('dl')).toHaveCount(0);
 const guest=await page.request.get('/api/admin/certificates');expect(guest.status()).toBe(401);
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview$/);
 await expect(page.locator('#adminMount')).toBeVisible();
 await selectStudioNav(page,'[data-studio-tab="certificates"]');
 const workspace=page.locator('#studioCertificates');await expect(workspace).toBeVisible();
 await expect(workspace.locator('[data-certificate-tab=issued]')).toBeVisible();
 await expect(workspace.locator('[data-certificate-tab=ready]')).toBeVisible();
 const owner=await page.request.get('/api/admin/certificates');expect(owner.ok()).toBeTruthy();
 await page.locator('.studio-profile-menu > summary').click();
 await page.locator('.studio-student-link').click();await expect(page).toHaveURL(/#\/account\?preview=student&tab=overview$/);
 await page.goto('/#/account?preview=student&tab=achievements');
 await expect(page.locator('.student-preview-notice')).toBeVisible();
 await expect(page.locator('.achievement-certificates h3')).toHaveText('Certificates');
 await expect(page.locator('#studioCertificates,[data-issue-certificate]')).toHaveCount(0);
 expect(writes).toBe(0);
});

test('Admin edits mentorship copy in English without changing Spanish, with exact revisions',async({page})=>{
 const content=structuredClone(EDITORIAL_DEFAULTS),revisions={'mentorship:en':4,'mentorship:es':9};
 const originalEnglish=structuredClone(content.mentorship.en),originalSpanish=structuredClone(content.mentorship.es),writes=[];
 const headline='PERSONAL DANCE VIDEO REVIEW',metaTitle='Personal Mentorship · Legwork School';
 let conflict=true;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('https://**',route=>route.abort());
 await page.route('**/api/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/api/admin/content/mentorship/en'&&req.method()==='PUT'){
   const body=req.postDataJSON();writes.push(body);
   if(conflict){conflict=false;revisions['mentorship:en']++;return route.fulfill({status:409,json:{error:'Content changed; reload before saving'}})}
   if(body.expected_revision!==revisions['mentorship:en'])return route.fulfill({status:409,json:{error:'Revision conflict'}});
   content.mentorship.en={...body.values};revisions['mentorship:en']++;
   return route.fulfill({json:{ok:true,revision:revisions['mentorship:en']}});
  }
  const data={'/api/me':{user:{id:900,role:'admin',name:'Fixture owner'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:content,documents:{}},'/api/media':{assets:{}},'/api/mentorship/offers':{offers:[]},'/api/admin/overview':{users:[],orders:[],mentorships:[],courses:[],lessons:[]},'/api/admin/content':{pages:['home','course','mentorship'],content,revisions}};
  return req.method()==='GET'&&Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 const editorFor=async mode=>{
  await page.goto('/#/admin/website');
  const mobile=page.locator('[data-website-select]');await expect(mobile).toBeAttached();
  if(await mobile.isVisible())await mobile.selectOption(mode);else await page.locator('[data-website-tab="'+mode+'"]').click();
  const panel=page.locator('.website-editorial');await panel.locator('[data-page-open=mentorship]').click();
  await panel.locator('[data-editor-language]').selectOption('en');
  const editor=panel.locator('[data-editor-page=mentorship][data-editor-lang=en]');await expect(editor).toBeVisible();return editor;
 };
 const submit=async editor=>{
  const pending=page.waitForResponse(r=>r.url().endsWith('/api/admin/content/mentorship/en')&&r.request().method()==='PUT');
  await editor.locator('[type=submit]').click();return pending;
 };
 let editor=await editorFor('pages');await expect(editor).toHaveAttribute('data-revision','4');
 await editor.locator('[name=headline]').fill(headline);
 expect((await submit(editor)).status()).toBe(409);
 await expect(page.locator('#toast')).toContainText(/changed since you opened/i);
 await expect(editor.locator('[name=headline]')).toHaveValue(headline);
 expect(writes[0]).toEqual({values:{...originalEnglish,headline},expected_revision:4});
 expect(content.mentorship.en).toEqual(originalEnglish);expect(content.mentorship.es).toEqual(originalSpanish);
 const accept=dialog=>dialog.accept();page.on('dialog',accept);
 try{await page.reload()}finally{page.off('dialog',accept)}
 editor=await editorFor('pages');await expect(editor).toHaveAttribute('data-revision','5');
 await editor.locator('[name=headline]').fill(headline);expect((await submit(editor)).ok()).toBeTruthy();
 await expect(page.locator('#toast')).toContainText('Page text updated for EN');
 expect(writes[1]).toEqual({values:{...originalEnglish,headline},expected_revision:5});
 await page.goto('/#/mentorship');await expect(page.locator('.mentor-public-hero h1')).toHaveText(headline);
 editor=await editorFor('seo');await expect(editor).toHaveAttribute('data-revision','6');
 await editor.locator('[name=metaTitle]').fill(metaTitle);expect((await submit(editor)).ok()).toBeTruthy();
 await expect(page.locator('#toast')).toContainText('Page text updated for EN');
 expect(writes[2]).toEqual({values:{...originalEnglish,headline,metaTitle},expected_revision:6});expect(writes).toHaveLength(3);
 await page.goto('/#/mentorship');await expect(page.locator('.mentor-public-hero h1')).toHaveText(headline);await expect(page).toHaveTitle(metaTitle);
 await page.goto('/es/mentorship');await expect(page.locator('html')).toHaveAttribute('lang','es');await expect(page.locator('.mentor-public-hero h1')).toHaveText(originalSpanish.headline);await expect(page).toHaveTitle(originalSpanish.metaTitle);
 expect(content.mentorship.es).toEqual(originalSpanish);expect(revisions['mentorship:es']).toBe(9);expect(revisions['mentorship:en']).toBe(7);
});

test('Language settings are reversible and translate the catalog, footer and cart',async({page},info)=>{
 const email='language-'+info.project.name+'-'+Date.now()+'@example.test';
 await page.goto('/#/register');
 await page.locator('#authForm [name="name"]').fill('Language Student');
 await page.locator('#authForm [name="email"]').fill(email);
 await page.locator('#authForm [name="password"]').fill('LanguagePreferenceTest!2410');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/account/);
 async function language(value){
  await page.goto('/#/account?tab=profile');
  const select=page.locator('#studentLanguage');
  await expect(select).toBeVisible();
  await select.selectOption(value);
  await expect(page.locator('html')).toHaveAttribute('lang',value);
  await page.goto('/#/shop?level=Beginner');
  await expect(page.locator('#shopSearch')).toBeVisible();
  await expect(page.locator('body > .header select')).toHaveCount(0);
 }
 const level=page.locator('#shopFilterPanel [data-shop-filter="level"][data-shop-value="Beginner"]');
 await language('en');
 await expect(level).toHaveText('Beginner');
 await expect(page.locator('footer')).toContainText('Online dance education');
 await language('es');
 await expect(page.locator('h1')).toHaveText('Videoclases');
 await expect(level).toHaveText('Principiante');
 await expect(level).toHaveAttribute('data-shop-value','Beginner');
 await expect(page.locator('footer')).toContainText('Formación de danza online');
 await expect(page.locator('#nav [data-i18n="mentorship"]')).toHaveText('Mentoría');
 await page.locator('#cartBtn').click();
 await expect(page.locator('#cartDrawer')).toContainText('Tu cesta está vacía');
 await page.locator('#closeCart').click();
 await language('uk');
 await expect(page.locator('h1')).toContainText(/відеоуроки/i);
 await expect(level).toHaveText('Початковий');
 await expect(level).toHaveAttribute('data-shop-value','Beginner');
 await language('en');
 await expect(level).toHaveText('Beginner');
 await expect(page.locator('footer')).toContainText('Online dance education');
 await expect(page.locator('#nav [data-i18n="mentorship"]')).toHaveText('Mentorship');
});
test('Spanish sign-in feedback does not reveal authentication details',async({page})=>{
 await page.goto('/es/shop');
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await page.locator('#accountLink').click();
 await expect(page).toHaveURL(/#\/login$/);
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await page.locator('#authForm [name="email"]').fill('unknown@example.test');
 await page.locator('#authForm [name="password"]').fill('DefinitelyWrong123456');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page.locator('#toast')).toContainText('El correo o la contraseña no son correctos.');
 await expect(page.locator('#toast')).not.toContainText('unknown@example.test');
 await expect(page.locator('#authForm')).toBeVisible();
});
