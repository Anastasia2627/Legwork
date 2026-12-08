import {test,expect} from '@playwright/test';
const routes=[['','home'],['shop','catalog'],['courses','courses'],['course','course'],['lesson/2','product'],['bundle/2','product'],['mentorship','mentorship'],['login','auth'],['register','auth'],['forgot-password','auth'],['policy/privacy','policy'],['study/2','study'],['checkout','checkout'],['payment/2','status'],['verify-certificate/ABC','status'],['account?tab=lessons','lessons'],['admin/overview','admin']];
test('Every route has a loading shape without the retired editor strip',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let release;const gate=new Promise(r=>{release=r});
 await page.route('**/api/**',async route=>{await gate;return route.fulfill({json:{user:null,courses:[],lessons:[],bundles:[],assets:{}}})});
 try{
  await page.goto('/#/',{waitUntil:'domcontentloaded'});
  for(const [path,kind] of routes){
   await page.evaluate(p=>{location.hash='/'+p},path);
   const skeleton=page.locator('[data-skeleton="'+kind+'"]');
   await expect(skeleton).toBeVisible();
   await expect(page.locator('.page-edit-bar')).toHaveCount(0);
   const dimensions=await skeleton.evaluate(el=>({width:el.scrollWidth,client:el.clientWidth}));
   expect(dimensions.width).toBeLessThanOrEqual(dimensions.client+1);
  }
  await page.evaluate(()=>{location.hash='/shop'});
 }finally{release()}
 await expect(page.locator('[data-skeleton]')).toHaveCount(0);
 await expect(page.locator('.shop-heading h1')).toBeVisible();
});
test('Reduced motion uses static placeholders',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 let release;const gate=new Promise(r=>{release=r});
 await page.route('**/api/**',async r=>{await gate;return r.fulfill({json:{user:null,courses:[],lessons:[],bundles:[],assets:{}}})});
 try{await page.goto('/#/shop',{waitUntil:'domcontentloaded'});await expect(page.locator('[data-skeleton=catalog]')).toBeVisible();expect(await page.locator('[data-skeleton=catalog] i').first().evaluate(el=>getComputedStyle(el).animationName)).toBe('none')}finally{release()}
 await expect(page.locator('[data-skeleton]')).toHaveCount(0);
});
