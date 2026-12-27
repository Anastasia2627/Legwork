import {test,expect} from '@playwright/test';

test('Catalog highlights the playable demo and does not send empty lessons to the player',async({page})=>{
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000};
 const lesson=(id,title,free,playback_ready)=>({id,course_id:1,slug:course.slug,title,free,playback_ready,category:'Legwork',kind:'Element',duration:12,price:free?0:1500});
 const demo=lesson(24,'Lesson 8 · Leg Throw Over the Pole (Free Demo)',1,true);
 const catalog=[lesson(1,'Prestart · The basics',1,false),lesson(2,'Warm-up for ankles',0,false),lesson(3,'Published technique',0,true),demo];
 for(const [path,json] of Object.entries({'/api/me':{user:null},'/api/email/config':{registration_open:true,enabled:true,verification_required:false},'/api/courses':{courses:[course]},'/api/lessons':{lessons:catalog},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}}))
  await page.route('**'+path,r=>r.fulfill({json}));
 await page.goto('/#/shop');
 const results=page.locator('.shop-results-grid');
 await expect(results.locator('article').first()).toContainText('Lesson 8 · Leg Throw Over the Pole');
 const notReady=results.locator('.public-catalog-card.is-unavailable');
 await expect(notReady).toHaveCount(2);
 await expect(notReady.first()).toContainText('Not available yet');
 await expect(notReady.locator('[data-catalog-purchase],a[href^="#/lesson/"]')).toHaveCount(0);
 await expect(notReady.getByRole('button')).toHaveCount(0);
 const paid=results.locator('article').filter({hasText:'Published technique'});
 await expect(paid.locator('.public-catalog-price')).toHaveText('$15');
 await paid.locator('h3 a').click();
 await expect(page).toHaveURL(/#\/lesson\/3$/);
 await page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:3"]').click();
 const plans=page.getByRole('dialog',{name:'Published technique'});
 await expect(page).toHaveURL(/#\/lesson\/3$/);
 await expect(page.locator('iframe')).toHaveCount(0);
 await expect(plans.locator('[data-purchase-now]')).toHaveText('Buy now');
 await expect(plans).toContainText('$15');
 await expect(plans).toBeVisible();
 await page.keyboard.press('Escape');
 await page.goto('/#/shop?free=1');
 await expect(results.locator('article')).toHaveCount(1);
 await results.locator('h3 a').click();
 await expect(page.locator('.lesson-detail-purchase h1')).toHaveText('Lesson 8 · Leg Throw Over the Pole');
 await page.locator('.lesson-detail-purchase [data-landing-unlock="24"]').click();
 await expect(page).toHaveURL(/#\/register$/);
 await expect(page.locator('.auth-continuation')).toContainText('Lesson 8 · Leg Throw Over the Pole');
});

test('An entitled learner enters the classroom directly without loading video',async({page})=>{
 const lesson={id:27,course_id:1,title:'Parterre Opening Leg Waves',description:'A class in three parts.',free:false,playback_ready:true,price:1500,kind:'Element',category:'Legwork',duration:18};
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',tier:'none',price:16000,guru_price:48000};
 const calls=[],unexpectedCommerce=[];
 await page.route(/\/api\/(?:orders(?:\/batch)?|payments\/checkout)$/,route=>{
  if(route.request().method()==='POST')unexpectedCommerce.push(new URL(route.request().url()).pathname);
  return route.fulfill({status:500,json:{error:'Unexpected commerce request'}});
 });
 page.on('request',request=>{if(request.url().includes('/api/learning/27'))calls.push(new URL(request.url()).pathname)});
 for(const [path,json] of Object.entries({
  '/api/me':{user:{id:7,role:'student',name:'Test'}},'/api/lessons':{lessons:[lesson]},'/api/courses':{courses:[course]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},
  '/api/dashboard':{enrollments:[],lessonAccess:[27],progress:[],mentorships:[],orders:[]},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/learning/27/materials':{materials:[]},'/api/account/activity':{ok:true},
  '/api/learning/27':{lesson:{...lesson,video_available:true,completed:false,content:{}},course,syllabus:[]}
 }))await page.route('**'+path,route=>route.fulfill({json}));
 await page.setViewportSize({width:320,height:720});
 await page.goto('/#/shop');
 const card=page.locator('.shop-results-grid article').filter({hasText:lesson.title});
 await expect(card.locator('.public-catalog-price')).toHaveText('In your library');
 await expect(card).not.toContainText('$15');
 await expect(card.getByRole('link',{name:'Open class: '+lesson.title,exact:true})).toHaveAttribute('href','#/study/27');
 await card.locator('h3 a').click();
 await expect(page).toHaveURL(/#\/lesson\/27$/);
 await page.locator('.lesson-detail-purchase a[href="#/study/27"]').click();
 await expect(page).toHaveURL(/#\/study\/27$/);
 const play=page.getByRole('button',{name:'Play '+lesson.title});
 await expect(play).toBeVisible();
 await expect(page.locator('#studyVideoHost iframe')).toHaveCount(0);
 await expect(page.locator('#lessonAccessDialog')).toHaveCount(0);
 expect(calls.filter(path=>!path.endsWith('/materials'))).toEqual(['/api/learning/27']);
 expect(unexpectedCommerce).toEqual([]);
});

test('an incomplete readiness response cannot enable a purchase on the detail page',async({page})=>{
 const lesson={id:331,course_id:1,title:'Readiness missing',free:0,price:1500};
 await page.route('**/api/lessons',route=>route.fulfill({json:{lessons:[lesson]}}));
 await page.goto('/#/lesson/331');
 await expect(page.locator('#app')).toContainText('Video not available yet');
 await expect(page.locator('[data-catalog-purchase], [data-cart="331"]')).toHaveCount(0);
});
