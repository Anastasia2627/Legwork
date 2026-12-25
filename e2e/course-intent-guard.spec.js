import {test,expect} from '@playwright/test';
const course={id:17,slug:'fixture-program',title:'Fixture program',description:'Fixture description',price:16000,guru_price:48000,guru_feedback_days:0};
async function routes(page,{signedIn=false,holdQuote=null}={}){
 let user=signedIn?{id:88,role:'student',name:'Fixture'}:null,orders=0;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/auth/login'){user={id:88,role:'student',name:'Fixture'};return route.fulfill({json:{user}})}
  if(path==='/api/discounts/quote'){if(holdQuote)await holdQuote;try{return await route.fulfill({json:{code:'FIXTURE',discount:100,total:47900}})}catch{return}}
  if(path==='/api/orders'&&request.method()==='POST'){orders++;return route.fulfill({json:{message:'Fixture request recorded'}})}
  const data={'/api/me':{user},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/email/config':{registration_open:true,enabled:true,verification_required:false},'/api/payments/config':{enabled:false},'/api/payments/mine':{payments:[]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 return {orders:()=>orders};
}
test('Selected Guru program survives sign-in reload and still needs an explicit purchase click',async({page})=>{
 const fixture=await routes(page);
 await page.goto('/#/course/fixture-program#prices');
 const guru=page.locator('#prices [data-order=course][data-plan=guru]');
 await guru.click();await expect(page).toHaveURL(/#\/login$/);
 await expect(page.locator('.auth-continuation')).toContainText('Fixture program · Guru');
 await page.reload();await expect(page.locator('.auth-continuation')).toContainText('Fixture program · Guru');
 await page.locator('#authForm [name=email]').fill('fixture@example.test');await page.locator('#authForm [name=password]').fill('FixturePassword123!');
 await page.locator('#authForm [type=submit]').click();await expect(page).toHaveURL(/#\/course\/fixture-program#prices$/);
 await expect(page.locator('.price-card.is-resumed-plan [data-plan=guru]')).toBeVisible();expect(fixture.orders()).toBe(0);
 await guru.click();await expect(page).toHaveURL(/#\/account\?tab=orders$/);expect(fixture.orders()).toBe(1);
});
test('A delayed quote cannot cause an order after leaving the selected course',async({page})=>{
 let release;const gate=new Promise(resolve=>{release=resolve});const fixture=await routes(page,{signedIn:true,holdQuote:gate});
 await page.goto('/#/course/fixture-program#prices');
 await page.locator('#coursePromoCode').fill('FIXTURE');
 const quote=page.waitForRequest(req=>req.url().endsWith('/api/discounts/quote'));
 await page.locator('#prices [data-order=course][data-plan=guru]').click();await quote;
 await page.evaluate(()=>location.hash='#/account?tab=explore');await expect(page.locator('#studentExplore')).toBeVisible();
 try{const response=page.waitForResponse(resp=>resp.url().endsWith('/api/discounts/quote'));release();await response}catch{}
 await expect(page).toHaveURL(/#\/account\?tab=explore$/);expect(fixture.orders()).toBe(0);
});

test('Expired or invalid stored plan is not restored or submitted',async({page})=>{
 const fixture=await routes(page);
 await page.addInitScript(()=>{sessionStorage.setItem('legwork_login_return','#/course/fixture-program#prices');sessionStorage.setItem('legwork_login_plan',JSON.stringify({hash:'#/course/fixture-program#prices',id:17,plan:'guru',expires:Date.now()-1}))});
 await page.goto('/#/login');await expect(page.locator('.auth-continuation')).toHaveCount(0);
 await page.locator('#authForm [name=email]').fill('fixture@example.test');await page.locator('#authForm [name=password]').fill('FixturePassword123!');
 await page.locator('#authForm [type=submit]').click();await expect(page).toHaveURL(/#\/course\/fixture-program#prices$/);
 await expect(page.locator('.price-card.is-resumed-plan')).toHaveCount(0);expect(fixture.orders()).toBe(0);
});

test('An updated displayed course price needs a second explicit click, not an order at stale terms',async({page})=>{
 const fixture=await routes(page,{signedIn:true});let price=48000;
 await page.route('**/api/courses',route=>route.fulfill({json:{courses:[{...course,guru_price:price}]}}));
 await page.goto('/#/course/fixture-program#prices');const guru=page.locator('#prices [data-plan=guru]');
 await expect(page.locator('.price-card.featured .price')).toContainText('$480');
 price=49000;await guru.click();
 await expect(page.locator('.price-card.featured .price')).toContainText('$490');expect(fixture.orders()).toBe(0);
 await guru.click();await expect(page).toHaveURL(/#\/account\?tab=orders$/);expect(fixture.orders()).toBe(1);
});
test('Unable to revalidate a published course is a read-only retry, with no purchase request',async({page})=>{
 const fixture=await routes(page,{signedIn:true});let ready=true;
 await page.route('**/api/courses',route=>ready?route.fulfill({json:{courses:[course]}}):route.fulfill({status:503,json:{error:'Fixture unavailable'}}));
 await page.goto('/#/course/fixture-program#prices');
 ready=false;await page.locator('#prices [data-plan=guru]').click();
 await expect(page.locator('#app')).toContainText('Current program offers unavailable');expect(fixture.orders()).toBe(0);
 ready=true;await page.locator('[data-route-retry]').click();await expect(page.locator('#prices [data-plan=guru]')).toBeVisible();expect(fixture.orders()).toBe(0);
});
test('A program removed while signing in cannot restore a stale offer or send an order',async({page})=>{
 const fixture=await routes(page);let published=true;
 await page.route('**/api/courses',route=>route.fulfill({json:{courses:published?[course]:[]}}));
 await page.goto('/#/course/fixture-program#prices');await page.locator('#prices [data-plan=guru]').click();await expect(page.locator('.auth-continuation')).toContainText('Fixture program · Guru');
 published=false;await page.locator('#authForm [name=email]').fill('fixture@example.test');await page.locator('#authForm [name=password]').fill('FixturePassword123!');await page.locator('#authForm [type=submit]').click();
 await expect(page.locator('#app')).toContainText('Course not available');await expect(page.locator('[data-order=course]')).toHaveCount(0);expect(fixture.orders()).toBe(0);
});

test('Changing a promo during a held quote cannot submit the old course intent',async({page})=>{
 const fixture=await routes(page,{signedIn:true});let release;const held=new Promise(resolve=>{release=resolve});let quotes=0;
 await page.route('**/api/discounts/quote',async route=>{const {code}=route.request().postDataJSON();quotes++;if(quotes===1)await held;return route.fulfill({json:{code,discount:100,total:47900}})});
 await page.goto('/#/course/fixture-program#prices');const field=page.locator('#coursePromoCode'),guru=page.locator('#prices [data-plan=guru]');
 await field.fill('OLD');await guru.click();await expect.poll(()=>quotes).toBe(1);
 await field.fill('NEW');release();await expect(guru).toBeEnabled();expect(fixture.orders()).toBe(0);await expect(field).toHaveValue('NEW');
 page.once('dialog',dialog=>dialog.accept());const request=page.waitForRequest(req=>req.url().endsWith('/api/orders')&&req.method()==='POST');await guru.click();
 expect((await request).postDataJSON()).toMatchObject({promo_code:'NEW',expected_total:47900});
 await expect.poll(()=>fixture.orders()).toBe(1);
});

test('A concurrent course price update and promo edit always renders the new displayed offer first',async({page})=>{
 const fixture=await routes(page,{signedIn:true});let reads=0,price=48000,release;const held=new Promise(resolve=>{release=resolve});
 await page.route('**/api/courses',async route=>{reads++;if(reads===2)await held;return route.fulfill({json:{courses:[{...course,guru_price:price}]}})});
 await page.route('**/api/discounts/quote',route=>route.fulfill({json:{code:route.request().postDataJSON().code,discount:100,total:price-100}}));
 await page.goto('/#/course/fixture-program#prices');const guru=page.locator('#prices [data-plan=guru]'),field=page.locator('#coursePromoCode');
 await field.fill('OLD');page.once('dialog',d=>d.accept());await guru.click();
 try{await expect.poll(()=>reads).toBe(2);await field.fill('NEW');price=49000}finally{release()}
 await expect(page.locator('.price-card.featured .price')).toContainText('$490');await expect(field).toHaveValue('NEW');expect(fixture.orders()).toBe(0);
 page.once('dialog',d=>d.accept());await guru.click();await expect.poll(()=>fixture.orders()).toBe(1);
});
