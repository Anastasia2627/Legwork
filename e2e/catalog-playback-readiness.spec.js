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
 await expect(page).toHaveURL(/#\/lesson\/3$/);
 const details=page.locator('.lesson-detail-purchase');
 await expect(details.locator('.price')).toHaveText('$15');
 await expect(page.locator('.study-video-host,iframe')).toHaveCount(0);
 await details.getByRole('button',{name:'Choose access'}).click();
 const plans=page.getByRole('dialog',{name:'Choose your access'});
 await expect(plans).toContainText('Published technique');
 await expect(plans).toContainText('$15');
 await page.goto('/#/shop?free=1');
 await expect(results.locator('article')).toHaveCount(1);
 await results.locator('h3 a').click();
 await expect(page).toHaveURL(/#\/lesson\/24$/);
 await page.locator('[data-watch="24"]').click();
 await expect(page.locator('.auth-continuation')).toContainText(demo.title);
});

test('An entitled learner sees the price before explicitly opening the classroom',async({page})=>{
 const lesson={id:27,course_id:1,title:'Parterre Opening Leg Waves',description:'A class in three parts.',free:false,playback_ready:true,price:1500,kind:'Element',category:'Legwork',duration:18};
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',tier:'none',price:16000,guru_price:48000};
 const calls=[];
 page.on('request',request=>{if(request.url().includes('/api/learning/27'))calls.push(new URL(request.url()).pathname)});
 for(const [path,json] of Object.entries({
  '/api/me':{user:{id:7,role:'student',name:'Test'}},'/api/lessons':{lessons:[lesson]},'/api/courses':{courses:[course]},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}},
  '/api/dashboard':{enrollments:[],lessonAccess:[27]},'/api/account/activity':{ok:true},
  '/api/learning/27':{lesson:{...lesson,video_available:true,completed:false,content:{}},course,syllabus:[]}
 }))await page.route('**'+path,route=>route.fulfill({json}));
 await page.setViewportSize({width:320,height:720});
 await page.goto('/#/shop');
 const card=page.locator('.shop-results-grid article').filter({hasText:lesson.title});
 await expect(card.locator('.lesson-catalog-price')).toHaveText('$15');
 await expect(card.locator('[data-catalog-owned]')).toBeVisible();
 await card.locator('h3 a').click();
 await expect(page).toHaveURL(/#\/lesson\/27$/);
 const details=page.locator('.lesson-detail-purchase');
 await expect(details.locator('.price')).toHaveText('$15');
 await expect(details.getByText(lesson.description)).toBeVisible();
 await expect(details.getByRole('button',{name:'Choose access'})).toHaveCount(0);
 expect(calls).toEqual([]);
 await details.getByRole('button',{name:'Study now'}).click();
 await expect(page).toHaveURL(/#\/study\/27$/);
 const play=page.getByRole('button',{name:'Play '+lesson.title});
 await expect(play).toBeVisible();
 await expect(page.locator('#studyVideoHost iframe')).toHaveCount(0);
 expect(calls).toEqual(['/api/learning/27']);
});
