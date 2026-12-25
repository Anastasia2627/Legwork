import {test,expect} from '@playwright/test';
test('Explicit school preparation references are shown only for ready public lessons, with no price or access change',async({page})=>{
 const target={id:10,course_id:1,title:'Fixture target',free:false,price:1500,playback_ready:true,prerequisite_ids:[11,12,11,10,13,99]};
 const candidate=(id,title,ready=true)=>({id,course_id:1,title,price:1000,free:false,playback_ready:ready});
 const lessons=[target,candidate(11,'Teacher selected preparation'),candidate(12,'Unavailable preparation',false),{...candidate(13,'Paused preparation'),sale_paused:1},candidate(14,'Ordinary related lesson')];
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const data={'/api/me':{user:null},'/api/courses':{courses:[{id:1,slug:'fixture',title:'Fixture course'}]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/lesson/10');
 const prep=page.locator('[aria-labelledby=lessonPreparationTitle]');
 await expect(prep).toHaveText(/Suggested preparation.*Classes recommended by the school.*Teacher selected preparation/s);
 await expect(prep.locator('a')).toHaveCount(1);await expect(prep.locator('a')).toHaveAttribute('href','#/lesson/11');
 await expect(page.locator('.lesson-detail-purchase .price')).toHaveText('$15');await expect(page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:10"]')).toBeVisible();
 await expect(page.locator('.ux-recent a[href="#/lesson/11"]')).toHaveCount(0);
 await page.goto('/#/lesson/14');await expect(prep).toHaveCount(0);
});
