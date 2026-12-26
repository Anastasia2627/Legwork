import {test,expect} from '@playwright/test';

const study='#/study/2?tab=homework',overview='#/account?tab=overview';
async function fixture(page,{admin=false,read=false,lang='en',succeed=false,target}={}){
 const keys=[],event={key:'homework:fixture',type:admin?'homework_new':'homework_feedback',target:target||(admin?'#/admin/homework':study),subject:'Fixture feedback',at:1700000000000,read};
 let release,secondAccount=false;
 const hold=new Promise(r=>release=r);
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/auth/logout')return route.fulfill({json:{ok:true}});
  const user={id:secondAccount?18:17,role:admin?'admin':'student',name:secondAccount?'Second learner':'Fixture',email:'fixture@example.test'};
  if(path==='/api/auth/login'){secondAccount=true;return route.fulfill({json:{user:{...user,id:18,name:'Second learner'}}})}
  if(path==='/api/account/notifications/read'){
   keys.push(route.request().postDataJSON().keys);await hold;
   if(succeed){event.read=true;return route.fulfill({json:{ok:true,read_keys:[event.key]}})}
   return route.fulfill({status:503,json:{error:'Simulated receipt outage'}});
  }
  const lesson={id:2,course_id:1,title:'Lesson fixture',teacher_feedback:'Fixture teacher feedback',homework_url:'https://example.test/fixture',content:{},published:1,video_available:false,completed:false};
  const data={'/api/me':{user},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}},'/api/content':{pages:{},documents:{}},'/api/account/notifications':{items:[secondAccount?{...event,read:false,subject:'Second account feedback'}:event]},'/api/admin/overview':{users:[],orders:[],mentorships:[],courses:[],lessons:[]},'/api/admin/attention':{items:[]},'/api/account/achievements':{streak:0,badges:[],completed:0},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/dashboard':{enrollments:[],lessonAccess:[2],progress:[],orders:[],mentorships:[]},'/api/account/deletion-request':{request:null},'/api/account/sessions':{active_sessions:1,max_sessions:4},'/api/account/email-preferences':{entries:[]},'/api/account/email-status':{verified:true},'/api/account/homework-reviews':{reviews:[]},'/api/learning/2':{lesson,course:{id:1,title:'Fixture',tier:'guru'},syllabus:[{...lesson,accessible:true}]},'/api/learning/2/materials':{materials:[]},'/api/learning/2/notes':{note:{revision:0,body:''}}};
  return route.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Unavailable in isolated fixture'}});
 });
 await page.goto('/'+(admin?'#/admin/overview':overview));
 const bell=page.locator('.notification-toggle'),panel=page.locator('.notification-panel');
 await bell.click();await expect(panel.locator('.notification-row')).toBeVisible();
 return {keys,release,bell,panel,event};
}

