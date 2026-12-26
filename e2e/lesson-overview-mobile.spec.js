import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:36000};
const lesson={id:26,course_id:1,title:'Parterre Side Leg Waves',price:1500,free:0,playback_ready:true,category:'Legwork',kind:'Element',level:'All levels',equipment:'Any support',duration:0};
async function fixture(page,{user=null,owned=false,lessons=[lesson]}={}){
 const calls=[];
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;calls.push(path);
  const data={'/api/me':{user},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/dashboard':{enrollments:[],lessonAccess:owned?[26]:[],progress:[],mentorships:[],orders:[]},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/learning/26/materials':{materials:[]},'/api/email/config':{enabled:true,registration_open:true,verification_required:false}};
  if(path==='/api/lessons/26/thumbnail')return route.fulfill({status:404,body:''});
  if(path==='/api/learning/26')return route.fulfill({json:{lesson:{...lesson,video_available:true,content:{}},course,syllabus:[]}});
  return route.fulfill({json:data[path]||{}});
 });
 return calls;
}
test('An owned lesson opens directly and still requires pressing Play',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 const calls=await fixture(page,{user:{id:11,role:'student',name:'Fixture'},owned:true});
 await page.setViewportSize({width:320,height:610});await page.goto('/#/shop');
 const card=page.locator('.shop-results-grid .public-catalog-card').filter({hasText:lesson.title});
 await expect(card.locator('.public-catalog-price')).toHaveText('У бібліотеці');
 await expect(card).not.toContainText('$15');
 expect(calls.filter(path=>path.startsWith('/api/learning/'))).toEqual([]);
 await expect(card.locator('h3 a')).toHaveAttribute('href','#/lesson/26');await card.locator('.public-catalog-action').click();await expect(page).toHaveURL(/#\/study\/26$/);
 await expect(page.locator('#studyVideoHost .study-play-button')).toBeVisible();
 await expect(page.locator('#studyVideoHost iframe')).toHaveCount(0);
 expect(calls.filter(path=>path.endsWith('/playback'))).toEqual([]);
});

test('Locked lesson opens over the catalog; close and sign-in preserve context',async({page},info)=>{
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 const calls=await fixture(page);await page.setViewportSize({width:320,height:610});
 await page.goto('/#/shop?q=Parterre');
 await page.locator('.shop-results-grid .public-catalog-card h3 a').click();
 const trigger=page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:26"]');await trigger.click();
 const dialog=page.getByRole('dialog',{name:lesson.title});
 await expect(dialog.locator('.student-purchase-price')).toContainText('$15');
 await expect(dialog.locator('[data-purchase-now]')).toHaveText('Купити зараз');
 await expect(dialog.locator('[data-purchase-bag]')).toBeInViewport({ratio:1});
 await expect(dialog.locator('iframe,video')).toHaveCount(0);
 await expect(page).toHaveURL(/#\/lesson\/26$/);
 for(const width of [320,390,1440]){
  await page.setViewportSize({width,height:610});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  if(width===390)await page.screenshot({path:info.outputPath('lesson-access-390.png')});
 }
 await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
 await trigger.click();
 await dialog.locator('[data-purchase-now]').click();
 const authChoice=page.locator('.student-purchase-sheet.purchase-auth-choice');
 await expect(authChoice.getByRole('heading')).toHaveText('Вітаємо в LEGWORK');
 await authChoice.locator('[data-purchase-login]').click();
 await expect(page).toHaveURL(/#\/login$/);
 await expect(page.locator('#authForm')).toBeVisible();
 expect(await page.evaluate(()=>sessionStorage.getItem('legwork_login_return'))).toBe('#/checkout?buy=lesson:26');
 expect(calls.filter(path=>path.startsWith('/api/learning/'))).toEqual([]);
});

test('A public lesson link shows its detail and explicit bag action adds exactly one item',async({page})=>{
 await fixture(page);await page.goto('/#/lesson/26');
 const detail=page.locator('.lesson-detail-purchase');
 await expect(detail.locator('h1')).toHaveText(lesson.title);
 await expect(page).toHaveURL(/#\/lesson\/26$/);
 await expect(page.locator('iframe')).toHaveCount(0);
 await detail.locator('[data-catalog-purchase="lesson:26"]').click();
 const dialog=page.getByRole('dialog',{name:lesson.title});
 await expect(dialog).toBeVisible();
 const bag=dialog.locator('[data-purchase-bag]');
 await bag.click();
 await expect(bag).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_cart')))).toEqual([26]);
 await bag.click();
 await expect(dialog).toHaveCount(0);
 await expect(page.locator('#cartDrawer .cart-item')).toHaveCount(1);
 await expect(page.locator('#cartDrawer .cart-item')).toContainText(lesson.title);
});
