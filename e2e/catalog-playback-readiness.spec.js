import {test,expect} from '@playwright/test';

test('Catalog highlights the playable demo and does not send empty lessons to the player',async({page})=>{
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000};
 const lesson=(id,title,free,playback_ready)=>({id,course_id:1,slug:course.slug,title,free,playback_ready,category:'Legwork',kind:'Element',duration:12,price:free?0:1500});
 const demo=lesson(24,'Lesson 8 · Leg Throw Over the Pole (Free Demo)',1,true);
 const catalog=[lesson(1,'Prestart · The basics',1,false),lesson(2,'Warm-up for ankles',0,false),lesson(3,'Published technique',0,true),demo];
 for(const [path,json] of Object.entries({'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:catalog},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}}}))
  await page.route('**'+path,r=>r.fulfill({json}));
 await page.goto('/#/shop');
 const results=page.locator('.shop-results-grid');
 await expect(results.locator('article').first()).toContainText(demo.title);
 const notReady=results.locator('[data-catalog-unavailable]');
 await expect(notReady).toHaveCount(2);
 await expect(notReady.first()).toContainText('Video not available yet');
 await expect(notReady.getByRole('link')).toHaveCount(0);
 await expect(notReady.getByRole('button')).toHaveCount(0);
 const paid=results.locator('article').filter({hasText:'Published technique'});
 await expect(paid.locator('.lesson-catalog-price')).toHaveText('$15');
 await paid.getByRole('link',{name:'View lesson'}).click();
 const plans=page.getByRole('dialog',{name:'Published technique'});
 await expect(page).toHaveURL(/#\/shop$/);
 await expect(page.locator('iframe')).toHaveCount(0);
 await expect(plans).toContainText('This lesson is locked');
 await expect(plans).toContainText('$15');
 await page.goto('/#/shop?free=1');
 await expect(results.locator('article')).toHaveCount(1);
 await results.locator('h3 a').click();
 await expect(page).toHaveURL(/#\/study\/24$/);
 await expect(page.locator('.auth-continuation')).toContainText(demo.title);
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
  '/api/me':{user:{id:7,role:'student',name:'Test'}},'/api/lessons':{lessons:[lesson]},'/api/courses':{courses:[course]},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}},
  '/api/dashboard':{enrollments:[],lessonAccess:[27]},'/api/account/activity':{ok:true},
  '/api/learning/27':{lesson:{...lesson,video_available:true,completed:false,content:{}},course,syllabus:[]}
 }))await page.route('**'+path,route=>route.fulfill({json}));
 await page.setViewportSize({width:320,height:720});
 await page.goto('/#/shop');
 const card=page.locator('.shop-results-grid article').filter({hasText:lesson.title});
 await expect(card.locator('[data-catalog-owned]')).toHaveText('IN YOUR LIBRARY');
 await expect(card).not.toContainText('$15');
 await expect(card.getByRole('link',{name:'Open lesson'})).toHaveAttribute('href','#/study/27');
 await card.locator('h3 a').click();
 await expect(page).toHaveURL(/#\/study\/27$/);
 const play=page.getByRole('button',{name:'Play '+lesson.title});
 await expect(play).toBeVisible();
 await expect(page.locator('#studyVideoHost iframe')).toHaveCount(0);
 await expect(page.locator('#lessonAccessDialog')).toHaveCount(0);
 expect(calls).toEqual(['/api/learning/27']);
 expect(unexpectedCommerce).toEqual([]);
});
