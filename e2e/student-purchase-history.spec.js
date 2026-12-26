import {test,expect} from '@playwright/test';

const longTitle='Detailed legwork technique with an unusually long lesson title';
const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:36000};
const base={course_id:1,price:1500,free:0,playback_ready:true,category:'Legwork',kind:'Element',duration:12};
const lessons=[{...base,id:2,title:longTitle},{...base,id:3,title:'Pending lesson'},{...base,id:4,title:'Unavailable access'},{...base,id:5,title:'Refunded lesson'}];
const orders=[{id:81,kind:'lesson',item_id:2,amount:1500,status:'approved',created_at:'2026-12-14'},{id:82,kind:'lesson',item_id:3,amount:1500,status:'pending',created_at:'2026-12-15'},{id:83,kind:'lesson',item_id:4,amount:1500,status:'approved',created_at:'2026-12-15'},{id:84,kind:'lesson',item_id:5,amount:1500,status:'refunded',created_at:'2026-12-16'}];
async function fixture(page,lang='en',ledger=true){
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 const data={'/api/me':{user:{id:44,role:'student',name:'Fixture student'}},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/dashboard':{enrollments:[],lessonAccess:[2],progress:[],mentorships:[],orders},'/api/payments/config':{enabled:false},'/api/payments/mine':{payments:Array.from({length:8},(_,i)=>({id:90+i,order_ids:[81],status:i?'declined':'approved',usd_cents:1500,provider:'stripe',currency:'USD',order_epoch:Math.floor(Date.now()/1000)-60-i}))},'/api/account/activity':{ok:true}};
 await page.route('**/api/**',r=>{
  const p=new URL(r.request().url()).pathname;
  if(p==='/api/payments/mine'&&!ledger)return r.fulfill({status:503,json:{error:'Fixture ledger unavailable'}});
  return Object.hasOwn(data,p)?r.fulfill({json:data[p]}):r.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
}
test('Paid access is directly reachable and purchase details keep close visible',async({page},info)=>{
 await fixture(page);await page.setViewportSize({width:320,height:640});await page.goto('/#/account?tab=orders');
 const root=page.locator('#studentPurchases'),paid=root.locator('.purchase-row').filter({hasText:longTitle}),pending=root.locator('.purchase-row').filter({hasText:'Pending lesson'});
 await expect(paid).toBeVisible();await page.screenshot({path:info.outputPath('purchase-list-320.png'),animations:'disabled',fullPage:true});
 await expect(paid.getByRole('link',{name:'Open lesson'})).toHaveAttribute('href','#/study/2');
 await expect(pending.getByText('Online payment is currently unavailable.',{exact:true})).toBeVisible();
 await expect(pending.locator('.purchase-order-top small')).toHaveCount(0);
 await expect(root.locator('.purchase-row').filter({hasText:'Unavailable access'}).getByRole('link',{name:'Open lesson'})).toHaveCount(0);
 await expect(root.locator('.purchase-row').filter({hasText:'Refunded lesson'}).getByRole('link',{name:'Open lesson'})).toHaveCount(0);
 await paid.locator('.purchase-open').click();const dialog=root.locator('#purchaseDetailSheet'),close=dialog.getByRole('button',{name:'Close',exact:true});
 await expect(dialog).toBeVisible();
 await dialog.getByText('Payment details',{exact:true}).click();
 await dialog.locator('.purchase-attempts .item-row').last().scrollIntoViewIfNeeded();
 await expect(close).toBeInViewport({ratio:.99});await page.screenshot({path:info.outputPath('purchase-detail-320.png'),animations:'disabled'});
 await close.click();await expect(dialog).toBeHidden();await expect(paid.locator('.purchase-open')).toBeFocused();
});
test('All purchase statuses stay reachable and selectable with legacy locale fallback at 320px',async({page})=>{
 await fixture(page,'uk');await page.setViewportSize({width:320,height:640});await page.goto('/#/account?tab=orders');
 const root=page.locator('#studentPurchases'),tabs=root.locator('.purchase-tabs');
 await expect(tabs).toBeVisible();
 for(const width of [320,360,390,430,768,1440]){
  await page.setViewportSize({width,height:640});
  await expect(tabs.getByRole('button')).toHaveCount(4);
  for(const tab of await tabs.getByRole('button').all()){
   await tab.scrollIntoViewIfNeeded();await expect(tab).toBeInViewport({ratio:.99});
   await tab.focus();await expect(tab).toBeFocused();
   expect(await tab.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 await root.locator('[data-purchase-tab="paid"]').click();await expect(root.locator('.purchase-row:visible')).toHaveCount(2);
 await root.locator('.purchase-row').filter({hasText:longTitle}).locator('.purchase-open').click();const sheet=root.locator('#purchaseDetailSheet');await sheet.getByText('Payment details',{exact:true}).click();await expect(sheet.getByRole('link',{name:'View status'}).first()).toBeVisible();await sheet.getByRole('button',{name:'Close'}).click();
 await root.locator('[data-purchase-tab="cancelled"]').click();await expect(root.locator('.purchase-row:visible')).toHaveCount(1);
 await root.locator('[data-purchase-tab="pending"]').click();await expect(root.locator('.purchase-row:visible')).toHaveCount(1);
});
test('A missing payment ledger never displays a pay or cancel action',async({page})=>{
 await fixture(page,'en',false);await page.goto('/#/account?tab=orders');const root=page.locator('#studentPurchases'),pending=root.locator('.purchase-row').filter({hasText:'Pending lesson'});
 await expect(pending.getByText('Status unavailable')).toBeVisible();
 await pending.locator('.purchase-open').click();const sheet=root.locator('#purchaseDetailSheet');
 await expect(sheet.getByText('Refresh before paying.')).toBeVisible();
 await expect(sheet.locator('[data-pay-single],[data-resume-payment],[data-cancel-order]')).toHaveCount(0);
});
