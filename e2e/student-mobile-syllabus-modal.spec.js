import {test,expect} from '@playwright/test';
test('Mobile curriculum keeps focus and background actions isolated until close or desktop resize',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const course={id:1,title:'Fixture course',slug:'fixture',tier:'guru'},lesson=id=>({id,course_id:1,title:'Fixture class '+id,accessible:true,completed:false,free:false,content:{},duration:12,homework_url:''}),lessons=[lesson(24),lesson(25)];
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/activity':{ok:true},'/api/learning/24':{lesson:lessons[0],course,syllabus:lessons}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/study/24');
 const trigger=page.locator('#toggleSyllabus'),sidebar=page.locator('#studySidebar'),close=sidebar.locator('[data-study-syllabus-close]');
 await expect(trigger).toBeVisible();await trigger.click();
 await expect(sidebar).toHaveAttribute('role','dialog');await expect(sidebar).toHaveAttribute('aria-modal','true');await expect(close).toBeFocused();
 expect(await page.locator('.study-content').evaluate(node=>node.inert)).toBe(true);
 const last=sidebar.locator('a[href]').last();
 await page.keyboard.press('Shift+Tab');await expect(last).toBeFocused();
 await page.keyboard.press('Tab');await expect(close).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(trigger).toBeFocused();await expect(trigger).toHaveAttribute('aria-expanded','false');await expect(sidebar).not.toHaveAttribute('aria-modal','true');
 expect(await page.locator('.study-content').evaluate(node=>node.inert)).toBe(false);
 expect(await sidebar.evaluate(node=>node.inert)).toBe(true);
 await trigger.click();await page.setViewportSize({width:1200,height:844});
 await expect(sidebar).not.toHaveAttribute('aria-modal','true');
 expect(await page.locator('.study-content').evaluate(node=>node.inert)).toBe(false);
 const complete=page.locator('#studyComplete');await complete.focus();await expect(complete).toBeFocused();
});
