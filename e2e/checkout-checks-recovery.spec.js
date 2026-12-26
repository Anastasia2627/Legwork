import {test,expect} from '@playwright/test';
for(const direct of [true,false])for(const unavailable of ['/api/payments/config','/api/dashboard','/api/account/email-status','malformed config'])test('Checkout waits for known checks and preserves '+(direct?'direct':'bag')+' selection after '+unavailable,async({page},info)=>{
 const course={id:1,title:'Fixture course',slug:'fixture'};
 const lessons=[25,26].map(id=>({id,course_id:1,title:'Fixture class '+id,price:1500,free:false,playback_ready:true}));
 const bundle={id:301,title:'Fixture bundle',price:2500,lesson_ids:[25,26]};
 let recovered=false,orders=0,quotes=0;
 await page.setViewportSize({width:info.project.name.includes('mobile')?390:1440,height:900});
 await page.addInitScript(direct=>{localStorage.setItem('legwork_lang','en');if(!direct)localStorage.setItem('legwork_bundle_cart','[301]')},direct);
 await page.route('**/api/**',route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/orders/batch'){orders++;return route.fulfill({status:409,json:{error:'No orders created by this fixture'}})}
  if(path==='/api/discounts/quote'){quotes++;return route.fulfill({status:400,json:{error:'No discount applies to these items'}})}
  if(path==='/api/payments/config'&&unavailable==='malformed config'&&!recovered)return route.fulfill({json:{enabled:true,provider:'WayForPay',currency:'UAH',rate_uah_per_usd:'0.00'}});
  if(path===unavailable&&!recovered)return route.fulfill({status:503,json:{error:'Fixture unavailable'}});
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture',email:'fixture@example.test'}},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles:[bundle]},'/api/content':{pages:{},documents:{terms:{en:'Fixture purchase terms'}}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/payments/config':{enabled:false,currency:'USD'},'/api/dashboard':{enrollments:[],lessonAccess:[25],progress:[],mentorships:[],orders:[]},'/api/account/email-status':{verified:true,verification_required:false}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto(direct?'/#/checkout?buy=bundle:301':'/#/checkout');
 const submit=page.locator('#continueCheckout'),retry=page.locator('#retryCheckoutChecks'),terms=page.locator('#checkoutTerms'),promo=page.locator('#checkoutPromoCode');
 await expect(retry).toBeVisible();await expect(submit).toBeDisabled();
 await expect(page.locator('#checkoutTotal')).toHaveText('$25');
 await page.locator('.checkout-promo-details summary').click();await promo.fill('FIXTURE');
 await terms.uncheck();await terms.check();await expect(submit).toBeDisabled();await terms.uncheck();
 await submit.dispatchEvent('click');await page.locator('#applyCheckoutPromo').dispatchEvent('click');expect(orders).toBe(0);expect(quotes).toBe(0);
 recovered=true;await retry.click();
 await expect(retry).toHaveCount(0);await expect(promo).toHaveValue('FIXTURE');await expect(terms).not.toBeChecked();
 await expect(submit).toBeDisabled();await expect(page.locator('.checkout-product')).toContainText('1 / 2 classes already accessible; full bundle price applies.');
 await expect(page.locator('#checkoutTotal')).toHaveText('$25');await terms.check();await expect(submit).toBeEnabled();
 if(!direct)expect(await page.evaluate(()=>localStorage.getItem('legwork_bundle_cart'))).toBe('[301]');
 expect(orders).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('Empty direct bundle remains blocked even after known checkout checks',async({page})=>{
 let orders=0;
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/orders/batch'){orders++;return route.fulfill({status:409,json:{error:'Isolated fixture'}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[{id:90,title:'Empty bundle',price:2500,lesson_ids:[]}]},'/api/content':{pages:{},documents:{terms:{en:'Fixture purchase terms'}}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/payments/config':{enabled:false,currency:'USD'},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/email-status':{verified:true,verification_required:false}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/checkout?buy=bundle:90');
 const submit=page.locator('#continueCheckout');await expect(submit).toBeDisabled();await submit.dispatchEvent('click');expect(orders).toBe(0);
});
