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
 await results.getByRole('link',{name:'Choose access'}).click();
 await expect(page.getByRole('dialog',{name:'Choose your access'})).toContainText('Published technique');
 await page.goto('/#/shop?free=1');
 await expect(results.locator('article')).toHaveCount(1);
 await results.locator('h3 a').click();
 await expect(page).toHaveURL(/#\/lesson\/24$/);
 await page.locator('[data-watch="24"]').click();
 await expect(page.locator('.auth-continuation')).toContainText(demo.title);
});
