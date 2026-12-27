import {test,expect} from '@playwright/test';

const course={id:17,slug:'fixture-program',title:'Fixture program',description:'Fixture description',price:16000,guru_price:48000,guru_feedback_days:0};
async function setup(page,{kind='order',mode='denied',resume=false,automatic=false}={}){
 const writes=[];
 await page.addInitScript(({kind,mode})=>{
  localStorage.setItem('legwork_lang','en');localStorage.setItem('legwork_cart','[25]');
  const key='legwork_recovery_'+kind+'_88',set=Storage.prototype.setItem,get=Storage.prototype.getItem;
  let written=false;
  if(mode==='reduce')set.call(sessionStorage,key,JSON.stringify({until:Date.now()+600000,refs:['lesson:2001']}));
  if(mode==='malformed')set.call(sessionStorage,key,'{"refs":42}');
  Storage.prototype.setItem=function(k,v){
   if(this===sessionStorage&&k===key){
    if(mode==='reduce'&&written)throw new DOMException('Later write blocked','QuotaExceededError');
    written=true;
    if(mode==='denied')throw new DOMException('Storage unavailable','QuotaExceededError');
    if(mode==='noop')return;
   }
   return set.call(this,k,v)
  };
  Storage.prototype.getItem=function(k){
   if(this===sessionStorage&&k===key&&mode==='unreadable')throw new DOMException('Storage unavailable','SecurityError');
   return get.call(this,k)
  };
 },{kind,mode});
 await page.route('**/api/**',async r=>{
  const path=new URL(r.request().url()).pathname,method=r.request().method();
  if(method==='POST'&&/^\/api\/(orders|payments)(?:\/|$)/.test(path)){writes.push(path);
   if(path==='/api/orders/batch')return r.fulfill({json:{orders:[{id:79}],message:'Synthetic order recorded'}});
   return r.fulfill({status:503,json:{error:'Mock only. No external write.'}});
  }
  const lesson={id:25,title:'Fixture lesson',course_id:17,price:1500,free:false,playback_ready:true};
  const orders=automatic?[]:[77,78].map((id,i)=>({id,kind:'lesson',item_id:25+i,status:'pending',amount:1500,created_at:'2026-12-26'}));
  const payments=resume?[{id:91,status:'pending',provider:'stripe',currency:'USD',usd_cents:1500,order_epoch:Math.floor(Date.now()/1000)-10,order_ids:[77]}]:[];
  const data={'/api/me':{user:{id:88,name:'Fixture',role:'student'}},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{terms:{en:'Fixture terms'}}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/payments/config':{enabled:mode!=='reduce',provider:'Stripe',currency:'USD',rate_uah_per_usd:null},'/api/account/email-status':{verified:true,verification_required:false},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders},'/api/payments/mine':{payments}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Unexpected fixture route'}});
 });
 return writes;
}

for(const [source,kind,mode] of [['course','order','denied'],['bag','order','noop'],['single','payment','unreadable'],['multiple','payment','malformed'],['resume','payment','noop'],['automatic','payment','denied']]){
 test('unable to persist recovery marker: '+source+' '+mode,async({page})=>{
  const writes=await setup(page,{kind,mode,resume:source==='resume',automatic:source==='automatic'});
  if(source==='course'){await page.goto('/#/course/fixture-program#prices');await page.locator('#prices [data-order=course][data-plan=self]').click()}
  else if(['bag','automatic'].includes(source)){
   await page.goto('/#/checkout');
   const submit=page.locator('#continueCheckout');
   await expect(submit).toBeDisabled();
   await page.locator('#checkoutTerms').check();
   await submit.click();
  }
  else{
   await page.goto('/#/account?tab=orders');
   if(source==='single')await page.locator('[data-pay-single="77"]').first().click();
   if(source==='resume')await page.locator('[data-resume-payment="91"]').first().click();
   if(source==='multiple'){await page.locator('.purchase-batch summary').click();await page.locator('[data-pay-order]').first().check();await page.locator('#beginPayment').click()}
  }
  await expect(page.locator('#toast')).toContainText(kind==='order'?'Order not sent. Check Purchases':'Payment not started. Check Purchases',{timeout:2500});
  expect(writes).toEqual(source==='automatic'?['/api/orders/batch']:[]);
  if(mode==='malformed')expect(await page.evaluate(()=>sessionStorage.getItem('legwork_recovery_payment_88'))).toBe('{"refs":42}');
 });
}


test('resolving this order never erases an unrelated pending marker on storage failure',async({page})=>{
 const writes=await setup(page,{kind:'order',mode:'reduce',automatic:true});
 await page.goto('/#/checkout');await page.locator('#continueCheckout').click();
 await expect(page).toHaveURL(/#\/account\?tab=orders$/);
 const remaining=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('legwork_recovery_order_88')));
 expect(remaining.refs).toContain('lesson:2001');expect(writes).toEqual(['/api/orders/batch']);
});
