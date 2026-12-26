import {test,expect} from '@playwright/test';
const courses=[{id:901,slug:'legwork-lab',title:'Legwork Lab',description:'Synthetic course',price:16000,guru_price:36000},{id:902,slug:'fixture-course',title:'Fixture course',description:'A second synthetic course',price:12000,guru_price:24000}];
const lessons=[{id:24,course_id:901,slug:'legwork-lab',title:'Fixture paid class',kind:'Element',category:'Legwork',level:'Beginner',duration:12,price:1000,free:0,playback_ready:true},{id:25,course_id:902,title:'Fixture second class',kind:'Element',category:'Legwork',level:'Beginner',duration:14,price:1000,free:0,playback_ready:true}];
const bundle={id:90,title:'Fixture bundle',price:1800,lesson_ids:[24,25]};
async function fixture(page,{identity='guest',bag='empty',holdIdentity=false}={}){
 let releaseBundle,releaseIdentity,status=200;
 const bundleGate=new Promise(r=>releaseBundle=r),identityGate=new Promise(r=>releaseIdentity=r);
 const reads=[],writes=[];
 await page.addInitScript(bag=>{
  localStorage.setItem('legwork_lang','en');
  if(bag==='lesson')localStorage.setItem('legwork_cart','[24]');
  if(bag==='bundle')localStorage.setItem('legwork_bundle_cart','[90]');
  if(bag==='unknown')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}});
 },bag);
 await page.route('**/api/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname;const method=req.method();
  if(method!=='GET'){
   if(path==='/api/account/saved-classes'&&method==='POST'){const input=req.postDataJSON();if(input.owner===88&&Array.isArray(input.changes)&&input.changes.length===0)return r.fulfill({json:{ids:[]}})}
   if(path==='/api/account/practice-collections'&&method==='POST'){const input=req.postDataJSON();if(input.owner===88&&input.revision===undefined&&input.collections===undefined)return r.fulfill({json:{revision:0,collections:[]}})}
   writes.push({path,method});return r.fulfill({status:409,json:{error:'Fixture blocked a write'}});
  }
  reads.push(path);
  if(path==='/api/me'){
   if(holdIdentity)await identityGate;
   if(identity==='unavailable')return r.fulfill({status:503,json:{error:'Identity unavailable'}});
   if(identity==='malformed')return r.fulfill({json:{}});
   return r.fulfill({json:{user:identity==='student'?{id:88,role:'student',name:'Fixture student',email:'fixture@example.test'}:null,features:{}}});
  }
  if(path==='/api/bundles'){await bundleGate;return r.fulfill(status===200?{json:{bundles:[bundle]}}:{status,json:{error:'Bundle catalog unavailable'}})}
  const data={'/api/courses':{courses},'/api/lessons':{lessons},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside isolated fixture'}});
 });
 return {count:path=>reads.filter(x=>x===path).length,writes,releaseBundle:()=>releaseBundle(),releaseIdentity:()=>releaseIdentity(),bundleStatus:value=>status=value};
}
for(const path of ['course/legwork-lab#prices','course/fixture-course#prices','courses']){
 test('confirmed empty guest can view '+path+' without requesting unrelated bundles',async({page})=>{
  const f=await fixture(page,{holdIdentity:true});
  try{
   await page.goto('/#/'+path);await expect.poll(()=>f.count('/api/courses')).toBe(1);await expect.poll(()=>f.count('/api/me')).toBe(1);
   await expect(page.locator('#app h1')).toHaveCount(0);
   f.releaseIdentity();
   await expect(page.locator('#app h1')).toBeVisible({timeout:2500});
   expect(f.count('/api/bundles')).toBe(0);expect(f.writes).toHaveLength(0);
   if(path==='courses'){await expect(page.locator('#app')).toContainText('Fixture course');await expect(page.locator('#app')).toContainText('Legwork Lab')}
   else {await expect(page.locator('#prices [data-order=course]')).toHaveCount(2);await expect(page.locator('#prices')).toBeInViewport()}
  }finally{f.releaseIdentity();f.releaseBundle()}
 });
}
for(const [identity,bag] of [['student','empty'],['unavailable','empty'],['malformed','empty'],['guest','lesson'],['guest','bundle'],['guest','unknown']]){
 test('retain bundle dependency on course for '+identity+' / '+bag,async({page})=>{
  const f=await fixture(page,{identity,bag});
  try{
   await page.goto('/#/course/fixture-course');
   await expect.poll(()=>f.count('/api/bundles')).toBe(1);
   await expect(page.locator('#app h1')).toHaveCount(0);
   f.releaseBundle();
   await expect(page.locator('#app h1')).toHaveText('Fixture course');
   expect(f.writes).toHaveLength(0);
   if(bag==='bundle'||bag==='lesson'){await page.locator('#cartBtn').click();await expect(page.locator('#cartBody')).toContainText(bag==='bundle'?'Fixture bundle':'Fixture paid class')}
  }finally{f.releaseIdentity();f.releaseBundle()}
 });
}
test('return to shop waits for a fresh bundle read, course can render again while it is pending',async({page})=>{
 const f=await fixture(page);
 try{
  await page.goto('/#/course/fixture-course#prices');await expect(page.locator('#app h1')).toHaveText('Fixture course');expect(f.count('/api/bundles')).toBe(0);
  await page.evaluate(()=>location.hash='#/shop');await expect.poll(()=>f.count('/api/bundles')).toBe(1);await expect(page.locator('.shop-catalog')).toHaveCount(0);
  await page.goBack();await expect(page.locator('#app h1')).toHaveText('Fixture course');await expect(page.locator('#prices')).toBeInViewport();
  f.releaseBundle();await expect(page.locator('#app h1')).toHaveText('Fixture course');
  await page.evaluate(()=>location.hash='#/shop');await expect(page.locator('.shop-catalog')).toBeVisible();expect(f.count('/api/bundles')).toBe(1);expect(f.writes).toHaveLength(0);
 }finally{f.releaseBundle()}
});
for(const route of ['shop','bundle/90','checkout?buy=bundle:90']){
 test('real bundle-dependent destination still awaits bundle data: '+route,async({page})=>{
  const f=await fixture(page);
  try{
   await page.goto('/#/'+route);await expect.poll(()=>f.count('/api/bundles')).toBe(1);await expect(page.locator('#app h1')).toHaveCount(0);
   f.releaseBundle();if(route==='shop')await expect(page.locator('.shop-catalog')).toBeVisible();if(route.startsWith('bundle/'))await expect(page.locator('#app h1')).toHaveText('Fixture bundle');
   expect(f.writes).toHaveLength(0);
  }finally{f.releaseBundle()}
 });
}
test('a genuine bundle outage still blocks shop even after a successful guest course',async({page})=>{
 const f=await fixture(page);
 try{
  await page.goto('/#/course/fixture-course');await expect(page.locator('#app h1')).toHaveText('Fixture course');expect(f.count('/api/bundles')).toBe(0);
  f.bundleStatus(503);await page.evaluate(()=>location.hash='#/shop');await expect.poll(()=>f.count('/api/bundles')).toBe(1);f.releaseBundle();
  await expect(page.locator('#app h1')).toHaveText('Classes are temporarily unavailable');await expect(page.locator('[data-catalog-retry]')).toBeVisible();expect(f.writes).toHaveLength(0);
 }finally{f.releaseBundle()}
});
