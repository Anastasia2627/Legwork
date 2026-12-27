import {test,expect} from '@playwright/test';
const routes=['overview','courses','school','homework','certificates','students','mentorship','business','payments','analytics','marketing','bundles','waitlist','website','system'];
async function fixture(page,{courses=[],lessons=[],extra={}}={}){
 await page.route('**/api/**',async route=>{
  const url=new URL(route.request().url()),path=url.pathname;
  const data={'/api/me':{user:{id:900,role:'admin',name:'Owner'},features:{}},'/api/account/notifications':{items:[]},'/api/courses':{courses},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}},'/api/admin/overview':{counts:{users:0,pending_orders:0,paid_mentorships:0},users:[],orders:[],mentorships:[],courses,lessons},'/api/payments/config':{enabled:false,currency:'USD'},'/api/admin/guru-terms':{courses:courses.map(c=>({...c,guru_students:0,days:180,revision:0}))},'/api/admin/sales/payments':{total:1,has_more:false,metrics:[{received_usd:1500,pending_usd:0}],rows:[{id:1,reference:'TEST-1',name:'Test learner',email:'fixture@example.invalid',usd_cents:1500,provider:'wayforpay',status:'approved',created_at:'2026-01-01'}]},'/api/admin/sales/orders':{total:0,has_more:false,metrics:{total:0,paid:0,pending:0,cancelled:0},rows:[]},'/api/admin/promos':{total:0,has_more:false,metrics:{total:0,active:0,redemptions:0,generated_sales:0},promos:[]},'/api/admin/studio/waitlist':{total:1,has_more:false,metrics:{total:1,active:1,withdrawn:0},rows:[{name:'Test learner',email:'fixture@example.invalid',purpose:'newsletter',consent_at:'2026-01-01',status:'active'}]},'/api/admin/mentorship-queue':{count:0,has_more:false,totals:{awaiting_payment:0,paid:0,answered:0},requests:[]},...extra};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Unavailable in isolated shell fixture'}});
 });
}
test('Studio mobile headers and route shell geometry at supported widths',async({page},info)=>{
 test.setTimeout(180000);await fixture(page);await page.setViewportSize({width:390,height:844});
 await page.goto('/#/admin/overview');await expect(page.locator('#studio-overview')).toBeVisible();
 for(const route of routes){
  await page.evaluate(r=>{location.hash='/admin/'+r},route);
  await expect(page.locator('#studio-'+route)).toBeVisible();
  for(const width of [320,360,375,390,412,430,768,1440]){
   await page.setViewportSize({width,height:900});
   const top=page.locator('.studio-topbar');await expect(top).toBeVisible();
   await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),{timeout:500,message:route+' at '+width}).toBeLessThanOrEqual(2);
   const measure=await page.evaluate(()=>({height:document.querySelector('.studio-topbar').getBoundingClientRect().height}));
   if(width<=768){expect(measure.height).toBeCloseTo(56,0);await expect(page.locator('.studio-breadcrumb')).toBeHidden()}
   if(['school','system'].includes(route)&&width===390){const title=page.locator('#studio-'+route+' > .admin-studio-group-title');await expect(title).toBeVisible();await expect(title).toHaveCSS('border-bottom-width','0px');await expect(title).toHaveCSS('font-size','30px');}
   if([320,360,390,430].includes(width))await page.screenshot({path:info.outputPath('studio-'+route+'-'+width+'.png'),fullPage:true,animations:'disabled'});
  }
 }
});
test('Payment filter sheet preserves real controls and compact metric layout',async({page})=>{
 await fixture(page);await page.setViewportSize({width:390,height:844});await page.goto('/#/admin/payments');
 const view=page.locator('#studioPaymentHeading.studio-commerce');await expect(view.locator('.studio-commerce-kpis[data-metric-count="2"]>div')).toHaveCount(2);
 await expect(view.locator('.studio-commerce-pager')).toHaveCount(0);
 const filter=view.locator('.studio-filter-trigger');await expect(filter).toBeVisible();await filter.click();
 const sheet=view.locator('.studio-filter-sheet');await expect(sheet).toBeVisible();await sheet.locator('select[name=sort]').selectOption('oldest');await sheet.locator('.studio-filter-done').click();
 await expect(sheet).toBeHidden();await filter.click();await expect(sheet.locator('select[name=sort]')).toHaveValue('oldest');await sheet.locator('.studio-filter-close').click();
});