for(const [role,lang,read] of [['student','en',false],['admin','es',false],['student','en',true]]){
 test(role+' '+lang+' / '+(read?'receipt ready':'receipt pending')+' opens the destination without waiting for a read receipt',async({page})=>{
  const f=await fixture(page,{admin:role==='admin',read,lang});
  try{
   await f.panel.locator('.notification-row').click();
   await expect.poll(()=>page.evaluate(()=>location.hash),{timeout:2200}).toBe(f.event.target);
   await expect(f.panel).not.toBeVisible();
   if(role==='student')await expect(page.locator('.study-feedback')).toContainText('Fixture teacher feedback');
   expect(f.keys).toEqual(read?[]:[[f.event.key]]);
   if(!read){
    const response=page.waitForResponse(r=>r.url().endsWith('/account/notifications/read'));
    await page.evaluate(()=>{location.hash='#/shop'});await expect(page).toHaveURL(/#\/shop$/);
    f.release();await response;
    expect(await page.evaluate(()=>location.hash)).toBe('#/shop');expect(f.keys).toHaveLength(1);
   }
  }finally{f.release()}
 });
}

for(const method of ['close','Escape','follow']){
 test('pending Mark all still allows '+method,async({page})=>{
  const f=await fixture(page);
  try{
   await f.panel.locator('[data-notification-readall]').click();await expect.poll(()=>f.keys.length).toBe(1);
   if(method==='follow')await f.panel.locator('.notification-row').click();
   else if(method==='close')await f.panel.locator('[data-notification-close]').click();
   else await page.keyboard.press('Escape');
   await expect(f.panel).not.toBeVisible({timeout:2200});
   if(method==='follow')await expect.poll(()=>page.evaluate(()=>location.hash)).toBe(study);
   else{await expect(f.bell).toBeFocused();await f.bell.click();await expect(f.panel.locator('.notification-row')).toHaveClass(/is-unread/)}
   const response=page.waitForResponse(r=>r.url().endsWith('/account/notifications/read'));
   f.release();await response;
   if(method!=='follow'){await expect(f.panel.locator('.notification-message')).toContainText('Could not save read status');await expect(f.panel.locator('[data-notification-readall]')).toBeEnabled();await expect(f.bell).toHaveAttribute('aria-label','Notifications · 1')}
   expect(f.keys).toEqual([[f.event.key]]);
  }finally{f.release()}
 });
}


test('a confirmed receipt updates the count only after acknowledgement',async({page})=>{
 const f=await fixture(page,{succeed:true});
 try{
  await f.panel.locator('[data-notification-readall]').click();
  await expect(f.bell).toHaveAttribute('aria-label','Notifications · 1');
  await expect.poll(()=>f.keys.length).toBe(1);
  f.release();await expect(f.bell).toHaveAttribute('aria-label','Notifications');
  await expect(f.panel.locator('.notification-row.is-unread')).toHaveCount(0);
  await f.panel.locator('.notification-row').click();await expect(page.locator('.study-feedback')).toContainText('Fixture teacher feedback');
  expect(f.keys).toEqual([[f.event.key]]);
 }finally{f.release()}
});

test('a notification outside the destination allowlist cannot navigate or write',async({page})=>{
 const f=await fixture(page,{target:'#/logout'});
 try{
  await f.panel.locator('.notification-row').click();
  await expect(f.panel).toBeVisible();expect(await page.evaluate(()=>location.hash)).toBe(overview);
  expect(f.keys).toEqual([]);
 }finally{f.release()}
});


test('late first-account receipt cannot clear the next learner’s unread badge',async({page})=>{
 const f=await fixture(page,{succeed:true});
 try{
  await f.panel.locator('.notification-row').click();await expect(page.locator('.study-feedback')).toBeVisible();
  await page.evaluate(()=>{location.hash='#/account?tab=profile'});
  await page.locator('#logout').click();await page.locator('#uiLogoutConfirm [value=confirm]').click();
  await expect(page).toHaveURL(/#\/$/);
  await page.evaluate(()=>{location.hash='#/login'});
  await page.locator('#authEmail').fill('learner2@example.test');await page.locator('#authForm [name=password]').fill('synthetic-only');
  await page.locator('#authForm [type=submit]').click();await expect(page.locator('.notification-toggle')).toBeVisible();
  await f.bell.click();await expect(f.panel.locator('.notification-row')).toContainText('Second account feedback');
  const settled=page.waitForResponse(r=>r.url().endsWith('/account/notifications/read'));f.release();await settled;
  await expect(f.panel.locator('.notification-row')).toHaveClass(/is-unread/);
  await expect(f.bell).toHaveAttribute('aria-label','Notifications · 1');expect(f.keys).toEqual([[f.event.key]]);
 }finally{f.release()}
});

for(const lang of ['en','es'])for(const admin of [false,true])test('Notification bell has a 44px keyboard and touch target without crowded header / '+(admin?'Studio':'learner')+' / '+lang,async({page})=>{
 test.setTimeout(60000);
 const f=await fixture(page,{admin,lang});
 try{
  await page.keyboard.press('Escape');await expect(f.panel).toBeHidden();
  const routes=admin?[['#/admin/overview','#studio-overview'],['#/admin/system','#studio-system']]:[['#/account?tab=overview','.student-overview'],['#/account?tab=profile','.student-profile-page'],['#/account?tab=explore','#studentExplore'],['#/account?tab=orders','#studentPurchases'],['#/study/2?tab=homework','.study-content']];
  for(const [hash,selector] of routes){
   await page.goto('/'+hash);await expect(page.locator(selector)).toBeVisible();
   await expect(f.bell).toBeVisible();
   for(const width of [320,360,390,768,1440]){
    await page.setViewportSize({width,height:900});
    const metrics=await f.bell.evaluate(bell=>{
     const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
     const header=bell.closest('.shared-header'),brand=header?.querySelector('.shared-header-brand'),box=rect(bell);
     const peers=[...bell.parentElement.querySelectorAll(':scope > a,:scope > button')].filter(el=>el!==bell&&el.getClientRects().length).map(rect);
     const overlaps=(a,b)=>a.left<b.right-.5&&a.right>b.left+.5&&a.top<b.bottom-.5&&a.bottom>b.top+.5;
     return {box,brand:brand&&brand.getClientRects().length?rect(brand):null,peerOverlap:peers.some(r=>overlaps(box,r)),overflow:document.documentElement.scrollWidth-innerWidth};
    });
    expect(metrics.box.width).toBeGreaterThanOrEqual(44);expect(metrics.box.height).toBeGreaterThanOrEqual(44);
    expect(metrics.box.left).toBeGreaterThanOrEqual(0);expect(metrics.box.right).toBeLessThanOrEqual(width+1);
    expect(metrics.overflow).toBeLessThanOrEqual(1);expect(metrics.peerOverlap).toBe(false);
    if(metrics.brand&&hash.startsWith('#/account'))expect(metrics.brand.width).toBeGreaterThanOrEqual(108);
    await f.bell.focus();await expect(f.bell).toBeFocused();
    await page.keyboard.press('Enter');await expect(f.panel).toBeVisible();
    await expect(f.panel.locator('.notification-row')).toBeVisible();
    await page.keyboard.press('Escape');await expect(f.panel).toBeHidden();await expect(f.bell).toBeFocused();
   }
  }
  expect(f.keys).toEqual([]);
 }finally{f.release()}
});
