import {test,expect} from '@playwright/test';
for(const reloadEarly of [false,true])test('A pending purchase request retains the bag and requires review: reload early '+reloadEarly,async({page})=>{
 let writes=0,release;const gate=new Promise(resolve=>{release=resolve});
 await page.addInitScript(()=>{localStorage.setItem('legwork_lang','en');if(!localStorage.getItem('legwork_cart'))localStorage.setItem('legwork_cart','[25]')});
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/orders/batch'){writes++;await gate;try{await route.fulfill({json:{orders:[{id:1}],message:'Fixture result'}})}catch{}return}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture',email:'fixture@example.test'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[{id:25,title:'Fixture class',price:1500,free:false,playback_ready:true}]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{terms:{en:'Fixture terms'}}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/payments/config':{enabled:false,currency:'USD'},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/email-status':{verified:true,verification_required:false},'/api/payments/mine':{payments:[]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/checkout');const submit=page.locator('#continueCheckout');
 await expect(submit).toBeEnabled();await page.clock.install();
 try{
  await submit.click();await expect.poll(()=>writes).toBe(1);
  await submit.dispatchEvent('click');expect(writes).toBe(1);
  if(reloadEarly)await page.reload();else await page.clock.fastForward(31000);
  await expect(page.locator('#acknowledgeOrderReview')).toBeVisible();await expect(submit).toBeDisabled();
  expect(await page.evaluate(()=>localStorage.getItem('legwork_cart'))).toBe('[25]');
  await page.reload();await expect(page.locator('#acknowledgeOrderReview')).toBeVisible();await expect(submit).toBeDisabled();
  await submit.dispatchEvent('click');expect(writes).toBe(1);
  page.once('dialog',dialog=>dialog.accept());await page.locator('#acknowledgeOrderReview').click();
  await expect(submit).toBeEnabled();expect(writes).toBe(1);
 }finally{release()}
});
for(const reloadEarly of [false,true])test('A pending hosted-payment request requires account review; early reload '+reloadEarly,async({page})=>{
 let calls=0,release;const gate=new Promise(resolve=>{release=resolve});
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/payments/checkout'){calls++;await gate;try{await route.fulfill({status:503,json:{error:'Isolated fixture'}})}catch{}return}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[{id:25,title:'Fixture class',price:1500,free:false,playback_ready:true}]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/payments/config':{enabled:true,provider:'Stripe',currency:'USD',rate_uah_per_usd:null},'/api/payments/mine':{payments:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[{id:77,kind:'lesson',item_id:25,status:'pending',amount:1500}]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/account?tab=orders');const pay=page.locator('[data-pay-single="77"]').first();await expect(pay).toBeVisible();
 await page.clock.install();
 try{
  await pay.click();await expect.poll(()=>calls).toBe(1);
  if(reloadEarly)await page.reload();else await page.clock.fastForward(31000);
  await expect(page.locator('[data-acknowledge-payment-review]')).toBeVisible();
  await expect(page.locator('[data-pay-single="77"]')).toHaveCount(0);
  await page.reload();await expect(page.locator('[data-acknowledge-payment-review]')).toBeVisible();
  expect(calls).toBe(1);
 }finally{release()}
});

test('Editing a held checkout promo quote requires explicit review with the new code',async({page})=>{
 let quotes=0,orders=0,release;const held=new Promise(resolve=>{release=resolve});
 await page.addInitScript(()=>{localStorage.setItem('legwork_lang','en');localStorage.setItem('legwork_cart','[25]')});
 await page.route('**/api/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/api/discounts/quote'){const {code}=req.postDataJSON();quotes++;if(quotes===1)await held;return route.fulfill({json:{code,discount:100,total:1400}})}
  if(path==='/api/orders/batch'){orders++;expect(req.postDataJSON()).toMatchObject({promo_code:'NEW',expected_total:1400,lesson_ids:[25]});return route.fulfill({json:{orders:[{id:1}],message:'Fixture accepted'}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[{id:25,title:'Fixture lesson',price:1500,free:false,playback_ready:true}]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{terms:{en:'Fixture terms'}}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/payments/config':{enabled:false,currency:'USD'},'/api/payments/mine':{payments:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/email-status':{verified:true,verification_required:false}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/checkout');const submit=page.locator('#continueCheckout'),promo=page.locator('#checkoutPromoCode');
 await page.locator('.checkout-promo-details summary').click();await promo.fill('OLD');await submit.click();await expect.poll(()=>quotes).toBe(1);
 await promo.fill('NEW');release();await expect(submit).toBeEnabled();expect(orders).toBe(0);await expect(promo).toHaveValue('NEW');
 page.once('dialog',dialog=>dialog.accept());await submit.click();await expect.poll(()=>orders).toBe(1);
});

test('A concurrent catalog amount update and promo edit refreshes checkout before a new explicit request',async({page})=>{
 let price=1500,reads=0,orders=0,release;const held=new Promise(resolve=>{release=resolve});
 await page.addInitScript(()=>{localStorage.setItem('legwork_lang','en');localStorage.setItem('legwork_cart','[25]')});
 await page.route('**/api/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/api/lessons'){reads++;if(reads===2)await held;return route.fulfill({json:{lessons:[{id:25,title:'Fixture lesson',price,free:false,playback_ready:true}]}})}
  if(path==='/api/discounts/quote'){return route.fulfill({json:{code:req.postDataJSON().code,discount:100,total:price-100}})}
  if(path==='/api/orders/batch'){orders++;expect(req.postDataJSON()).toMatchObject({lesson_ids:[25],expected_prices:[{kind:'lesson',id:25,amount:1600}],promo_code:'NEW',expected_total:1500});return route.fulfill({json:{orders:[{id:1}],message:'Fixture accepted'}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{terms:{en:'Fixture terms'}}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/payments/config':{enabled:false,currency:'USD'},'/api/payments/mine':{payments:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/email-status':{verified:true,verification_required:false}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/checkout');const field=page.locator('#checkoutPromoCode'),submit=page.locator('#continueCheckout');await page.locator('.checkout-promo-details summary').click();await field.fill('OLD');await submit.click();
 try{await expect.poll(()=>reads).toBe(2);await field.fill('NEW');price=1600}finally{release()}
 await expect(page.locator('.checkout-product')).toContainText('$16');await expect(field).toHaveValue('NEW');expect(orders).toBe(0);
 page.once('dialog',d=>d.accept());await submit.click();await expect.poll(()=>orders).toBe(1);
});
