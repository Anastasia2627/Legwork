import {test,expect,chromium} from '@playwright/test';

async function exercise(page,mode){
 const errors=[],writes=[],gets=[];
 page.on('pageerror',e=>errors.push(e.message));
 if(mode==='getter')await page.addInitScript(()=>{for(const key of ['localStorage','sessionStorage'])Object.defineProperty(window,key,{configurable:true,get(){throw new DOMException('Access denied','SecurityError')}})});
 if(mode==='quota')await page.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException('Storage full','QuotaExceededError')}});
 await page.route('**/api/**',r=>{
  const path=new URL(r.request().url()).pathname;
  if(r.request().method()!=='GET'){writes.push(path);return r.fulfill({status:503,json:{error:'No fixture mutation permitted'}})}
  gets.push(path);
  const lesson={id:25,title:'Fixture legwork',kind:'Tutorial',course_id:1,price:1500,playback_ready:true,published:1};
  const data={'/api/me':{user:null},'/api/courses':{courses:[{id:1,slug:'fixture',title:'Fixture'}]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/email/config':{registration_open:true,enabled:true,verification_required:false}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Read outside fixture'}});
 });
 await page.goto('/#/shop');await expect(page.locator('#app h1')).toHaveText('Video lessons',{timeout:3500});
 const add=page.locator('[data-shop-card] [data-cart="25"]');await add.click();
 await expect(page.locator('#cartCount')).toHaveText('1');
 await page.locator('#cartBtn').click();await expect(page.locator('#cartBody')).toContainText('Fixture legwork');
 if(mode!=='normal')await expect(page.locator('[data-temporary-bag]')).toBeVisible();
 await page.locator('#closeCart').click();await page.locator('[data-shop-card] a[href^="#/lesson/25"]').first().click();
 await expect(page.locator('#app h1')).toHaveText('Fixture legwork');await expect(page.locator('#cartCount')).toHaveText('1');
 await page.goBack();await expect(page.locator('#app h1')).toHaveText('Video lessons');
 await expect(page.locator('[data-ux-consent]').first()).toHaveText('Allow anonymous statistics');
 expect(gets).toContain('/api/lessons');expect(errors).toEqual([]);expect(writes).toEqual([]);
}

for(const mode of ['normal','getter','quota'])test('guest catalog, lesson and bag with '+mode+' storage',async({page})=>exercise(page,mode));
test('native Chromium disable-local-storage still boots the guest catalog',async({},info)=>{
 test.skip(info.project.use.browserName==='webkit','Chromium-only native storage switch');
 const options=info.project.use.launchOptions||{},browser=await chromium.launch({...options,args:[...(options.args||[]),'--disable-local-storage']});
 try{
  const context=await browser.newContext({baseURL:info.project.use.baseURL,viewport:info.project.use.viewport,isMobile:info.project.use.isMobile,hasTouch:info.project.use.hasTouch});
  const page=await context.newPage();await exercise(page,'native');
  expect(await page.evaluate(()=>window.localStorage==null)).toBe(true);
 }finally{await browser.close()}
});

test('allowing browsing with both storage getters denied does not open a real purchase path',async({page})=>{
 const writes=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{for(const key of ['localStorage','sessionStorage'])Object.defineProperty(window,key,{configurable:true,get(){throw new DOMException('Unavailable','SecurityError')}})});
 await page.route('**/api/**',r=>{
  const path=new URL(r.request().url()).pathname;
  if(r.request().method()!=='GET'){writes.push(path);return r.fulfill({status:503,json:{error:'No mutations allowed'}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[{id:17,slug:'fixture',title:'Fixture program',price:16000,guru_price:48000}]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}},'/api/content':{pages:{},documents:{}},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/account/notifications':{items:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/payments/config':{enabled:false},'/api/payments/mine':{payments:[]}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside fixture'}});
 });
 await page.goto('/#/course/fixture#prices');await page.locator('#prices [data-order=course][data-plan=self]').click();
 await expect(page.locator('#toast')).toContainText('Order not sent. Check Purchases');
 expect(writes.filter(p=>/^\/api\/(orders|payments)(?:\/|$)/.test(p))).toEqual([]);expect(errors).toEqual([]);
});
