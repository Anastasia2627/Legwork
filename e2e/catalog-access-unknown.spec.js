import {test,expect} from '@playwright/test';
const course={id:1,slug:'legwork-lab',title:'Fixture program',price:16000,guru_price:48000};
const lesson=(id,title,extra={})=>({id,title,course_id:1,kind:'Element',level:'Beginner',duration:12,price:1500,free:false,playback_ready:true,...extra});
const active=lesson(25,'Owned active class'),paused=lesson(26,'Owned paused class',{sale_paused:1}),free=lesson(27,'Free fixture class',{free:true,price:0}),unowned=lesson(28,'Unowned fixture class');
const bundle={id:90,title:'Owned fixture bundle',price:2500,lesson_ids:[25,26]};
async function fixture(page,initial){
 let mode=initial,reads=0,writes=0,release;const held=new Promise(resolve=>release=resolve);
 await page.addInitScript(()=>{localStorage.setItem('legwork_lang','en');localStorage.setItem('legwork_cart','[25]')});
 for(const [path,json] of Object.entries({
  '/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[active,paused,free,unowned]},'/api/bundles':{bundles:[bundle]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},
  '/api/learning/27':{lesson:{...free,video_available:true,completed:false,content:{}},course:{...course,tier:'none'},syllabus:[]},'/api/account/activity':{ok:true}
 }))await page.route('**'+path,r=>r.fulfill({json}));
 await page.route('**/api/dashboard',async r=>{
  reads++;
  if(mode==='503')return r.fulfill({status:503,json:{error:'Fixture unavailable'}});
  if(mode==='malformed')return r.fulfill({json:{enrollments:[{}],lessonAccess:['unknown']}});
  if(mode==='timeout'){await held;try{await r.fulfill({status:503,json:{error:'Delayed fixture'}})}catch{}return}
  return r.fulfill({json:{enrollments:[],lessonAccess:[25,26],progress:[],mentorships:[],orders:[]}});
 });
 for(const endpoint of ['**/api/orders','**/api/orders/batch','**/api/payments/checkout'])await page.route(endpoint,r=>{if(r.request().method()==='POST')writes++;return r.fulfill({status:409,json:{error:'Unexpected checkout write'}})});
 return {ready:()=>{mode='ready';release()},release,reads:()=>reads,writes:()=>writes};
}
for(const initial of ['503','malformed','timeout'])test('Unknown signed-in catalog ownership is not presented as unowned: '+initial,async({page})=>{
 const f=await fixture(page,initial);
 if(initial==='timeout')await page.clock.install();
 try{
  await page.goto('/#/shop');
  if(initial==='timeout'){await expect.poll(f.reads).toBe(1);await page.clock.fastForward(2600)}
  const notice=page.locator('.catalog-access-warning'),card=title=>page.locator('.shop-results-grid .public-catalog-card').filter({has:page.getByRole('heading',{name:title,exact:true})});
  await expect(notice).toContainText('We could not verify your class access');
  await expect(notice.getByRole('link',{name:'My library'})).toHaveAttribute('href','#/account?tab=lessons');
  for(const title of [active.title,unowned.title,bundle.title]){
   await expect(card(title).locator('.public-catalog-price')).toHaveText('Access not verified');
   await expect(card(title).locator('[data-cart],[data-cart-bundle],[data-catalog-purchase]')).toHaveCount(0);
  }
  await expect(card(active.title).locator('h3 a')).toHaveAttribute('href','#/lesson/25');
  await expect(card(free.title).getByRole('link',{name:'Open class: '+free.title,exact:true})).toBeVisible();
  await page.evaluate(()=>{for(const [key,id] of [['data-cart','28'],['data-cart-bundle','90']]){const stale=document.createElement('button');stale.setAttribute(key,id);document.querySelector('#app').append(stale);stale.click();stale.remove()}});
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_cart')))).toEqual([25]);
  await page.locator('#cartBtn').click();
  await expect(page.locator('#cartBody')).toContainText(active.title);
  await expect(page.locator('#cartRetryAccess')).toBeVisible();
  await expect(page.locator('#requestCart')).toBeDisabled();
  await expect(page.locator('#cartRemoveOwned,#cartRemoveUnavailable')).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_cart')))).toEqual([25]);
  f.ready();await page.locator('#cartRetryAccess').click();
  await expect(page.locator('#cartRemoveOwned')).toBeVisible();
  await expect(page.locator('#requestCart')).toBeDisabled();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_cart')))).toEqual([25]);
  await page.locator('#closeCart').click();
  await expect(card(active.title).locator('.public-catalog-price')).toHaveText('In your library');
  await expect(card(unowned.title).getByRole('button',{name:'Add to bag: '+unowned.title,exact:true})).toBeVisible();
  expect(f.writes()).toBe(0);
 }finally{f.release()}
});
test('Direct paused and bundle details distinguish unknown ownership then recover the existing access',async({page})=>{
 const f=await fixture(page,'503');
 try{
  await page.goto('/#/lesson/26');
  const detail=page.locator('.lesson-detail-purchase');
  await expect(detail.locator('h1')).toHaveText(paused.title);
  await expect(detail.locator('.catalog-access-warning')).toBeVisible();
  await expect(detail).not.toContainText('This lesson is not sold separately');
  await expect(detail.locator('[data-catalog-purchase],a[href="#/study/26"]')).toHaveCount(0);
  await page.goto('/#/bundle/90');
  await expect(detail.locator('h1')).toHaveText(bundle.title);
  await expect(detail.locator('.catalog-access-warning')).toBeVisible();await expect(detail.locator('[data-catalog-purchase]')).toHaveCount(0);
  f.ready();await detail.getByRole('button',{name:'Retry access check'}).click();
  await expect(detail).toContainText('In your library');
  await expect(detail.getByRole('link',{name:'My library'})).toHaveAttribute('href','#/account?tab=lessons');
  await expect(detail.locator('[data-catalog-purchase]')).toHaveCount(0);
  await page.goto('/#/lesson/26');
  await expect(detail.locator('a[href="#/study/26"]')).toHaveText('Open lesson');
  await expect(detail.locator('[data-catalog-purchase]')).toHaveCount(0);
  expect(f.writes()).toBe(0);
 }finally{f.release()}
});


