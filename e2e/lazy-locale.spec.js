import {test,expect} from '@playwright/test';

function trackModules(page){
 const paths=[];
 page.on('request',request=>{const p=new URL(request.url()).pathname;if(p.endsWith('.js'))paths.push(p)});
 return paths;
}

test('English storefront does not download non-English dictionaries or duplicate runtimes',async({page})=>{
 const paths=trackModules(page);
 await page.goto('/#/shop');
 await expect(page.locator('.shop-results-grid')).toBeVisible();
 expect(paths.filter(p=>/^\/(?:uk-ui|i18n-es|es-.+)\.js$/.test(p))).toEqual([]);
 for(const path of ['/i18n-runtime.js','/skeletons.js','/student-workspace.js'])expect(paths.filter(p=>p===path)).toHaveLength(1);
});

test('Legacy Ukrainian reload falls back to English; direct Spanish URL selects Spanish before first render',async({page})=>{
 const paths=trackModules(page);
 await page.addInitScript(()=>{if(!localStorage.getItem('locale-fixture-initialized')){localStorage.setItem('locale-fixture-initialized','1');localStorage.setItem('legwork_lang','uk')}});
 await page.goto('/#/shop');
 await expect(page.locator('main h1')).toHaveText('Video lessons');
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page.locator('#shopSearch')).toHaveAttribute('placeholder','Search classes');
 await expect(page.locator('footer .footer-links a').first()).toHaveText('Home');
 await expect(page.locator('[data-footer-catalog]')).toHaveText('Video lessons');
 expect(paths.filter(p=>p==='/uk-ui.js')).toHaveLength(0);
 expect(paths.some(p=>p.startsWith('/es-')||p==='/i18n-es.js')).toBeFalsy();
 paths.length=0;
 await page.goto('/es/shop');
 await expect(page.locator('.shop-results-grid')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await expect(page.locator('main h1')).toHaveText('Videoclases');
 await expect(page.locator('#shopSearch')).toHaveAttribute('placeholder','Buscar clases');
 await expect(page.locator('footer .footer-links a').first()).toHaveText('Inicio');
 await expect(page.locator('[data-footer-catalog]')).toHaveText('Videoclases');
 for(const path of ['/i18n-es.js','/es-public.js'])expect(paths.filter(p=>p===path)).toHaveLength(1);
 expect(paths).not.toContain('/uk-ui.js');
 expect(await page.evaluate(()=>localStorage.getItem('legwork_lang'))).toBe('es');
 await page.goto('/es/shop#/login');
 await expect(page.locator('#authForm')).toBeVisible();
 await page.reload();
 await expect(page.locator('#authForm')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('lang','es');
});

test('language changes in student settings load once and restore the English footer',async({page})=>{
 const fixture={id:41,name:'Student',role:'student',email:'test@example.org'};
 const profile={'/api/me':{user:fixture},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/email-status':{verified:true},'/api/account/deletion-request':{request:null},'/api/account/sessions':{active_sessions:1,max_sessions:4},'/api/account/email-preferences':{entries:[]},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}};
 for(const [path,json] of Object.entries(profile))await page.route('**'+path,r=>r.fulfill({json}));
 const paths=trackModules(page);
 await page.goto('/#/account?tab=profile');
 const choose=page.locator('#studentLanguage');
 await expect(choose).toBeVisible();
 expect(await choose.locator('option').evaluateAll(options=>options.map(option=>option.value))).toEqual(['en','es']);
 await choose.selectOption('es');
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await expect(page.locator('footer .footer-links a').first()).toHaveText('Inicio');
 await expect(page.locator('[data-footer-catalog]')).toHaveText('Videoclases');
 await choose.selectOption('en');
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page.locator('footer .footer-links a').first()).toHaveText('Home');
 await expect(page.locator('[data-footer-catalog]')).toHaveText('Video lessons');
 expect(paths.filter(p=>p==='/uk-ui.js')).toHaveLength(0);
 expect(paths.filter(p=>p==='/es-public.js')).toHaveLength(1);
});

test('if a saved language asset fails, the English interface still loads and the preference survives',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','es'));
 await page.route('**/i18n-es.js*',r=>r.abort());
 await page.goto('/#/login');
 await expect(page.locator('main h1')).toHaveText('Welcome back.');
 await expect(page.locator('#toast')).toContainText('No se pudo cargar la traducción al español');
 expect(await page.evaluate(()=>localStorage.getItem('legwork_lang'))).toBe('es');
});


test('Invalid saved language falls back safely without altering other storage',async({page})=>{
 const paths=trackModules(page);
 await page.addInitScript(()=>{
  localStorage.setItem('legwork_lang','invalid');
  localStorage.setItem('locale-fixture-history','Історичний текст');
 });
 await page.goto('/#/shop');
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page.locator('.shop-results-grid')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('legwork_lang'))).toBe('en');
 expect(await page.evaluate(()=>localStorage.getItem('locale-fixture-history'))).toBe('Історичний текст');
 expect(paths.filter(p=>p==='/uk-ui.js'||p==='/i18n-es.js')).toEqual([]);
});

test('Spanish preference and supported choices survive guest, learner and Studio role changes',async({page})=>{
 const paths=trackModules(page);let role=null,mutations=[];
 await page.addInitScript(()=>{if(!localStorage.getItem('legwork_lang'))localStorage.setItem('legwork_lang','es')});
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  if(route.request().method()!=='GET'){mutations.push(path);return route.fulfill({status:403,json:{error:'No writes in role-switch fixture'}})}
  const user=role?{id:role==='admin'?900:41,name:'Історичне ім’я',role,email:'fixture@example.invalid'}:null;
  const data={'/api/me':{user,features:{}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/email/config':{enabled:true,registration_open:true,verification_required:false},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/email-status':{verified:true},'/api/account/deletion-request':{request:null},'/api/account/sessions':{active_sessions:1,max_sessions:4},'/api/account/email-preferences':{entries:[]},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/admin/overview':{counts:{users:0,pending_orders:0,paid_mentorships:0},users:[],orders:[],mentorships:[],courses:[],lessons:[]},'/api/payments/config':{enabled:false,currency:'USD'}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Unavailable in isolated role fixture'}});
 });
 await page.goto('/?fixture=guest#/');
 await expect(page.locator('.guest-school h1')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 for(const [next,url,selector] of [['student','/?fixture=student#/account?tab=profile','#studentLanguage'],['admin','/?fixture=admin#/admin/system','#studioGeneralForm select[name="language"]']]){
  role=next;await page.goto(url);
  const choose=page.locator(selector);
  await expect(choose).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang','es');
  await expect(choose).toHaveValue('es');
  expect(await choose.locator('option').evaluateAll(options=>options.map(option=>option.value))).toEqual(['en','es']);
  expect(await page.evaluate(()=>localStorage.getItem('legwork_lang'))).toBe('es');
 }
 role=null;await page.goto('/?fixture=guest-return#/');
 await expect(page.locator('.guest-school h1')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 expect(paths).not.toContain('/uk-ui.js');
 expect(mutations).toEqual([]);
});