test('Account menu rows never overlap and owner returns to Studio without signing out',async({page},info)=>{
 await fixture(page);await page.setViewportSize({width:390,height:844});await page.goto('/#/admin/overview');
 const menu=page.locator('.studio-profile-menu'),summary=menu.locator('summary');await expect(summary).toBeVisible();
 for(const width of [320,360,390,430,768,1440]){
  await page.setViewportSize({width,height:844});await summary.click();await expect(menu.locator('.studio-profile-popover')).toBeVisible();
  const rows=await menu.locator('.studio-profile-popover > :is(button,a,label):visible').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height}}));
  expect(rows.length).toBeGreaterThanOrEqual(3);for(let i=0;i<rows.length;i++){expect(rows[i].height).toBeGreaterThanOrEqual(40);expect(rows[i].left).toBeGreaterThanOrEqual(0);expect(rows[i].right).toBeLessThanOrEqual(width+1);if(i)expect(rows[i].top).toBeGreaterThanOrEqual(rows[i-1].bottom-1)}
  if(width===390)await page.screenshot({path:info.outputPath('studio-account-menu-390.png'),animations:'disabled'});
  await page.keyboard.press('Escape');await expect(menu).not.toHaveAttribute('open','');
 }
 await expect(page.locator('.studio-website-shortcut')).toBeVisible();await page.locator('.studio-website-shortcut').click();await expect(page).toHaveURL(/#\/$/);await expect(page.locator('#accountLink')).toHaveAttribute('href','#/account?preview=student&tab=overview');await page.locator('#accountLink').click();await expect(page.locator('.student-preview-notice')).toBeVisible();await page.locator('.student-topbar a[href="#/admin/overview"]').click();await expect(page.locator('.studio-topbar')).toBeVisible();
});

