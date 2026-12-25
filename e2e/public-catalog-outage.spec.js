import {test,expect} from '@playwright/test';
const course={id:1,title:'Legwork Lab',slug:'legwork-lab',price:16000,guru_price:48000};
const free={id:24,course_id:1,title:'Fixture free class',free:true,price:0,playback_ready:true,duration:12,level:'Beginner'};
const paid={...free,id:25,title:'Fixture paid class',free:false,price:1500};
async function mock(page,{lessonsAvailable=()=>true,bundlesAvailable=()=>true}={}){
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/lessons'&&!lessonsAvailable()||path==='/api/bundles'&&!bundlesAvailable())return route.fulfill({status:503,json:{error:'Fixture unavailable'}});
  const data={'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[free,paid]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/email/config':{registration_open:true,enabled:true}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
}
test('An unrelated bundle outage does not interrupt a free class registration journey',async({page})=>{
 await mock(page,{bundlesAvailable:()=>false});
 await page.goto('/#/');
 await page.evaluate(()=>location.hash='#/lesson/24');
 await expect(page.getByRole('heading',{name:'Fixture free class'})).toBeVisible();
 await page.getByRole('button',{name:'Get free access'}).first().click();
 await expect(page).toHaveURL(/#\/register$/);
 await expect(page.locator('#authForm [name=name]')).toBeVisible();
});
test('Saved bag remains intact while catalog is unavailable and returns after retry',async({page})=>{
 let available=false;await mock(page,{lessonsAvailable:()=>available});
 await page.addInitScript(()=>localStorage.setItem('legwork_cart','[25]'));
 await page.goto('/#/');
 await page.locator('#cartBtn').click();
 const body=page.locator('#cartBody');
 await expect(body.locator('#cartRetryCatalog')).toBeVisible();
 await expect(body.locator('#cartRemoveUnavailable')).toHaveCount(0);
 await expect(body.locator('#requestCart')).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('legwork_cart'))).toBe('[25]');
 available=true;await body.locator('#cartRetryCatalog').click();
 await expect(body).toContainText('Fixture paid class');
 expect(await page.evaluate(()=>localStorage.getItem('legwork_cart'))).toBe('[25]');
});

test('A stalled bundle read does not block free lesson detail or the saved bag panel',async({page})=>{
 let release;const gate=new Promise(resolve=>{release=resolve});
 await mock(page);
 await page.addInitScript(()=>localStorage.setItem('legwork_cart','[25]'));
 await page.route('**/api/bundles',async route=>{await gate;return route.fulfill({status:503,json:{error:'Fixture delayed failure'}})});
 try{
  await page.goto('/#/lesson/24');
  await expect(page.getByRole('heading',{name:'Fixture free class'})).toBeVisible({timeout:3000});
  await page.locator('#cartBtn').click();
  await expect(page.locator('#cartRetryCatalog')).toBeVisible({timeout:2000});
  await expect(page.locator('#cartRemoveUnavailable')).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem('legwork_cart'))).toBe('[25]');
 }finally{release()}
 await expect(page.locator('#cartRetryCatalog')).toBeEnabled();
});

test('Direct link to an empty bundle cannot offer an unavailable purchase',async({page})=>{
 await mock(page);
 await page.route('**/api/bundles',route=>route.fulfill({json:{bundles:[{id:90,title:'Empty fixture bundle',price:2500,lesson_ids:[]}]}}));
 await page.goto('/#/bundle/90');
 const detail=page.locator('.bundle-detail .lesson-detail-purchase');
 await expect(detail.getByRole('heading',{name:'Empty fixture bundle'})).toBeVisible();
 await expect(detail.locator('.notice')).toContainText('unavailable');
 await expect(detail.locator('[data-catalog-purchase]')).toHaveCount(0);
 await expect(detail.locator('.bundle-detail-price')).toHaveCount(0);
});

test('Home without a saved bag renders its free entry before the shop needs bundle data',async({page})=>{
 let bundleCalls=0,release;const gate=new Promise(resolve=>{release=resolve});
 await mock(page);
 await page.route('**/api/bundles',async route=>{bundleCalls++;await gate;return route.fulfill({json:{bundles:[]}})});
 try{
  await page.goto('/#/');
  await expect(page.locator('.funnel-hero h1')).toBeVisible();await expect(page.locator('.funnel-hero [data-funnel-entry=free]')).toHaveAttribute('href','#/lesson/24');expect(bundleCalls).toBe(0);
  await page.evaluate(()=>location.hash='#/shop');await expect.poll(()=>bundleCalls).toBe(1);await expect(page.locator('[data-skeleton=catalog]')).toBeVisible();
 }finally{release()}
 await expect(page.locator('.shop-results-grid .public-catalog-card')).toHaveCount(2);
});
