import {test,expect} from '@playwright/test';

test('individual lesson is first and access dialog close stays reachable while comparing programs',async({page},testInfo)=>{
 if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:460});
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000};
 const lesson={id:2,course_id:1,title:'Phone layout test',price:1500,free:0,playback_ready:true,category:'Legwork',kind:'Element',duration:12};
 for(const [path,json] of Object.entries({'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}}}))
  await page.route('**'+path,r=>r.fulfill({json}));
 await page.goto('/#/shop');
 const trigger=page.locator('.shop-results-grid h3 a[href="#/lesson/2"]');
 await trigger.click();
 const dialog=page.locator('#lessonAccessDialog');
 const close=dialog.getByRole('button',{name:'Close',exact:true});
 await expect(dialog.locator('.lesson-access-plan h3').first()).toHaveText('Single lesson');
 await expect(dialog.getByRole('button',{name:'Add lesson to bag'})).toBeInViewport({ratio:0.95});
 await expect(close).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(dialog.getByRole('button',{name:'Add lesson to bag'})).toBeFocused();
 await expect(dialog.getByRole('button',{name:'Choose Guru'})).toBeHidden();
 await dialog.locator('summary').click();
 await dialog.getByRole('button',{name:'Choose Guru'}).scrollIntoViewIfNeeded();
 await expect(close).toBeInViewport({ratio:0.95});
 await expect(dialog.getByRole('button',{name:'Choose Guru'})).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
});
