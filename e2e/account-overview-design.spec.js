import {test,expect} from '@playwright/test';
const user={id:88,role:'student',name:'Fixture Learner',email:'fixture@example.test'};
const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:36000};
const demo={id:24,course_id:1,title:'Lesson 8 · Leg Throw Over the Pole (Free Demo)',free:true,price:0,duration:11,category:'Legwork',kind:'Element',playback_ready:true,sort_order:1};
const paid={id:25,course_id:1,title:'Fixture technique with a very long title',free:false,price:1500,duration:null,category:'Legwork',kind:'Element',playback_ready:true,sort_order:2};
const dashboard={enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]};
const achievement={streak:0,badges:[],completed:0,activity_days:[]};
const unverified={verified:false,verification_required:true,delivery_enabled:true};
const known={verified:true,verification_required:true,delivery_enabled:true};
async function fixture(page,options={}){
 const f={lang:'en',user,lessons:[demo,paid],dashboard,achievement,reviews:[],status:unverified,reads:0,sends:0,writes:[],...options};
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),f.lang);
 await page.route('**/api/**',async route=>{
  const p=new URL(route.request().url()).pathname,method=route.request().method();
  if(method!=='GET')f.writes.push(p);
  if(p==='/api/account/email-status'){f.reads++;return f.status===null?route.fulfill({status:503,json:{error:'Fixture outage'}}):route.fulfill({json:f.status});}
  if(p==='/api/auth/resend-verification'){f.sends++;expect(route.request().postDataJSON().language).toBe(f.lang==='es'?'es':'en');return f.resend?f.resend(route,f.sends):route.fulfill({json:{ok:true,message:'Fixture queued'}});}
  if(p==='/api/dashboard'&&f.dashboard===null)return route.fulfill({status:503,json:{error:'Fixture outage'}});
  if(p==='/api/account/achievements'&&f.achievement===null)return route.fulfill({status:503,json:{error:'Fixture outage'}});
  if(p==='/api/account/homework-reviews'&&f.reviews===null)return route.fulfill({status:503,json:{error:'Fixture outage'}});
  if(p==='/api/learning/24')return route.fulfill({json:{lesson:{...demo,completed:false,content:{intro:'Fixture practice'},video_available:false},course:{...course,tier:'none'},syllabus:[{...demo,accessible:true}]}}); 
  const data={'/api/me':{user:f.user},'/api/courses':{courses:[course]},'/api/lessons':{lessons:f.lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/dashboard':f.dashboard,'/api/account/achievements':f.achievement,'/api/account/homework-reviews':{reviews:f.reviews},'/api/account/deletion-request':{request:null},'/api/account/sessions':{active_sessions:1,max_sessions:4},'/api/account/email-preferences':{entries:[]},'/api/account/certificates':{certificates:[]},'/api/email/config':{registration_open:true,enabled:true,verification_required:true},'/api/account/activity':{ok:true},'/api/learning/24/materials':{materials:[]},'/api/learning/24/notes':{note:{body:'',revision:0}}};
  return Object.hasOwn(data,p)?route.fulfill({json:data[p]}):route.fulfill({status:503,json:{error:'Fixture endpoint isolated'}});
 });
 return f;
}
const locale={
 en:{hello:'Hi, Fixture',confirm:'Confirm your email',send:'Send link',check:'Check status',rate:'Too many attempts',accepted:'Email delivery is not confirmed',unconfirmed:'This account email is not confirmed yet.',confirmed:'This account email is confirmed.',title:'Email confirmed',catalog:'Catalog',meta:'Free class',begin:'Start free lesson'},
 es:{hello:'Hola, Fixture',confirm:'Confirma tu correo',send:'Enviar enlace',check:'Comprobar estado',rate:'Demasiados intentos',accepted:'La entrega del correo no está confirmada',unconfirmed:'El correo de esta cuenta aún no está confirmado.',confirmed:'El correo de esta cuenta está confirmado.',title:'Correo confirmado',catalog:'Catálogo',meta:'Clase gratis',begin:'Empezar clase gratis'},
 uk:{hello:'Привіт, Fixture!',confirm:'Підтвердьте пошту',send:'Надіслати посилання',check:'Перевірити статус',rate:'Забагато спроб',accepted:'Доставку листа не підтверджено',unconfirmed:'Пошту цього акаунта ще не підтверджено.',confirmed:'Пошту цього акаунта підтверджено.',title:'Пошту підтверджено',catalog:'Каталог',meta:'Безкоштовний урок',begin:'Почати урок'}
};
for(const lang of ['en','es','uk'])test('Overview localized free start and verification states: '+lang,async({page})=>{
 const words=locale[lang];let release;const pending=new Promise(r=>release=r);
 const f=await fixture(page,{lang,resend:async(route,n)=>{if(n===1){await pending;return route.fulfill({status:429,json:{error:'Fixture rate limit'}})}return route.fulfill({json:{ok:true,message:'Fixture queued'}})}});
 const root=page.locator('.student-overview'),notice=root.locator('.overview-verification'),resend=notice.locator('#resendVerification'),check=notice.locator('[data-check-verification]'),status=notice.locator('[data-verification-status]');
 await page.goto('/#/account?tab=overview');
 await expect(root.locator('.overview-welcome h1')).toHaveText(words.hello);
 await expect(root.locator(':scope > :nth-child(2)')).toHaveClass(/overview-verification/);
 await expect(notice.locator('h2')).toHaveText(words.confirm);
 await expect(resend).toHaveText(words.send);await expect(check).toHaveText(words.check);
 await expect(page.locator('.cabinet-primary-nav [data-tab=explore]')).toHaveAccessibleName(words.catalog);
 await expect(root.locator('.overview-resume-copy h3')).toHaveText('Lesson 8 · Leg Throw Over the Pole');await expect(root.locator('.overview-lesson-meta')).toContainText(words.meta);await expect(root.locator('.overview-lesson-meta')).toContainText('11 '+(lang==='uk'?'хв':'min'));
 await expect(root.locator('.overview-resume-card a')).toHaveCount(1);await expect(root.locator('.overview-cta')).toHaveText(words.begin);await expect(root.locator('.overview-cta')).toHaveAttribute('href','#/study/24');
 await expect(root.locator('.overview-hero-media')).toHaveAttribute('aria-hidden','true');
 expect(f.sends).toBe(0);await resend.click();
 try{await expect(resend).toBeDisabled();await expect(check).toBeDisabled();await expect(resend).toHaveAttribute('aria-busy','true');expect(f.sends).toBe(1)}finally{release()}
 await expect(status).toContainText(words.rate);await expect(resend).toBeEnabled();
 await resend.click();await expect(status).toContainText(words.accepted);expect(f.sends).toBe(2);
 await check.click();await expect(status).toHaveText(words.unconfirmed);
 f.status=known;await check.click();await expect(status).toHaveText(words.confirmed);await expect(notice.locator('h2')).toHaveText(words.title);await expect(resend).toBeHidden();
 expect(f.sends).toBe(2);expect(f.writes.filter(p=>p.includes('/auth/'))).toEqual(['/api/auth/resend-verification','/api/auth/resend-verification']);expect(f.writes.some(p=>p.includes('/orders'))).toBe(false);
 await root.locator('.overview-cta').click();await expect(page).toHaveURL(/#\/study\/24$/);await expect(page.locator('.study-title')).toHaveText('Lesson 8 · Leg Throw Over the Pole');expect(f.writes.some(p=>p.includes('/orders'))).toBe(false);
});
test('Unavailable, disabled and malformed email checks remain fail-closed; fresh GET restores resend only when supported',async({page})=>{
 const f=await fixture(page,{lang:'uk',status:null});
 const notice=page.locator('.overview-verification'),check=notice.locator('[data-check-verification]'),resend=notice.locator('#resendVerification'),status=notice.locator('[data-verification-status]');
 await page.goto('/#/account?tab=overview');await expect(notice.locator('h2')).toHaveText('Статус пошти недоступний');await expect(resend).toHaveCount(0);
 await expect(page.locator('.account-partial-warning')).toBeVisible();await expect(page.locator('.overview-cta')).toBeVisible();
 await check.click();await expect(status).toContainText('Сервіс тимчасово недоступний');
 f.status={};await check.click();await expect(status).toHaveText('Не вдалося перевірити поточний статус акаунта.');
 f.status={...unverified,delivery_enabled:false};await check.click();await expect(notice.locator('h2')).toHaveText('Підтвердьте пошту');await expect(notice).toContainText('зверніться до школи');await expect(resend).toHaveCount(0);
 f.status=unverified;await check.focus();await check.press('Enter');await expect(resend).toBeVisible();await expect(check).toBeFocused();
 f.status={...unverified,delivery_enabled:'yes'};await check.click();await expect(resend).toBeHidden();expect(f.sends).toBe(0);
});
test('Late confirmation response cannot insert status into a different account view',async({page})=>{
 let release;const held=new Promise(r=>release=r);const f=await fixture(page,{resend:async route=>{await held;return route.fulfill({json:{ok:true,message:'Fixture queued'}})}});
 await page.goto('/#/account?tab=overview');await page.locator('#resendVerification').click();
 try{await expect.poll(()=>f.sends).toBe(1);await page.locator('.cabinet-primary-nav [data-tab=lessons]').click();await expect(page.locator('#studentLibraryMount')).toBeVisible()}finally{release()}
 await expect(page.locator('.overview-verification')).toHaveCount(0);await expect(page.locator('.cabinet-main')).not.toContainText('Email delivery is not confirmed');
 await page.locator('.cabinet-primary-nav [data-tab=overview]').click();await expect(page.locator('.overview-verification')).toBeVisible();await expect(page.locator('[data-verification-status]')).toBeHidden();expect(f.sends).toBe(1);
});
test('Purchased next/revisit, truthful course progress, metrics, UTC activity and existing action routes remain',async({page})=>{
 const f=await fixture(page,{status:known,dashboard:{...dashboard,enrollments:[{...course,tier:'guru'}],progress:[{lesson_id:24,completed:1},{lesson_id:25,completed:0}],mentorships:[{id:1}]},achievement:{completed:1,streak:2,badges:[],activity_days:['2026-12-24','2026-12-25'],activity_timezone:'UTC',activity_today:'2026-12-25'},reviews:[{lesson_id:24}]});
 const root=page.locator('.student-overview');
 await page.goto('/#/account?tab=overview');await expect(root.locator('.overview-verification')).toHaveCount(0);
 await expect(root.locator('.overview-cta')).toHaveText('Continue lesson');await expect(root.locator('.overview-cta')).toHaveAttribute('href','#/study/25');await expect(root.locator('.overview-progress')).toHaveAttribute('aria-valuenow','50');await expect(root.locator('.overview-lesson-meta')).toHaveText('Legwork LabLesson 2');await expect(root.locator('.overview-metrics a')).toHaveCount(2);
 await expect(root.locator('.overview-week-day')).toHaveCount(7);await expect(root.locator('.overview-week-day.has-activity')).toHaveCount(2);await expect(root.locator('.overview-action[href="#/study/24?tab=homework"]')).toBeVisible();await expect(root.locator('.overview-action[href="#/account?tab=homework"]')).toBeVisible();await expect(root.locator('.overview-action[href="#/account?tab=reviews"]')).toBeVisible();
 await expect(root.locator('.overview-achievements')).toHaveAttribute('href','#/account?tab=achievements');const practice=root.locator('.student-practice-tools');await expect(practice).not.toHaveAttribute('open','');await practice.locator('summary').click();await expect(practice).toHaveAttribute('open','');await expect(practice.locator('#dailyPracticeMount')).toBeVisible();
 f.dashboard={...f.dashboard,progress:[{lesson_id:24,completed:1},{lesson_id:25,completed:1}]};await page.reload();await expect(root.locator('.overview-cta')).toHaveText('Review lesson');await expect(root.locator('.overview-progress')).toHaveAttribute('aria-valuenow','100');
});
test('Empty and partial dashboard states retain navigation and do not invent metrics or ready lessons',async({page})=>{
 const f=await fixture(page,{status:known,lessons:[{...demo,playback_ready:false},paid],achievement:null,reviews:null});
 const root=page.locator('.student-overview');
 await page.goto('/#/account?tab=overview');await expect(root.locator('.overview-empty')).toBeVisible();await expect(root.locator('.overview-cta')).toHaveAttribute('href','#/account?tab=explore');await expect(root.locator('.overview-metric')).toHaveCount(0);await expect(root.locator('.overview-achievements')).toHaveCount(0);
 await expect(root.locator('.account-partial-warning')).toBeVisible();await expect(root.locator('.overview-resume-card')).toHaveCount(0);
 f.dashboard=null;await page.reload();await expect(page.locator('.account-load-error')).toBeVisible();await expect(root).toHaveCount(0);
 f.dashboard=dashboard;await page.locator('.account-load-error [data-tab=overview]').click();await expect(root.locator('.overview-empty')).toBeVisible();
});
for(const failed of [false,true])test('Overview swappable artwork remains decorative and stable: '+failed,async({page})=>{
 const f=await fixture(page,{status:known,lessons:[{...demo,cover_url:'/fixture-dashboard-cover.svg'},paid]});
 let release;const pending=new Promise(r=>release=r);await page.route('**/fixture-dashboard-cover.svg',async r=>{await pending;return failed?r.fulfill({status:404,body:'fixture missing'}):r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#8799aa"/></svg>'})});
 await page.setViewportSize({width:390,height:844});await page.goto('/#/account?tab=overview',{waitUntil:'domcontentloaded'});
 const frame=page.locator('.overview-hero-media'),placeholder=frame.locator('.overview-hero-placeholder'),image=frame.locator('img'),cta=page.locator('.overview-cta');
 await expect(placeholder).toBeVisible();await expect(image).toBeHidden();const before=await frame.boundingBox(),beforeCTA=await cta.boundingBox();
 try{const response=page.waitForResponse(r=>r.url().endsWith('/fixture-dashboard-cover.svg'));release();await response;failed?await expect(placeholder).toBeVisible():await expect(image).toBeVisible();if(failed)await expect(image).toBeHidden();else await expect(placeholder).toBeHidden();}finally{release()}
 const after=await frame.boundingBox(),afterCTA=await cta.boundingBox();for(const key of ['x','y','width','height'])expect(Math.abs(before[key]-after[key])).toBeLessThanOrEqual(1);expect(Math.abs(beforeCTA.y-afterCTA.y)).toBeLessThanOrEqual(1);
 expect(f.sends).toBe(0);
});