test('Four primary workspaces retain old deep links and contextual views',async({page},info)=>{
 await fixture(page);await page.setViewportSize({width:1440,height:900});await page.goto('/#/admin/overview');
 const nav=page.locator('.studio-nav-items');
 await expect(nav.locator(':scope > button[data-studio-tab]')).toHaveCount(4);
 await expect(nav.locator('.studio-nav-family')).toHaveCount(0);
 await nav.locator('[data-studio-tab="school"]').click();
 await expect(page.locator('#studio-school')).toBeVisible();
 await page.locator('#studio-school [data-studio-view="courses"]').click();
 await expect(page.locator('#studio-courses')).toBeVisible();
 await page.locator('#studio-courses [data-studio-view="school"]').click();
 await expect(page.locator('#studio-school')).toBeVisible();
 await expect(nav.locator('[data-studio-tab="school"]')).toHaveAttribute('aria-current','page');
 await page.locator('#studio-school [data-studio-view="bundles"]').click();
 await expect(page).toHaveURL(/#\/admin\/bundles$/);
 await page.goto('/#/admin/marketing');await expect(page.locator('#studio-marketing')).toBeVisible();await expect(nav.locator('[data-studio-tab="business"]')).toHaveAttribute('aria-current','page');
 await page.goto('/#/admin/waitlist');await expect(page.locator('#studio-waitlist')).toBeVisible();await expect(nav.locator('[aria-current=page]')).toHaveCount(0);
 await page.goto('/#/admin/payments');await expect(page.locator('#studio-payments')).toBeVisible();
 await expect(nav.locator('[data-studio-tab="business"]')).toHaveAttribute('aria-current','page');
 await page.locator('.studio-profile-menu summary').click();await page.locator('[data-studio-profile-settings]').click();
 const settings=page.locator('#studio-system');
 await expect(settings.locator('.studio-settings-tabs')).toHaveCount(0);
 await expect(settings.locator('#studioGeneralForm')).toBeVisible();
 await expect(settings.locator('[data-owner-settings="services"]')).toHaveCount(0);
 await expect(settings.locator('[data-owner-settings="mfa"] summary')).toBeVisible();
 await page.setViewportSize({width:390,height:844});
 await expect(nav).toBeVisible();await expect(nav.locator(':scope > button[data-studio-tab]')).toHaveCount(4);
 await page.screenshot({path:info.outputPath('studio-four-workspaces-390.png'),animations:'disabled'});
 await nav.locator('[data-studio-tab="students"]').click();
 await expect(page.locator('#studio-students')).toBeVisible();
 await expect(page.locator('#studio-students .studio-space-tabs > button')).toHaveCount(4);
});

test('Catalog keeps secondary lesson tools collapsed until needed',async({page})=>{
 await fixture(page);await page.goto('/#/admin/school');
 const section=page.locator('#studio-school');
 await expect(section).toBeVisible();
 const bulk=section.locator('.studio-bulk-tools');
 await expect(bulk).toHaveCount(1);
 await expect(bulk).not.toHaveAttribute('open','');
 await expect(bulk.locator('#adminLessonBulkForm')).toBeHidden();
 await bulk.locator(':scope > summary').click();
 await expect(bulk.locator('#adminLessonBulkForm')).toBeVisible();
 await page.goto('/#/admin/courses');
 await expect(page.locator('#studio-courses #adminCourseEditor')).toHaveCount(1);
 await expect(page.locator('#studio-courses [data-course-view]')).toHaveCount(0);
});

test('Waitlist uses one compact filter sheet with date ranges and no unnecessary pager',async({page})=>{
 await fixture(page);await page.setViewportSize({width:390,height:844});await page.goto('/#/admin/waitlist');
 const view=page.locator('#studioWaitlist');await expect(view.locator('.studio-commerce-table tbody tr')).toHaveCount(1);
 await expect(view.locator('.studio-commerce-pager')).toHaveCount(0);
 await expect(view.locator('.studio-commerce-kpis>div')).toHaveCount(2);
 await view.locator('.studio-filter-trigger').click();
 const sheet=view.locator('.studio-filter-sheet');await expect(sheet).toBeVisible();
 await sheet.locator('[name="from"]').fill('2026-01-01');await sheet.locator('[name="to"]').fill('2026-12-01');
 await sheet.locator('.studio-filter-done').click();await expect(sheet).toBeHidden();
 await view.locator('.studio-filter-trigger').click();
 await expect(sheet.locator('[name="from"]')).toHaveValue('2026-01-01');await expect(sheet.locator('[name="to"]')).toHaveValue('2026-12-01');
});

test('Mobile First filter changes require Apply and can be reset or dismissed',async({page},info)=>{
 await fixture(page);await page.setViewportSize({width:390,height:844});await page.goto('/#/admin/payments');
 const view=page.locator('#studioPaymentHeading'),trigger=view.locator('.studio-filter-trigger'),sheet=view.locator('.studio-filter-sheet');
 await trigger.click();await sheet.locator('[name="sort"]').selectOption('oldest');
 await sheet.locator('.studio-filter-close').click();await expect(sheet).toBeHidden();
 await trigger.click();await expect(sheet.locator('[name="sort"]')).toHaveValue('newest');
 await sheet.locator('[name="sort"]').selectOption('oldest');await sheet.locator('.studio-filter-done').click();
 await trigger.click();await expect(sheet.locator('[name="sort"]')).toHaveValue('oldest');
 await sheet.locator('.studio-filter-reset').click();await expect(sheet.locator('[name="sort"]')).toHaveValue('newest');
 await page.screenshot({path:info.outputPath('445-2353-filter-sheet-390.png'),animations:'disabled'});
 await sheet.locator('.studio-filter-done').click();
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});
  await expect(page.locator('.studio-topbar')).toBeVisible();
  const geom=await page.evaluate(()=>({header:document.querySelector('.studio-topbar').getBoundingClientRect().height,width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  expect(geom.header).toBeCloseTo(56,0);expect(geom.scroll).toBeLessThanOrEqual(geom.width+1);
  await page.screenshot({path:info.outputPath('445-1290-payments-'+width+'.png'),fullPage:true,animations:'disabled'});
 }
});

test('Single program opens lesson catalog directly and exposes program settings without selecting a course',async({page},info)=>{
 const courses=[{id:1,slug:'legwork-lab',title:'Legwork Lab',description:'',active:1,price:16000,guru_price:22000}];
 await fixture(page,{courses});await page.setViewportSize({width:390,height:844});
 await page.goto('/#/admin/content');
 await expect(page.locator('#studio-school')).toBeVisible();
 await expect(page.locator('#adminLessonCourse')).toBeHidden();
 await expect(page.locator('#adminLessonNoResults')).toContainText('No lessons yet. Add your first lesson.');
 await expect(page.locator('#adminLessonClearFilters')).toBeHidden();
 await page.locator('[data-studio-add-lesson]').click();
 const dialog=page.locator('#quickLessonDialog');
 await expect(dialog).toBeVisible();await expect(dialog.locator('[name=course_id]')).toHaveValue('1');await expect(dialog.locator('[name=course_id]')).toBeHidden();
 await dialog.locator('[data-cancel-quick-lesson]').click();
 await page.locator('#studio-school [data-studio-view="courses"]').click();
 await expect(page.locator('#admin-course-detail-1 form[data-course-edit]')).toBeVisible();
 await expect(page.locator('#admin-course-detail-1 > summary')).toBeHidden();
 await expect(page.locator('[data-studio-add-course]')).toBeHidden();
 await page.screenshot({path:info.outputPath('program-settings-390.png'),fullPage:true,animations:'disabled'});
});

test('Lesson editor loads videos, homework and private PDFs only for the selected lesson',async({page},info)=>{
 const courses=[{id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Course',active:1,price:16000,guru_price:22000}];
 const base={course_id:1,category:'Legwork',kind:'Tutorial',level:'Beginner',duration:12,price:1500,published:0,free:0,video_url:'',cover_url:'',teacher:'Teacher'};
 const lessons=[{...base,id:11,title:'First lesson',sort_order:1},{...base,id:22,title:'Second lesson',sort_order:2}];
 const content={revision:1,group:'tutorial',intro:'',intro_videos:[],preparation:[],preparation_notes:'',tutorials:[],tutorial_notes:'',homework:'Practice the second lesson',examples:[],closing:'',closing_videos:[]};
 const calls=[];page.on('request',request=>calls.push(new URL(request.url()).pathname));
 await fixture(page,{courses,lessons,extra:{'/api/admin/lessons/22/content':{content},'/api/admin/lessons/22/public-preview':{revision:0,url:''},'/api/learning/22/materials':{materials:[{id:77,title:'Second lesson checklist',bytes:1024}]}}});
 await page.setViewportSize({width:390,height:844});await page.goto('/#/admin/content');
 const school=page.locator('#studio-school'),row=school.locator('#admin-lesson-detail-22');
 await expect(row).toBeVisible();
 await expect(school.locator('.admin-edit-lesson [data-lesson-section="content"] .admin-lesson-content')).toHaveCount(2);
 expect(calls.filter(p=>/\/api\/admin\/lessons\/\d+\/content$|\/api\/learning\/\d+\/materials$/.test(p))).toEqual([]);
 await row.locator(':scope > summary .admin-lesson-summary-title').click();
 await expect(row.locator('form[data-lesson-full]')).toBeVisible();
 await row.locator('[data-lesson-section="content"] > summary').click();
 await expect(row.locator('textarea[name="homework"]')).toHaveValue(content.homework);
 await expect(row.getByRole('combobox',{name:'Choose a lesson'})).toBeHidden();
 await row.locator('[data-lesson-section="materials"] > summary').click();
 await expect(row.getByText('Second lesson checklist')).toBeVisible();
 await expect(row.locator('form[data-lesson-material]')).toBeVisible();
 expect(calls).toContain('/api/admin/lessons/22/content');
 expect(calls).toContain('/api/learning/22/materials');
 expect(calls).not.toContain('/api/admin/lessons/11/content');
 expect(calls).not.toContain('/api/learning/11/materials');
 await expect(school.locator(':scope > .studio-catalog-optional [data-lesson-section] .admin-lesson-content')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('unified-lesson-editor-390.png'),fullPage:true,animations:'disabled'});
});

test('Lesson tools fit on mobile, preserve edit access and only show selection in bulk mode',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 const courses=[{id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Course',active:1,price:16000,guru_price:36000}];
 const base={course_id:1,category:'Legwork',kind:'Tutorial',level:'Beginner',duration:12,price:1500,published:1,free:0,video_url:'',cover_url:'',teacher:'Teacher'};
 await fixture(page,{courses,lessons:[{...base,id:11,title:'Long lesson title without losing the status',video_ready:true},{...base,id:22,title:'Warm-up',video_ready:false}]});
 await page.setViewportSize({width:320,height:800});await page.goto('/#/admin/content');
 const section=page.locator('#studio-school'),search=section.getByRole('searchbox',{name:'Search lessons'}),filter=section.getByRole('combobox',{name:'Filter'}),row=section.locator('#admin-lesson-detail-11'),bulk=section.locator('.studio-bulk-tools'),check=row.locator('.admin-bulk-lesson-check');
 await expect(search).toBeVisible();await expect(check).toBeHidden();
 for(const width of [320,390,430,1440]){
  await page.setViewportSize({width,height:800});
  const searchBounds=await search.boundingBox(),filterBounds=await filter.boundingBox();
  if(width<=600){expect(filterBounds.y).toBeGreaterThanOrEqual(searchBounds.y+searchBounds.height);expect(filterBounds.width).toBeCloseTo(searchBounds.width,0);}
  else expect(searchBounds.y).toBeCloseTo(filterBounds.y,0);
  expect(await section.evaluate(el=>Math.max(el.scrollWidth-el.clientWidth,document.documentElement.scrollWidth-document.documentElement.clientWidth))).toBeLessThanOrEqual(1);
  const tabs=section.locator('.studio-space-tabs');expect(await tabs.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 }
 await filter.selectOption('missing-video');await expect(row).toBeHidden();
 await search.fill('xyz');await expect(section.locator('#adminLessonNoResults')).toBeVisible();
 await section.getByRole('button',{name:'Clear search and filters'}).click();await expect(search).toBeFocused();
 await expect(filter).toHaveValue('all');await expect(row).toBeVisible();
 await bulk.locator('summary').first().click();await expect(check).toBeVisible();await check.check();
 await bulk.locator('summary').first().click();await expect(check).toBeHidden();await expect(check).not.toBeChecked();
 await row.locator('summary .admin-lesson-summary-title').click();await expect(row.locator('form[data-lesson-full]')).toBeVisible();
});

test('Program form groups USD prices, hides secondary controls and saves exact cents',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 const courses=[{id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Course',active:1,price:16000,guru_price:36000}];
 await fixture(page,{courses});
 let saved;await page.route('**/api/admin/courses/1',async route=>{
  if(route.request().method()!=='PATCH')return route.fallback();
  saved=route.request().postDataJSON();Object.assign(courses[0],saved);await route.fulfill({json:{ok:true}});
 });
 await page.setViewportSize({width:320,height:800});await page.goto('/#/admin/courses');
 const section=page.locator('#studio-courses'),card=section.locator('#admin-course-detail-1'),form=card.locator('form[data-course-edit]');
 await expect(form.getByRole('heading',{name:'Course details'})).toBeVisible();
 await expect(form.getByRole('link',{name:'View public page'}).locator('svg')).toBeVisible();
 const guru=section.locator('.studio-program-guru');await expect(guru.locator('[name=days]')).toBeHidden();
 await guru.getByText('Guru terms',{exact:true}).click();await expect(guru.locator('[name=days]')).toHaveValue('180');
 await expect(form.locator('input[name=slug]')).toBeHidden();await expect(card.locator('[data-archive-course]')).toBeHidden();
 await expect(form.getByLabel('Independent')).toHaveValue('160');await expect(form.getByLabel('Guru')).toHaveValue('360');
 await form.locator('summary').filter({hasText:'Page address'}).click();await expect(form.locator('input[name=slug]')).toHaveValue('legwork-lab');
 await card.getByText('Manage availability',{exact:true}).click();await expect(card.locator('[data-archive-course]')).toBeVisible();
 await form.getByLabel('Independent').fill('159.99');await form.getByRole('button',{name:'Save changes'}).click();
 await expect.poll(()=>saved?.price).toBe(15999);expect(saved.guru_price).toBe(36000);expect(saved.slug).toBe('legwork-lab');
 await expect(form.getByLabel('Independent')).toHaveValue('159.99');
 expect(await section.evaluate(el=>Math.max(el.scrollWidth-el.clientWidth,document.documentElement.scrollWidth-document.documentElement.clientWidth))).toBeLessThanOrEqual(1);
});

for(const lang of ['en','es']){
 test('Studio education and sales destinations are all visible on narrow phones ('+lang+')',async({page})=>{
  await fixture(page);
  await page.setViewportSize({width:320,height:720});
  await page.addInitScript(value=>localStorage.setItem('legwork_lang',value),lang);
  for(const group of ['students','business']){
   await page.goto('/#/admin/'+group);
   const tabs=page.locator('#studio-'+group+'>.studio-space-tabs');
   await expect(tabs).toBeVisible();
   await expect(page.locator('html')).toHaveAttribute('lang',lang);
   const fits=await tabs.locator('button').evaluateAll((buttons,group)=>{
    const nav=buttons[0].parentElement.getBoundingClientRect();
    return buttons.length===(group==='students'?4:3)&&buttons.every(button=>{
     const box=button.getBoundingClientRect();
     return box.width>0&&box.height>=44&&box.left>=nav.left-1&&box.right<=nav.right+1;
    });
   },group);
   expect(fits,group+' / '+lang).toBe(true);
  }
 });
}

test('Studio secondary navigation retains keyboard focus in the active view',async({page})=>{
 await fixture(page);
 await page.setViewportSize({width:320,height:720});
 await page.goto('/#/admin/business');
 const start=page.locator('#studio-business [data-studio-view="payments"]');
 await start.focus();
 await page.keyboard.press('Enter');
 await expect(page).toHaveURL(/#\/admin\/payments$/);
 const current=page.locator('#studio-payments [data-studio-view="payments"]');
 await expect(current).toHaveAttribute('aria-current','page');
 await expect(current).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(page.locator('#studio-payments [data-studio-view="marketing"]')).toBeFocused();
});


test('Studio uses student cabinet colors and readable primary navigation',async({page})=>{
 await fixture(page);
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/#/admin/overview');
 const nav=page.locator('.studio-nav-items > button[aria-current=page]');
 await expect(nav).toBeVisible();
 await expect(nav).toHaveCSS('background-color','rgb(252, 233, 239)');
 await expect(nav).toHaveCSS('color','rgb(207, 0, 60)');
 await expect(nav).toHaveCSS('box-shadow','none');
 await expect(nav).toHaveCSS('font-size','14px');
 await expect(page.locator('#studio-overview .studio-kpis')).toHaveCSS('border-top-width','0px');
 await page.setViewportSize({width:320,height:844});
 await expect(page.locator('.studio-mobile-nav-toggle')).toHaveCount(0);
 
 await expect(nav).toBeVisible();
 expect((await nav.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await expect(nav).toHaveCSS('background-color','rgb(32, 33, 36)');
 await expect(nav).toHaveCSS('color','rgb(255, 255, 255)');
 await expect(nav).toHaveAttribute('aria-current','page');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(322);
});

test('Student directory keeps all selected data and actions readable on narrow phones',async({page},info)=>{
 const courses=[{id:1,slug:'legwork-lab',title:'Legwork Lab',active:1,price:16000,guru_price:36000}];
 const student={id:42,name:'Example student with a long name',email:'long-student-address@example.invalid',courses:1,course_title:'Legwork Lab',accessible_total:10,accessible_completed:4,active:true,last_active:'2026-12-15'};
 await fixture(page,{courses,extra:{'/api/admin/students':{total:1,students:[student],has_more:false,metrics:{total_students:1,active_students:1,average_progress:40}},'/api/admin/students/42':{profile:student,sessions:0,courses:[],lessons:[],orders:[],certificates:[],note:{note:'',revision:0}}}});
 await page.setViewportSize({width:390,height:844});await page.goto('/#/admin/students');
 const dir=page.locator('[data-student-directory]'),row=dir.locator('[data-row-student="42"]'),wrap=dir.locator('.studio-table-wrap');
 await expect(row).toBeVisible();await expect(row.getByRole('button',{name:/Open student/})).toBeVisible();
 for(const width of [320,360,390,430,768,850,1024,1440]){
  await page.setViewportSize({width,height:844});
  if(width<=850){await expect(row).toHaveCSS('display','grid');await expect(row.locator('.studio-list-fact-label')).toHaveCount(4);await expect(row.locator('.studio-list-fact-label').first()).toBeVisible();await expect.poll(()=>wrap.evaluate(el=>el.scrollWidth-el.clientWidth),{timeout:1000}).toBeLessThanOrEqual(1);}
  else{await expect(row).toHaveCSS('display','table-row');await expect(row.locator('.studio-list-fact-label').first()).toBeHidden();}
  await expect(row.getByText(student.email,{exact:true})).toBeVisible();await expect(row.getByText('40%',{exact:true})).toBeVisible();
 }
 await page.setViewportSize({width:320,height:844});const menu=row.locator('.studio-student-menu');await menu.locator('summary').click();await expect(row.getByRole('button',{name:'View profile'})).toBeVisible();
 const box=await menu.locator('.studio-student-menu-actions').boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(320);
 await row.getByRole('button',{name:'View profile'}).click();await expect(dir.locator('dialog')).toBeVisible();await dir.locator('[data-drawer-close]').click();await expect(dir.locator('dialog')).toBeHidden();
 await page.setViewportSize({width:390,height:844});if(await menu.getAttribute('open')!==null)await menu.locator('summary').click();
 await page.screenshot({path:info.outputPath('students-responsive-390.png'),fullPage:true,animations:'disabled'});
});

test('Waitlist uses the same mobile row layout and keeps consent controls available',async({page},info)=>{
 await fixture(page,{extra:{'/api/admin/studio/waitlist':{total:1,has_more:false,metrics:{total:1,active:1,withdrawn:0},rows:[{name:'Example subscriber',email:'longer-subscriber-address@example.invalid',purpose:'newsletter',consent_at:'2026-12-15',status:'active'}]}}});
 await page.setViewportSize({width:390,height:844});await page.goto('/#/admin/waitlist');
 const view=page.locator('#studioWaitlist'),wrap=view.locator('.studio-table-wrap'),row=wrap.locator('tbody>tr');
 await expect(row).toBeVisible();
 for(const width of [320,360,390,430,768,850,1024,1440]){
  await page.setViewportSize({width,height:844});
  if(width<=850){await expect(row).toHaveCSS('display','grid');await expect(row.locator('.studio-list-fact-label').first()).toBeVisible();await expect.poll(()=>wrap.evaluate(el=>el.scrollWidth-el.clientWidth),{timeout:1000}).toBeLessThanOrEqual(1);}
  else {await expect(row).toHaveCSS('display','table-row');await expect(row.locator('.studio-list-fact-label').first()).toBeHidden();}
  await expect(row.getByText('longer-subscriber-address@example.invalid',{exact:true})).toBeVisible();
  await expect(row.getByText('Consent recorded',{exact:true})).toBeVisible();
 }
 await page.setViewportSize({width:320,height:844});const menu=row.locator('.studio-commerce-menu');await menu.locator('summary').click();
 await expect(menu.getByRole('button',{name:'Copy email'})).toBeVisible();await expect(menu.getByRole('button',{name:'Withdraw consent'})).toBeVisible();
 const box=await menu.locator(':scope > div').boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(320);
 await menu.locator('summary').click();await page.setViewportSize({width:390,height:844});await page.screenshot({path:info.outputPath('waitlist-mobile-390.png'),fullPage:true,animations:'disabled'});
});

test('Student profile actions and tabs remain fully usable at narrow widths',async({page},info)=>{
 const student={id:42,name:'Example student with a long name',email:'extra-long-student-address@example.invalid',courses:1,active:true};
 await fixture(page,{extra:{'/api/admin/students':{total:1,students:[student],has_more:false,metrics:{}},'/api/admin/students/42':{profile:student,courses:[],lessons:[],orders:[],certificates:[],note:{note:'',revision:0}}}});
 await page.setViewportSize({width:320,height:740});await page.goto('/#/admin/students');
 const dir=page.locator('[data-student-directory]'),drawer=dir.locator('dialog.studio-student-drawer');
 await dir.getByRole('button',{name:/Open student/}).click();
 await expect(drawer.getByText(student.email,{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('student-profile-320.png'),animations:'disabled'});
 const copy=drawer.getByRole('button',{name:'Copy email'});
 await expect(copy).toBeVisible({timeout:1500});
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>document.body.dataset.fixtureClipboard=value}}));
 await copy.click();
 await expect(page.locator('body')).toHaveAttribute('data-fixture-clipboard',student.email);
 for(const width of [320,360,390,430,768,1440]){
  await page.setViewportSize({width,height:740});
  for(const control of await drawer.locator('.studio-profile-actions > :is(a,button),[data-profile-tab],[data-drawer-close]').all()){
   const box=await control.boundingBox();const label=await control.getAttribute('aria-label')||await control.textContent();expect(box.width,label+' at '+width).toBeGreaterThanOrEqual(44);expect(box.height,label+' at '+width).toBeGreaterThanOrEqual(44);
   expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width+1);
  }
 }
 await drawer.getByRole('button',{name:'Learning & access'}).click();
 await expect(drawer.getByRole('button',{name:'Learning & access'})).toHaveAttribute('aria-pressed','true');
 await drawer.getByRole('button',{name:'Payments'}).click();
 await expect(drawer.getByRole('button',{name:'Payments'})).toHaveAttribute('aria-pressed','true');
 await drawer.locator('[data-edit-profile]').click();
 await expect(dir.locator('.studio-student-modal')).toBeVisible();
 await dir.locator('.studio-student-modal [data-cancel]').first().click();
 await drawer.locator('[data-drawer-close]').click();
 await expect(drawer).toBeHidden();
});

test('Homework and mentorship queues fit narrow phones without losing review actions',async({page},info)=>{
 const student={name:'Example student with a long name',email:'extra-long-test-address@example.invalid'};
 const homework={...student,user_id:42,lesson_id:11,course:'Legwork Lab',lesson:'Long lesson title for the review queue',submitted_at:'2026-12-15T10:00:00Z',review_status:'pending',homework_url:'/api/learning/homework-files/42/11/download',assignment:'Practice the sequence'};
 const mentor={...student,id:51,package:'Deep',created_at:'2026-12-15T10:00:00Z',status:'paid',order_status:'approved',quoted_price_cents:10000};
 await fixture(page,{extra:{'/api/admin/homework':{count:1,homework:[homework],totals:{pending:1},has_more:false},'/api/admin/mentorship-queue':{count:1,requests:[mentor],totals:{paid:1},has_more:false},'/api/admin/mentorships/51/draft':{draft:{revision:0,feedback:'',recommendations:[]}}}});
 for(const [route,action,detail,back] of [['homework','Review','Assignment','All submissions'],['mentorship','View details','Teacher feedback','All requests']]){
  await page.setViewportSize({width:320,height:740});await page.goto('/#/admin/'+route);
  const panel=page.locator('#studio-'+route),wrap=panel.locator('.studio-table-wrap'),row=wrap.locator('tbody>tr');
  await expect(row).toBeVisible();await expect(row.getByText(student.email,{exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath(route+'-320.png'),animations:'disabled'});
  for(const width of [320,360,390,430,768,850,1024,1440]){
   await page.setViewportSize({width,height:740});
   if(width<=850){await expect(row).toHaveCSS('display','grid');await expect.poll(()=>wrap.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);await expect(row.locator('.studio-list-fact-label').first()).toBeVisible();const identity=await row.getByText(student.email,{exact:true}).boundingBox();const fact=await row.locator('.studio-list-fact-label').first().boundingBox();expect(fact.y).toBeGreaterThanOrEqual(identity.y+identity.height);}
   else {await expect(row).toHaveCSS('display','table-row');await expect(row.locator('.studio-list-fact-label').first()).toBeHidden();}
   await expect(row.getByRole('button',{name:action,exact:true})).toBeVisible();
  }
  await page.setViewportSize({width:320,height:740});
  await row.getByRole('button',{name:action,exact:true}).click();
  await expect(panel.getByText(detail,{exact:true})).toBeVisible();
  await expect(panel.locator('.studio-mentor-editor')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
  await panel.getByRole('button',{name:back,exact:true}).click();await expect(row).toBeVisible();
 }
});

for(const lang of ['en','es'])for(const courseCount of [1,3])test('Student directory popovers stay within viewport and close focused disclosure with Escape / '+lang+' / '+courseCount+' courses',async({page})=>{
 test.setTimeout(60000);
 const courses=Array.from({length:courseCount},(_,i)=>({id:i+1,slug:i?'fixture-'+i:'legwork-lab',title:i?'Fixture course '+i:'Legwork Lab',active:1,price:16000,guru_price:36000}));
 const student={id:42,name:'Example student with a long name',email:'long-student-address@example.invalid',courses:1,course_title:'Legwork Lab',accessible_total:10,accessible_completed:4,active:true,last_active:'2026-12-15'};
 const writes=[],exports=[],queries=[];
 await page.addInitScript(l=>localStorage.setItem('legwork_lang',l),lang);
 page.on('request',r=>{const url=new URL(r.url());if(!url.pathname.startsWith('/api/'))return;if(r.method()!=='GET')writes.push(url.pathname);if(url.pathname==='/api/admin/students'){queries.push(url.searchParams.get('verified'));if(url.searchParams.has('export'))exports.push(url.href)}});
 await fixture(page,{courses,extra:{'/api/admin/students':{total:1,students:[student],has_more:false,metrics:{total_students:1,active_students:1,average_progress:40}}}});
 await page.goto('/#/admin/students');
 await expect(page.locator('html')).toHaveAttribute('lang',lang);
 const dir=page.locator('[data-student-directory]');
 await expect(dir.locator('[data-row-student="42"]')).toBeVisible();
 const filter=dir.locator('.studio-student-filter-popover'),columns=dir.locator('details[data-columns]'),actions=dir.locator('.studio-student-menu').first();
 const panels=[[filter,'select'],[columns,'input[type=checkbox]'],[actions,'button']];
 for(const width of [320,360,390,768,1440]){
  await page.setViewportSize({width,height:844});
  for(const [popover,focusable] of panels){
   const summary=popover.locator('summary'),body=popover.locator(':scope > div'),first=body.locator(focusable).first();
   await summary.focus();await page.keyboard.press('Enter');await expect(popover).toHaveAttribute('open','');await expect(body).toBeVisible();
   await body.scrollIntoViewIfNeeded();
   const rect=await body.evaluate(el=>{const b=el.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,w:b.width,h:b.height}});
   expect(rect.left,lang+' '+width+' '+focusable+' left').toBeGreaterThanOrEqual(0);
   expect(rect.right,lang+' '+width+' '+focusable+' right').toBeLessThanOrEqual(width+1);
   expect(rect.w,focusable+' panel width').toBeGreaterThanOrEqual(focusable==='select'?230:focusable==='input[type=checkbox]'?140:44);
   expect(rect.top).toBeGreaterThanOrEqual(-1);
   expect(rect.bottom).toBeLessThanOrEqual(845);
   await summary.focus();await page.keyboard.press('Tab');await expect(first).toBeFocused();
   await page.keyboard.press('Escape');await expect(popover).not.toHaveAttribute('open','');await expect(summary).toBeFocused();
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 // Opening a peer via the keyboard dismisses the previous panel, preventing overlap.
 await filter.locator('summary').focus();await page.keyboard.press('Enter');await expect(filter).toHaveAttribute('open','');
 await columns.locator('summary').focus();await page.keyboard.press('Enter');
 await expect(columns).toHaveAttribute('open','');await expect(filter).not.toHaveAttribute('open','');
 await actions.locator('summary').focus();await page.keyboard.press('Enter');
 await expect(actions).toHaveAttribute('open','');await expect(columns).not.toHaveAttribute('open','');
 await page.keyboard.press('Tab');await page.keyboard.press('Escape');
 await expect(actions).not.toHaveAttribute('open','');await expect(actions.locator('summary')).toBeFocused();
 await filter.locator('summary').focus();await page.keyboard.press('Enter');
 const verified=filter.locator('[name=verified]');
 await verified.selectOption('yes');
 await expect.poll(()=>queries.at(-1)).toBe('yes');
 // Mouse-opened peers also retire without clearing already-applied values.
 await columns.locator('summary').click();
 await expect(columns).toHaveAttribute('open','');await expect(filter).not.toHaveAttribute('open','');
 await filter.locator('summary').click();
 await expect(filter).toHaveAttribute('open','');await expect(columns).not.toHaveAttribute('open','');
 await expect(verified).toHaveValue('yes');
 await verified.focus();await page.keyboard.press('Escape');
 await expect(filter).not.toHaveAttribute('open','');await expect(filter.locator('summary')).toBeFocused();
 await page.keyboard.press('Enter');await expect(verified).toHaveValue('yes');
 await page.keyboard.press('Escape');
 await columns.locator('summary').focus();await page.keyboard.press('Enter');
 const checkbox=columns.locator('[data-column=progress]');await checkbox.focus();await page.keyboard.press('Space');await expect(checkbox).not.toBeChecked();
 await page.keyboard.press('Escape');await expect(columns.locator('summary')).toBeFocused();
 await page.keyboard.press('Enter');await expect(checkbox).not.toBeChecked();await page.keyboard.press('Escape');
 expect(writes).toEqual([]);expect(exports).toEqual([]);
});
