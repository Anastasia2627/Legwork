import {test,expect} from '@playwright/test';
const courses=[{id:901,slug:'legwork-lab',title:'Legwork Lab',description:'Synthetic first course',price:16000,guru_price:36000},{id:902,slug:'fixture-course',title:'Fixture course',description:'Synthetic second course',price:12000,guru_price:24000}];
const copy={en:'Course information temporarily unavailable',es:'Información del curso no disponible temporalmente',uk:'Інформація про курси тимчасово недоступна'};
async function fixture(page,lang='en',{otherFailure=false}={}){
 let mode='network',hold,release;const reads=[],writes=[];
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',async r=>{
  const path=new URL(r.request().url()).pathname;
  if(r.request().method()!=='GET'){writes.push([r.request().method(),path]);return r.fulfill({status:409,json:{error:'Outside isolated fixture'}})}
  if(path==='/api/courses'){
   reads.push(path);const current=mode;
   if(hold)await hold;
   const data={network:{status:503,json:{error:'Service unavailable'}},malformed:{json:{}},invalidRow:{json:{courses:[null]}},empty:{json:{courses:[]}},ready:{json:{courses}}};
   return r.fulfill(data[current]);
  }
  if(otherFailure&&path==='/api/media')return r.fulfill({status:503,json:{error:'Other outage'}});
  const data={'/api/me':{user:null},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside isolated fixture'}});
 });
 return {reads,writes,mode:value=>mode=value,hold:()=>{hold=new Promise(r=>release=r)},release:()=>{release?.();hold=null}};
}
for(const [path,success,lang] of [['course/legwork-lab#prices',true,'en'],['course#prices',true,'es'],['course/fixture-course#prices',true,'uk'],['courses',true,'en'],['course/not-for-sale',false,'en']]){
 test('course read failure is not an unpublished course: '+path+' / '+lang,async({page})=>{
  const f=await fixture(page,lang),hash='#/'+path;
  await page.goto('/'+hash);
  const retry=page.locator('[data-course-read-retry]');
  await expect(page.locator('#app h1')).toHaveText(copy[lang]);
  await expect(retry).toBeVisible();await expect(page.locator('#app [data-order]')).toHaveCount(0);
  let count=f.reads.length;
  f.mode('malformed');await retry.focus();await retry.click();await expect.poll(()=>f.reads.length).toBe(count+1);
  await expect(retry).toBeFocused();await expect(page.locator('#app h1')).toHaveText(copy[lang]);count++;
  f.mode('invalidRow');await retry.click();await expect.poll(()=>f.reads.length).toBe(count+1);
  await expect(page.locator('#app h1')).toHaveText(copy[lang]);count++;
  f.mode('ready');await retry.click();await expect.poll(()=>f.reads.length).toBe(count+1);
  await expect(retry).toHaveCount(0);await expect(page.locator('.site-service-notice')).toHaveCount(0);await expect(page).toHaveURL(url=>url.hash===hash);
  if(!success){await expect(page.locator('#app h1')).toHaveText('Course not available');await expect(page.locator('#app [data-order]')).toHaveCount(0)}
  else if(path==='courses'){await expect(page.locator('#app')).toContainText('Fixture course');await expect(page.locator('#app')).toContainText('Legwork Lab')}
  else {await expect(page.locator('#prices [data-order=course]')).toHaveCount(2);if(path.includes('fixture-course'))await expect(page.locator('#app h1')).toHaveText('Fixture course')}
  expect(f.writes).toHaveLength(0);
 });
}
for(const [path,text] of [['course','Legwork Lab is not currently on sale'],['course/fixture-course','Course not available'],['courses','There are no courses on sale right now.']]){
 test('authoritative empty list retains the existing unavailable state '+path,async({page})=>{
  const f=await fixture(page);f.mode('empty');await page.goto('/#/'+path);await expect(page.locator('#app')).toContainText(text);await expect(page.locator('[data-course-read-retry]')).toHaveCount(0);await expect(page.locator('[data-order]')).toHaveCount(0);expect(f.writes).toHaveLength(0);
 });
}
test('late public retry never takes over another route',async({page})=>{
 const f=await fixture(page);await page.goto('/#/course/legwork-lab#prices');await expect(page.locator('[data-course-read-retry]')).toBeVisible();
 f.mode('ready');f.hold();try{
  const count=f.reads.length;await page.locator('[data-course-read-retry]').click();await expect.poll(()=>f.reads.length).toBe(count+1);
  await page.evaluate(()=>{location.hash='#/shop'});f.release();await expect(page.locator('.shop-catalog')).toBeVisible();await expect(page).toHaveURL(/#\/shop$/);await expect(page.locator('#prices')).toHaveCount(0);expect(f.writes).toHaveLength(0);
 }finally{f.release()}
});

test('course recovery must retain a different service outage notice',async({page})=>{
 const f=await fixture(page,'en',{otherFailure:true});await page.goto('/#/course/fixture-course');await expect(page.locator('.site-service-notice')).toBeVisible();f.mode('ready');
 await page.locator('[data-course-read-retry]').click();await expect(page.locator('#app h1')).toHaveText('Fixture course');
 await expect(page.locator('.site-service-notice')).toBeVisible();expect(f.writes).toHaveLength(0);
});
