import {test,expect} from '@playwright/test';
const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:36000};
const sample=(id,title,duration)=>({id,course_id:1,title,duration,price:1500,free:0,kind:'Element',level:'Beginner',category:'Legwork',playback_ready:true});
const lessons=[sample(1,'Unmeasured move',0),sample(2,'Longer move',12),sample(3,'Quick move',4),sample(4,'Untimed move',null)];
const bundles=[{id:10,title:'Partial practice',lesson_ids:[1,3]},{id:11,title:'Complete practice',lesson_ids:[2,3]}].map(b=>({...b,direction:'Legwork',description:'Two classes',price:2000}));
async function setup(page){for(const [path,json] of Object.entries({'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles},'/api/media':{assets:{}}}))await page.route('**'+path,r=>r.fulfill({json}));}
for(const width of [320,390]){
 test('shortest sort keeps the filter, keyboard focus and unknown durations after measured classes at '+width,async({page})=>{
  await page.setViewportSize({width,height:844});await setup(page);
  await page.goto('/shop#/shop?category=Legwork');
  const sort=page.locator('#shopSort'),titles=page.locator('.shop-results-grid h3');
  const expected=['Quick move','Longer move','Complete practice','Unmeasured move','Untimed move','Partial practice'];
  await expect(titles.first()).toHaveText('Unmeasured move');
  await sort.focus();await sort.selectOption('duration');
  await expect(sort).toBeFocused();await expect(page).toHaveURL(/category=Legwork&sort=duration/);
  await expect(titles).toHaveText(expected);
  await page.reload();await expect(titles).toHaveText(expected);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await sort.selectOption('recommended');await expect(titles.first()).toHaveText('Unmeasured move');
 });
}
test('unknown lesson and partial bundle durations stay honest in Ukrainian',async({page})=>{
 await setup(page);await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 await page.goto('/#/shop?sort=duration');
 await expect(page.locator('.shop-results-grid .lesson-card').filter({hasText:'Untimed move'}).locator('p.meta')).toHaveText('Тривалість не вказано');
 await page.locator('.shop-results-grid h3 a').filter({hasText:'Partial practice'}).click();
 await expect(page.locator('.lesson-detail-purchase .lesson-detail-meta')).toContainText('Тривалість не вказано');
 await expect(page.locator('.lesson-detail-purchase .lesson-detail-meta')).not.toContainText('4 хв');
 await page.goto('/#/bundle/11');
 await expect(page.locator('.lesson-detail-purchase .lesson-detail-meta')).toContainText('16 хв');
});