test('A ready free class still opens explicitly while paid ownership checks are unavailable',async({page})=>{
 const f=await fixture(page,'503');
 try{
  await page.goto('/#/shop');
  await expect(page.locator('.catalog-access-warning')).toBeVisible();
  await page.locator('.shop-results-grid').getByRole('link',{name:'Open class: '+free.title,exact:true}).click();
  await expect(page).toHaveURL(/#\/study\/27$/);
  await expect(page.locator('.study-title')).toHaveText(free.title);
  await expect(page.locator('#studyVideoHost .study-play-button')).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(f.writes()).toBe(0);
 }finally{f.release()}
});


test('An access retry from the bag cannot reopen it after leaving and returning to the catalog',async({page})=>{
 const f=await fixture(page,'503');let reads=0,release,settled=false;
 const held=new Promise(resolve=>release=resolve),known={enrollments:[],lessonAccess:[25,26],progress:[],mentorships:[],orders:[]};
 await page.route('**/api/dashboard',async r=>{
  reads++;
  if(reads===1)return r.fulfill({status:503,json:{error:'Fixture unavailable'}});
  if(reads===2){await held;try{await r.fulfill({json:known})}catch{}finally{settled=true}return}
  return r.fulfill({json:known});
 });
 try{
  await page.goto('/#/shop');await expect(page.locator('.catalog-access-warning')).toBeVisible();
  await page.locator('#cartBtn').click();await page.locator('#cartRetryAccess').click();
  await expect.poll(()=>reads).toBe(2);
  await page.evaluate(()=>location.hash='#/lesson/28');
  await expect(page.locator('.lesson-detail-purchase h1')).toHaveText(unowned.title);
  await page.evaluate(()=>location.hash='#/shop');
  await expect(page.locator('.shop-results-grid .public-catalog-card').filter({hasText:active.title}).locator('.public-catalog-price')).toHaveText('In your library');
  release();await expect.poll(()=>settled).toBe(true);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await expect(page.locator('#cartDrawer')).not.toHaveClass(/open/);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_cart')))).toEqual([25]);
  expect(f.writes()).toBe(0);
 }finally{release();f.release()}
});
