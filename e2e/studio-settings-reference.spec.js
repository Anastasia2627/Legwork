import {test,expect} from '@playwright/test';

test('Owner settings stay on one page and save only supported account preferences',async({page},info)=>{
 let savedName='Owner',writes=0;
 const reads=[];
 await page.route('**/api/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;reads.push(path);
  if(path==='/api/profile'&&request.method()==='PATCH'){
   writes++;savedName=request.postDataJSON().name;
   return route.fulfill({json:{ok:true,profile:{name:savedName,instagram:''}}});
  }
  const data={
   '/api/me':{user:{id:900,role:'admin',name:savedName},features:{}},
   '/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},
   '/api/content':{},'/api/media':{assets:{}},
   '/api/admin/overview':{counts:{users:0,pending_orders:0,paid_mentorships:0},users:[],orders:[],mentorships:[],courses:[],lessons:[]},
   '/api/payments/config':{enabled:false,currency:'UAH'},
   '/api/admin/payments/readiness':{checks:{}},
   '/api/admin/email-outbox':{enabled:true,provider:'gmail',registration_open:true,stats:[{status:'failed',n:2}]},
   '/api/admin/mfa/status':{enabled:false},
   '/api/admin/deletion-requests':{requests:[]},
   '/api/account/notifications':{items:[]},
   '/api/admin/attention/preferences':{preferences:{orders:true,homework:true,mentorship:true}},
   '/api/admin/attention':{checked_at:new Date().toISOString(),items:['orders_pending','homework_pending','homework_reviewed','mentorship_paid','payment_review','payment_cases','privacy_requests','mail_failed'].map(code=>({code,count:code==='privacy_requests'?1:0}))}
  };
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Unavailable in isolated UI fixture'}});
 });
 await page.goto('/#/admin/system');
 const shell=page.locator('.studio-settings-shell'),form=shell.locator('#studioGeneralForm');
 await expect(shell).toBeVisible();
 await expect(shell.getByRole('heading',{name:'Profile',exact:true})).toBeVisible();
 await expect(shell.getByRole('heading',{name:'Account security',exact:true})).toBeVisible();
 await expect(shell.getByRole('heading',{name:'Notifications',exact:true})).toBeVisible();
 await expect(page.locator('[data-settings-tab]')).toHaveCount(0);
 for(const key of ['services','privacy','technical'])await expect(shell.locator('[data-owner-settings='+key+']')).toHaveCount(0);
 await expect(shell.locator('[data-owner-settings=mfa] > .studio-settings-items')).toBeHidden();
 await expect(form).toBeVisible();
 const save=form.locator('[type=submit]');
 await expect(save).toBeDisabled();
 await form.locator('[name=name]').fill('Updated owner');
 await expect(save).toBeEnabled();
 await save.click();
 await expect.poll(()=>writes).toBe(1);
 await expect(form.locator('[name=name]')).toHaveValue('Updated owner');
 await expect(save).toBeDisabled();
 await expect(page.locator('.studio-account-identity strong')).toHaveText('Updated owner');
 await form.locator('[name=name]').fill('Still editing');
 const mfa=shell.locator('[data-owner-settings=mfa]');
 await mfa.locator('summary').focus();
 await page.keyboard.press('Enter');
 await expect(mfa.locator('#adminMfaSetup')).toBeVisible();
 await expect(form.locator('[name=name]')).toHaveValue('Still editing');
 await expect(page).toHaveURL(/#\/admin\/system$/);
 await mfa.locator('summary').click();
 await shell.locator('[data-owner-security]').click();
 await expect(shell.locator('#ownerSecurityDialog')).toBeVisible();
 await expect(shell.locator('#passwordForm')).toBeVisible();
 await expect(shell.locator('#revokeSessionsForm')).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(shell.locator('#ownerSecurityDialog')).toBeHidden();
 await expect(shell.locator('[data-owner-security]')).toBeFocused();
 await form.locator('[name=name]').fill('Updated owner');
 expect(writes).toBe(1);
 for(const width of [320,375,390,430,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  const dimensions=await shell.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
  expect(dimensions.scroll,'Settings at '+width).toBeLessThanOrEqual(dimensions.width+2);
 }
 await page.screenshot({path:info.outputPath('student-visual-settings-desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:info.outputPath('student-visual-settings-mobile.png'),fullPage:true});
 expect(reads).not.toContain('/api/admin/deletion-requests');
 expect(reads).not.toContain('/api/admin/email-outbox');
 expect(reads).not.toContain('/api/admin/recovery');
 await page.locator('.notification-toggle').click();
 const popup=page.getByRole('dialog',{name:'Notifications'});
 await expect(popup).toBeVisible();
 await popup.getByText('Current work queues',{exact:true}).click();
 await popup.locator('[data-notification-queue=privacy_requests]').click();
 await expect(page).toHaveURL(/#\/admin\/students$/);
 const requests=page.locator('#studio-students .studio-student-privacy');
 await expect(requests).toHaveAttribute('open','');
 await expect(requests.getByText('No account closure requests.')).toBeVisible();
 expect(reads).toContain('/api/admin/deletion-requests');

});

test('Mobile Studio has fixed primary navigation and profile destinations',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  const data={'/api/me':{user:{id:900,role:'admin',name:'Owner'},features:{}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}},'/api/admin/overview':{counts:{users:0,pending_orders:0,paid_mentorships:0},users:[],orders:[],mentorships:[],courses:[],lessons:[]},'/api/payments/config':{enabled:false,currency:'USD'}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/admin/system');
 const nav=page.locator('#studioMobileNavigation');
 await expect(nav).toBeVisible();
 await expect(nav.locator('[data-studio-tab]')).toHaveCount(4);
 await expect(page.locator('.studio-mobile-nav-toggle')).toHaveCount(0);
 expect(await nav.evaluate(el=>getComputedStyle(el).position)).toBe('fixed');
 const bounds=await nav.boundingBox();expect(bounds.y+bounds.height).toBeCloseTo(832,0);expect(bounds.x).toBeGreaterThanOrEqual(12);expect(bounds.x+bounds.width).toBeLessThanOrEqual(378);
 await expect(nav.locator('.studio-brand')).toBeHidden();
 await expect(page.locator('.studio-topbar .studio-header-brand')).toBeVisible();
 expect(bounds.height).toBeLessThanOrEqual(66);
 for(const width of [320,430,768,850,851,1440]){
  await page.setViewportSize({width,height:844});
  if(width<=850){await expect(nav.locator('.studio-brand')).toBeHidden();await expect(page.locator('.studio-topbar .studio-header-brand')).toBeVisible();}
  else{await expect(nav.locator('.studio-brand')).toBeVisible();await expect(page.locator('.studio-topbar .studio-header-brand')).toBeHidden();}
 }
 await page.setViewportSize({width:390,height:844});
 await nav.locator('[data-studio-tab=overview]').click();
 await expect(page.locator('#studio-overview')).toBeVisible();
 await expect(nav.locator('[data-studio-tab=overview]')).toHaveAttribute('aria-current','page');
 await page.locator('.studio-profile-menu summary').click();
 await page.locator('[data-studio-profile-website]').click();
 await expect(page.locator('#studio-website')).toBeVisible();
 await page.locator('.studio-profile-menu summary').click();
 await page.locator('[data-studio-profile-settings]').click();
 await expect(page.locator('#studio-system')).toBeVisible();

 await expect(nav).toBeVisible();
 await expect(page.locator('.studio-breadcrumb')).toHaveCount(0);
 const name=page.locator('#studioGeneralForm [name=name]');
 await name.fill('Unsaved settings');
 page.once('dialog',dialog=>dialog.dismiss());
 await page.goBack(); 
 await expect(page).toHaveURL(/#\/admin\/system$/);
 await expect(name).toHaveValue('Unsaved settings');await expect(name).toBeFocused();
 page.once('dialog',dialog=>dialog.accept());
 await nav.locator('[data-studio-tab=overview]').click();
 await expect(page).toHaveURL(/#\/admin\/overview$/);
 await expect(page.locator('#studio-overview')).toBeVisible();
 await page.locator('.studio-profile-menu summary').click();
 await page.locator('[data-studio-profile-settings]').click();
 await expect(name).toHaveValue('Owner');

});

test('Quick lesson navigation protects unsaved draft and locks controls during pending create',async({page})=>{
 const course={id:1,title:'Fixture course',slug:'fixture-course',active:1,price:16000,guru_price:48000};
 let writes=0,release;const gate=new Promise(resolve=>{release=resolve});
 await page.route('**/api/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/admin/lessons'&&request.method()==='POST'){writes++;await gate;return route.fulfill({status:409,json:{error:'Fixture write rejected'}})}
  const data={'/api/me':{user:{id:900,role:'admin',name:'Owner'},features:{}},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}},'/api/admin/overview':{counts:{users:0,pending_orders:0,paid_mentorships:0},users:[],orders:[],mentorships:[],courses:[course],lessons:[]},'/api/admin/lesson-cover-preview':{image:null}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/admin/overview');
 await page.evaluate(()=>location.hash='#/admin/school');
 const add=page.locator('#studio-school [data-studio-add-lesson]');
 await add.click();
 const dialog=page.locator('#quickLessonDialog'),title=dialog.locator('[name=title]');
 await title.fill('Draft title');
 await dialog.locator('[name=video_url]').fill('https://example.test/video');
 page.once('dialog',d=>d.dismiss());
 await page.goBack();
 await expect(page).toHaveURL(/#\/admin\/school$/);await expect(dialog).toBeVisible();await expect(title).toHaveValue('Draft title');expect(writes).toBe(0);
 await dialog.locator('[name=free]').check();
 await dialog.locator('[type=submit]').click();
 try{
  await expect.poll(()=>writes).toBe(1);
  await expect(title).toBeDisabled();await expect(dialog.locator('[name=video_url]')).toBeDisabled();
  await page.evaluate(()=>location.hash='#/admin/overview');
  await expect(page).toHaveURL(/#\/admin\/school$/);await expect(dialog).toBeVisible();
 }finally{release()}
 await expect(title).toBeEnabled();await expect(title).toHaveValue('Draft title');await expect(dialog.locator('[name=price]')).toBeDisabled();
 page.once('dialog',d=>d.accept());
 await page.evaluate(()=>location.hash='#/admin/overview');
 await expect(dialog).toHaveCount(0);await expect(page.locator('#studio-overview')).toBeVisible();
 expect(writes).toBe(1);
});
