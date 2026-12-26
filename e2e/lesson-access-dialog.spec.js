import {test,expect} from '@playwright/test';

test('individual lesson purchase sheet is reachable, closes accessibly, and program choices remain separate',async({page},testInfo)=>{
 if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:460});
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000};
 const lesson={id:2,course_id:1,title:'Phone layout test',price:1500,free:0,playback_ready:true,category:'Legwork',kind:'Element',duration:12};
 for(const [path,json] of Object.entries({'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}}))
  await page.route('**'+path,r=>r.fulfill({json}));
 await page.goto('/#/shop');
 await page.locator('.shop-results-grid h3 a[href="#/lesson/2"]').click();
 const trigger=page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:2"]');await trigger.click();
 const dialog=page.locator('.student-purchase-sheet');
 const close=dialog.getByRole('button',{name:'Close',exact:true}),buy=dialog.locator('[data-purchase-now]'),bag=dialog.locator('[data-purchase-bag]');
 await expect(dialog.getByRole('heading',{name:'Phone layout test'})).toBeVisible();
 await expect(dialog.locator('.student-purchase-price')).toHaveText('$15');
 await expect(buy).toHaveText('Buy now');await expect(buy).toBeInViewport({ratio:0.95});
 await expect(bag).toHaveAccessibleName('Add to bag');await expect(bag).toBeInViewport({ratio:0.95});
 await expect(close).toBeFocused();
 await page.keyboard.press('Tab');await expect(buy).toBeFocused();
 await page.keyboard.press('Tab');await expect(bag).toBeFocused();
 await expect(close).toBeInViewport({ratio:0.95});
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
 await page.locator('.ux-lesson-membership a[href="#/course"]').click();
 await expect(page.locator('#prices [data-order=course][data-plan=self]')).toBeVisible();
 await expect(page.locator('#prices [data-order=course][data-plan=guru]')).toBeVisible();
});
