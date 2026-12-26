import {test,expect} from '@playwright/test';

async function fixture(page,{fail=false,lang='en'}={}){
 let release,persona=17;
 const hold=new Promise(r=>release=r),writes=[];
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',async r=>{
  const path=new URL(r.request().url()).pathname;
  const person=()=>({id:persona,name:persona===17?'First learner':'Second learner',role:'student',email:'fixture@example.test',instagram:''});
  if(path==='/api/profile'){
   const data=r.request().postDataJSON();writes.push(data);await hold;
   return r.fulfill(fail?{status:503,json:{error:'Unavailable'}}:{json:{ok:true,profile:{name:data.name.trim(),instagram:data.instagram.trim()}}});
  }
  if(path==='/api/auth/login'){persona=18;return r.fulfill({json:{user:person()}})}
  const data={'/api/me':{user:person()},'/api/auth/logout':{ok:true},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}},'/api/content':{pages:{},documents:{}},'/api/account/notifications':{items:[]},'/api/account/email-status':{verified:true},'/api/account/deletion-request':{request:null},'/api/account/sessions':{active_sessions:1,max_sessions:4},'/api/account/email-preferences':{entries:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/achievements':{streak:0,completed:0,badges:[]},'/api/account/homework-reviews':{reviews:[]}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside local fixture'}});
 });
 const profile=()=>page.evaluate(()=>{location.hash='#/account?tab=profile'});
 const edit=async()=>{await page.locator('[data-profile-dialog=studentPersonalDialog]').click();return page.locator('#profileForm [name=name]')};
 await page.goto('/#/shop');await expect(page.locator('.shop-catalog')).toBeVisible();await profile();
 const name=await edit();await name.fill('  Updated learner  ');await page.locator('#profileForm button').click();
 await expect.poll(()=>writes.length).toBe(1);
 const settle=async()=>{const response=page.waitForResponse(r=>r.url().endsWith('/api/profile'));release();await response;await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))};
 return {profile,edit,settle,release,writes,name};
}

for(const [next,fail,lang] of [['catalog',false,'en'],['catalog',true,'es'],['new-editor',false,'en'],['same-account',false,'en'],['same-account',true,'en'],['other-account',false,'en']]){
 test('profile save: '+next+' / '+(fail?'failure':'success')+' / '+lang,async({page})=>{
  const f=await fixture(page,{fail,lang});
  try{
   if(next==='same-account'){
    await page.locator('#profileForm').evaluate(form=>form.requestSubmit());
    await f.settle();
    if(fail){
     await expect(page.locator('#profileForm')).toBeVisible();await expect(f.name).toHaveValue('  Updated learner  ');
     await expect(page.locator('#profileForm [role=alert]')).toBeVisible();await expect(page.locator('#profileForm button')).toBeEnabled();
    }else{await expect(page.locator('.profile-identity-copy strong')).toHaveText('Updated learner');await expect(page.locator('#studentPersonalDialog')).not.toBeVisible()}
   }else{
    await page.goBack();await expect(page.locator('.shop-catalog')).toBeVisible();
    if(next==='catalog'){
     await f.settle();await expect(page).toHaveURL(/#\/shop$/);await expect(page.locator('.shop-catalog')).toBeVisible();await expect(page.locator('.student-profile-page')).toHaveCount(0);await expect(page.locator('#toast[data-tone=error]')).not.toBeVisible();
     if(!fail){await f.profile();await expect(page.locator('.profile-identity-copy strong')).toHaveText('Updated learner')}
    }else if(next==='new-editor'){
     await f.profile();await f.edit();await f.name.fill('New draft');await f.settle();
     await expect(f.name).toBeVisible();await expect(f.name).toHaveValue('New draft');
    }else{
     await f.profile();await page.locator('#logout').click();await page.locator('#uiLogoutConfirm [value=confirm]').click();
     await expect(page).toHaveURL(/#\/$/);await page.evaluate(()=>{location.hash='#/login'});
     await page.locator('#authEmail').fill('other@example.test');await page.locator('#authForm [name=password]').fill('synthetic-only');await page.locator('#authForm [type=submit]').click();
     await expect(page.locator('.notification-toggle')).toBeVisible();await f.profile();
     await expect(page.locator('.profile-identity-copy strong')).toHaveText('Second learner');await f.settle();
     await expect(page.locator('.profile-identity-copy strong')).toHaveText('Second learner');
    }
   }
   expect(f.writes).toHaveLength(1);
  }finally{f.release()}
 });
}
