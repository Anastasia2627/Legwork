import {test,expect} from '@playwright/test';
const flagship={id:901,slug:'legwork-lab',title:'Legwork Lab',description:'Fixture course',price:16000,guru_price:36000,guru_feedback_days:0};
const dynamic={...flagship,id:902,slug:'fixture-course',title:'Fixture second program'};
async function fixture(page,{tier='none',guest=false,course=flagship,lang='en',holdRead=false}={}){
 let status=tier,release,hold=holdRead,reads=0,loggedIn=!guest,userId=88;const writes=[];
 let gate=new Promise(r=>release=r);
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname,method=req.method();
  if(path==='/api/orders'&&method==='POST'){writes.push(req.postDataJSON());return r.fulfill({json:{message:'Synthetic request accepted'}})}
  if(path==='/api/auth/logout'&&method==='POST'){loggedIn=false;return r.fulfill({json:{ok:true}})}
  if(path==='/api/auth/login'&&method==='POST'){loggedIn=true;userId=89;status='none';return r.fulfill({json:{user:{id:userId,role:'student',name:'Second synthetic learner'}}})}
  if(path==='/api/dashboard'){
   reads++;const captured=status;if(hold){hold=false;await gate}
   if(captured==='503')return r.fulfill({status:503,json:{error:'Access unavailable'}});
   if(captured==='malformed')return r.fulfill({json:{}});
   const enrollments=captured==='none'?[]:captured==='other'?[{id:course===flagship?902:901,tier:'guru'}]:[{id:course.id,tier:captured}];
   return r.fulfill({json:{enrollments,lessonAccess:[],progress:[],mentorships:[],orders:[]}});
  }
  if(method!=='GET'){
   if(path==='/api/account/saved-classes'&&method==='POST'){const d=req.postDataJSON();if(d.owner===userId&&Array.isArray(d.changes)&&!d.changes.length)return r.fulfill({json:{ids:[]}})}
   if(path==='/api/account/practice-collections'&&method==='POST'){const d=req.postDataJSON();if(d.owner===userId&&d.revision===undefined&&d.collections===undefined)return r.fulfill({json:{revision:0,collections:[]}})}
   writes.push({unexpected:path});return r.fulfill({status:409,json:{error:'No fixture write'}});
  }
  const data={'/api/me':{user:loggedIn?{id:userId,role:'student',name:'Synthetic learner'}:null},'/api/courses':{courses:[flagship,dynamic]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/deletion-request':{request:null},'/api/account/sessions':{devices:[],active_sessions:1},'/api/account/email-status':{verified:true},'/api/account/email-preferences':{entries:[]},'/api/email/config':{registration_open:true,enabled:true,verification_required:false},'/api/payments/config':{enabled:false},'/api/payments/mine':{payments:[]}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside isolated fixture'}});
 });
 const path=course===flagship?'course':'course/fixture-course',hash='#/'+path+'#prices';
 await page.goto('/'+hash);
 return {writes,reads:()=>reads,setTier:t=>status=t,holdNext:()=>{hold=true;gate=new Promise(r=>release=r)},release:()=>{hold=false;release()},hash};
}
for(const [course,tier,owned,available,lang] of [[flagship,'self',['self'],['guru'],'en'],[flagship,'guru',['self','guru'],[],'uk'],[dynamic,'self',['self'],['guru'],'es'],[dynamic,'guru',['self','guru'],[],'en'],[dynamic,'other',[],['self','guru'],'en'],[flagship,'none',[],['self','guru'],'en']]){
 test('tier controls '+course.slug+' / '+tier+' / '+lang,async({page})=>{
  const f=await fixture(page,{course,tier,lang});
  await expect(page.locator('#prices')).toBeVisible();expect(f.reads()).toBeGreaterThan(0);
  for(const plan of owned){
   await expect(page.locator('[data-order=course][data-plan='+plan+']')).toHaveCount(0);
   await expect(page.locator('[data-course-owned-plan='+plan+']')).toHaveAttribute('href','#/account?tab=lessons');
  }
  for(const plan of available)await expect(page.locator('[data-order=course][data-plan='+plan+']')).toBeEnabled();
  expect(f.writes).toHaveLength(0);
  if(tier==='guru'){
   await page.locator('[data-course-owned-plan=guru]').click();await expect(page).toHaveURL(/#\/account\?tab=lessons$/);expect(f.writes).toHaveLength(0);
  }else if(tier==='self'||tier==='none'){
   const plan=tier==='self'?'guru':'self';
   await page.locator('[data-order=course][data-plan='+plan+']').click();
   await expect.poll(()=>f.writes.length).toBe(1);expect(f.writes[0]).toMatchObject({kind:'course',item_id:course.id,plan});
  }
 });
}
for(const tier of ['503','malformed','invalid']){
 test('unknown current enrollment never becomes a purchase CTA: '+tier,async({page})=>{
  const f=await fixture(page,{tier,course:dynamic});
  await expect(page.locator('[data-course-tier-retry]').first()).toBeVisible();await expect(page.locator('[data-order=course]')).toHaveCount(0);await expect(page.locator('[data-course-owned-plan]')).toHaveCount(0);
  f.setTier('self');await page.locator('[data-course-tier-retry]').first().click();await expect(page.locator('[data-course-owned-plan=self]')).toBeVisible();await expect(page.locator('[data-order=course][data-plan=guru]')).toBeEnabled();expect(f.writes).toHaveLength(0);
 });
}
test('guest has normal choose buttons and never requests private enrollment before login',async({page})=>{
 const f=await fixture(page,{guest:true});await expect(page.locator('#prices [data-order=course]')).toHaveCount(2);expect(f.reads()).toBe(0);
 await page.locator('[data-order=course][data-plan=self]').click();await expect(page).toHaveURL(/#\/login$/);expect(f.writes).toHaveLength(0);
});
for(const tier of ['guru','503']){
 test('revalidate course tier before any order when ownership changed to '+tier,async({page})=>{
  const f=await fixture(page,{course:dynamic});
  const choose=page.locator('[data-order=course][data-plan=self]');await expect(choose).toBeVisible();
  f.setTier(tier);await choose.click();
  if(tier==='guru')await expect(page.locator('[data-course-owned-plan=self]')).toBeVisible();else await expect(page.locator('[data-course-tier-retry]').first()).toBeVisible();
  expect(f.writes).toHaveLength(0);expect(f.reads()).toBeGreaterThan(1);
 });
}
test('late course access read cannot replace a route that has left the course',async({page})=>{
 const f=await fixture(page,{holdRead:true,tier:'guru'});
 try{
  await expect.poll(()=>f.reads()).toBe(1);await page.evaluate(()=>location.hash='#/shop');f.release();
  await expect(page.locator('.shop-catalog')).toBeVisible();await expect(page).toHaveURL(/#\/shop$/);await expect(page.locator('[data-course-owned-plan]')).toHaveCount(0);expect(f.writes).toHaveLength(0);
 }finally{f.release()}
});

test('a late eligibility check after a new account signs in never authorizes or marks their plan owned',async({page})=>{
 const f=await fixture(page,{course:dynamic});const choose=page.locator('[data-order=course][data-plan=self]');
 await expect(choose).toBeVisible();f.setTier('guru');f.holdNext();
 try{
  await choose.click();await expect.poll(()=>f.reads()).toBe(2);
  await page.evaluate(()=>location.hash='#/account?tab=profile');
  await page.locator('#logout').click();await page.locator('#uiLogoutConfirm [value=confirm]').click();await expect(page).toHaveURL(/#\/$/);
  await page.evaluate(()=>location.hash='#/login');await page.locator('#authEmail').fill('another@example.test');await page.locator('#authForm [name=password]').fill('synthetic-only');await page.locator('#authForm [type=submit]').click();
  await expect(page.locator('.notification-toggle')).toBeVisible();await page.evaluate(hash=>location.hash=hash,f.hash);
  await expect(choose).toBeVisible();f.release();
  await expect(choose).toBeEnabled();await expect(page.locator('[data-course-owned-plan]')).toHaveCount(0);expect(f.writes).toHaveLength(0);
 }finally{f.release()}
});
