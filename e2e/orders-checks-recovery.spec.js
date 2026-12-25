import {test,expect} from '@playwright/test';
for(const mode of ['config unavailable','config malformed','ledger unavailable','ledger malformed','ledger incomplete association','ledger invalid provider','ledger invalid epoch'])test('Orders keeps pending purchase read-only until checks are known: '+mode,async({page})=>{
 let ready=false,writes=0;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/api/payments/config'&&!ready&&mode.startsWith('config'))return mode.endsWith('unavailable')?route.fulfill({status:503,json:{error:'Fixture unavailable'}}):route.fulfill({json:{enabled:true,currency:'bogus'}});
  if(path==='/api/payments/mine'&&!ready&&mode.startsWith('ledger')){
   if(mode.endsWith('unavailable'))return route.fulfill({status:503,json:{error:'Fixture unavailable'}});
   const row={id:7,status:'pending',usd_cents:1500,provider:'stripe',currency:'USD',order_epoch:0,order_ids:[77]};
   if(mode.endsWith('malformed'))row.status='invalid';
   else if(mode.endsWith('association'))row.order_ids=[];
   else if(mode.endsWith('provider'))row.provider='unknown';
   else if(mode.endsWith('epoch'))delete row.order_epoch;
   return route.fulfill({json:{payments:[row]}});
  }
  if(req.method()!=='GET'&&(/^\/api\/(?:orders|payments)(?:\/|$)/.test(path))){writes++;return route.fulfill({status:409,json:{error:'Unexpected fixture write'}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[{id:25,title:'Fixture lesson',price:1500,free:false,playback_ready:true}]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/payments/config':{enabled:true,provider:'Stripe',currency:'USD',rate_uah_per_usd:null},'/api/payments/mine':{payments:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[{id:77,kind:'lesson',item_id:25,status:'pending',amount:1500}]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/account?tab=orders');
 await expect(page.locator('.purchase-row.is-pending')).toContainText('Fixture lesson');
 await expect(page.locator('.purchase-row.is-pending')).toContainText('$15');
 const retry=page.getByRole('button',{name:'Retry checks',exact:true});
 await expect(retry).toBeVisible();
 await expect(page.locator('[data-pay-single],[data-resume-payment],#beginPayment,[data-cancel-order]')).toHaveCount(0);
 await page.locator('[data-purchase-open="77"]').click();
 await expect(page.locator('[data-cancel-order],[data-pay-single],[data-resume-payment]')).toHaveCount(0);
 expect(writes).toBe(0);
 await page.keyboard.press('Escape');
 await page.evaluate(()=>{
  for(const key of ['pay-single','cancel-order']){
   const b=document.createElement('button');b.setAttribute('data-'+key,'77');
   document.querySelector('#app').append(b);b.click();b.remove();
  }
 });
 expect(writes).toBe(0);
 // A fresh read of the same account enables the existing payment UI, without writing.
 ready=true;await retry.click();
 await expect(page.locator('[data-pay-single="77"]').first()).toBeVisible();
 expect(writes).toBe(0);
});
