import {selectStudioNav,openStudioNav} from './helpers/studio-nav.js';
import {test,expect} from '@playwright/test';

test('Admin filters structured lessons and saves one public media field without resetting other editors',async({page},info)=>{
 const course=(id,title)=>({id,title,slug:'course-'+id,description:'Test course',active:1,price:16000,guru_price:36000});
 const courses=[course(701,'First program'),course(702,'Second program')];
 const lesson=(id,course_id,title,structured_video_count)=>({id,course_id,title,structured_video_count,category:'Legwork',kind:'Element',level:'Beginner',duration:10,price:1500,sort_order:1,published:1,video_url:'',cover_url:'',tags:'',focus:'',equipment:'Pole',teacher:'Test coach',free:0});
 const lessons=[lesson(711,701,'Structured class',2),lesson(712,702,'Unfilled class',0)];
 const slot={key:'school_contact',label:'School contact',type:'link',url:'',alt:'',credit:'',source_url:''};
 let writes=0;
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const data={
   '/api/me':{user:{id:900,role:'admin',name:'Test staff'}},
   '/api/courses':{courses},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},
   '/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},
   '/api/admin/overview':{users:[],orders:[],mentorships:[],courses,lessons},
   '/api/admin/media':{slots:[slot]},'/api/admin/search':{students:[],courses:[],lessons:[{id:712,title:'Unfilled class',published:1,course:'Second program'}],orders:[]}
  };
  if(path==='/api/admin/media/school_contact'&&route.request().method()==='PATCH'){
   writes++;const body=route.request().postDataJSON();Object.assign(slot,body);
   return route.fulfill({json:{ok:true,slot:slot.key,asset:body.url?{...body,type:'link'}:null}});
  }
  if(Object.hasOwn(data,path))return route.fulfill({json:data[path]});
  return route.fulfill({status:503,json:{error:'Unavailable in isolated UI fixture'}});
 });
 await page.goto('/#/admin/school');
 await expect(page.locator('#adminMount')).toBeVisible();
 await selectStudioNav(page,'[data-studio-tab="school"]');
 await expect(page.locator('#adminLessonCourse')).toBeVisible();
 await page.locator('#adminLessonCourse').selectOption('701');
 await expect(page.locator('#adminLessonList .admin-edit-lesson:visible')).toHaveCount(1);
 await expect(page.locator('#admin-lesson-detail-711')).toHaveAttribute('data-has-video','1');
 await expect(page.locator('#admin-lesson-detail-711 > summary')).toContainText('Published');
 await expect(page.locator('#admin-lesson-detail-711 > summary')).not.toContainText('Missing video');
 await page.locator('#adminLessonStatus').selectOption('missing-video');
 await expect(page.locator('#adminLessonList .admin-edit-lesson:visible')).toHaveCount(0);
 await page.locator('#adminLessonStatus').selectOption('all');
 await page.locator('#admin-lesson-detail-711 > summary').click();
 await page.locator('#admin-lesson-detail-711 [name="title"]').fill('Unsaved working title');
 
 page.once('dialog',dialog=>dialog.accept());
 await selectStudioNav(page,'[data-studio-tab="website"]');
 await expect(page.locator('[data-website-select]')).toBeAttached();
 if(await page.locator('[data-website-select]').isVisible())await page.locator('[data-website-select]').selectOption('media');else await page.locator('[data-website-tab="media"]').click();
 const form=page.locator('[data-media-slot="school_contact"]'),mediaRow=form.locator('xpath=..');
 await expect(form).toBeAttached();
 await mediaRow.locator(':scope > summary').click();
 await expect(mediaRow).toHaveJSProperty('open',true);
 await form.locator('[name="url"]').fill('https://example.org/contact');
 await form.locator('button[type="submit"]').click();
 await expect(form.locator('.media-save-result')).toHaveText('Saved');
 // The gallery editor is an intentional foreground drawer. Close it through
 // its real control before navigating, rather than clicking behind the drawer.
 const closeMedia=form.locator('.website-media-drawer-head').getByRole('button',{name:'Close',exact:true});
 await expect(closeMedia).toBeVisible();
 await expect(closeMedia).toBeEnabled();
 await closeMedia.click();
 await expect(mediaRow).toHaveJSProperty('open',false);
 await expect(form).toBeHidden();
 await expect(form.locator('.media-save-result')).toHaveText('Saved');
 expect(writes).toBe(1);
 const attachNavGeometry=async(name)=>{
  try{await info.attach(name,{contentType:'application/json',body:JSON.stringify(await page.evaluate(()=>{
   const identify=el=>el?{tag:el.tagName,id:el.id,classes:el.getAttribute('class')||''}:null;
   const describe=el=>{if(!el)return null;const rect=el.getBoundingClientRect(),style=getComputedStyle(el);return {...identify(el),rect:rect.toJSON(),position:style.position,zIndex:style.zIndex,display:style.display}};
   const target=document.querySelector('.studio-nav-items [data-studio-tab="school"]'),rect=target?.getBoundingClientRect(),visual=window.visualViewport;
   const left=visual?.offsetLeft||0,top=visual?.offsetTop||0,width=visual?.width||innerWidth,height=visual?.height||innerHeight;
   const cx=rect?Math.max(left,rect.left):0,cy=rect?Math.max(top,rect.top):0,ex=rect?Math.min(left+width,rect.right):0,ey=rect?Math.min(top+height,rect.bottom):0;
   const hit=cx<ex&&cy<ey?document.elementsFromPoint((cx+ex)/2,(cy+ey)/2).slice(0,5).map(identify):[];
   const root=document.documentElement,style=getComputedStyle(root);
   return {layout:{width:innerWidth,height:innerHeight,scrollX,scrollY,clientWidth:root.clientWidth,clientHeight:root.clientHeight},visual:{left,top,width,height,scale:visual?.scale},keyboard:root.classList.contains('is-mobile-keyboard-open'),variables:Object.fromEntries(['width','height','left','top','bottom'].map(key=>[key,style.getPropertyValue('--mobile-visual-'+key)])),target:describe(target),nav:describe(document.querySelector('.admin-studio-index')),saved:describe(document.querySelector('.media-save-result')),hit};
  }),null,2)})}catch{/* No actionability changes when diagnostics fail. */}
 };
 await attachNavGeometry('studio-school-after-media-close-before-click');
 try{await selectStudioNav(page,'[data-studio-tab="school"]')}
 catch(error){await attachNavGeometry('studio-school-after-media-close-click-error');throw error}
 await expect(page.locator('#adminLessonCourse')).toHaveValue('701');
 await expect(page.locator('#admin-lesson-detail-711 [name="title"]')).toHaveValue('Unsaved working title');
 expect(writes).toBe(1);
 await page.locator('.studio-search summary').click();
 await page.locator('.studio-search [name="q"]').fill('Unfilled');
 await page.locator('.studio-search button[type="submit"]').click();
 await page.locator('[data-search-kind="lessons"][data-search-id="712"]').click();
 await expect(page.locator('#admin-lesson-detail-712')).toHaveAttribute('open','');
 await expect(page.locator('#adminLessonCourse')).toHaveValue('all');
 await expect(page.locator('#admin-lesson-detail-711 [name="title"]')).toHaveValue('Unsaved working title');
 page.once('dialog',dialog=>dialog.dismiss());await page.evaluate(()=>location.hash='#/account?preview=student&tab=profile');
 await expect(page.locator('#admin-lesson-detail-711 [name="title"]')).toHaveValue('Unsaved working title');
 page.once('dialog',dialog=>dialog.accept());await page.evaluate(()=>location.hash='#/account?preview=student&tab=profile');
 await expect(page.locator('#adminMount')).toHaveCount(0);
});


test('Owner tool finder and promo search retain draft forms and suppress duplicate submission',async({page})=>{
 const expires=Date.now()+86400000;
 const codes=[{id:1,code:'SAVE20',kind:'percent',value:20,scope:'all',enabled:1,status:'active',expires_at:expires,max_uses:5,used:0,assigned_user_id:null},{id:2,code:'PRIVATE10',kind:'percent',value:10,scope:'all',enabled:0,status:'disabled',expires_at:expires,max_uses:1,used:0,assigned_user_id:123}];
 let creates=0,release;const gate=new Promise(resolve=>{release=resolve});
 await page.route('**/api/**',async route=>{
  const url=new URL(route.request().url()),path=url.pathname,method=route.request().method();
  if(path==='/api/admin/promos'&&method==='GET'){const q=(url.searchParams.get('q')||'').toUpperCase(),promos=codes.filter(p=>p.code.includes(q));return route.fulfill({json:{promos,total:promos.length,has_more:false,offset:0,metrics:{total:codes.length,active:1,redemptions:0,generated_sales:0}}})}
  if(path==='/api/admin/promos'&&method==='POST'){creates++;await gate;return route.fulfill({status:201,json:{id:3,enabled:false}})}
  if(path==='/api/account/notifications'&&method==='GET')return route.fulfill({json:{items:[]}});
  if(path==='/api/admin/sales/orders'&&method==='GET')return route.fulfill({json:{rows:[],total:0,has_more:false,metrics:{total:0,paid:0,pending:0,cancelled:0}}});
  if(path==='/api/admin/attention')return route.fulfill({json:{checked_at:new Date().toISOString(),items:['payment_review','orders_pending','homework_pending','homework_reviewed','mentorship_paid','payment_cases','privacy_requests','mail_failed'].map(code=>({code,count:code==='orders_pending'?101:0}))}});
  const data={'/api/me':{user:{id:900,role:'admin',name:'Owner'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/admin/overview':{counts:{users:1234,pending_orders:101,paid_mentorships:0},users:[],orders:[],mentorships:[],courses:[],lessons:[]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Unavailable in isolated UI fixture'}});
 });
 await page.goto('/#/admin/overview');await expect(page.locator('#adminMount')).toBeVisible();
 const promo=page.locator('#studioPromoCodes');
 await expect(page.locator('.studio-kpi').filter({hasText:'Registered profiles'})).toContainText('1234');
 await expect(page.locator('#studio-overview')).toBeVisible();
 const queue=page.locator('[data-studio-overview-queues] .studio-overview-queue-row').filter({hasText:'Pending orders'});
 await expect(queue).toContainText('101');
 await expect(page.locator('.notification-toggle')).toHaveAttribute('aria-label','Notifications');
 await page.locator('.notification-toggle').click();
 const notifications=page.getByRole('dialog',{name:'Notifications'});
 await expect(notifications).toBeVisible();
 await notifications.locator('[data-notification-close]').click();
 await expect(notifications).toBeHidden();
 await expect(page.locator('.notification-toggle')).toBeFocused();
 await page.locator('.notification-toggle').click();
 await notifications.locator('.notification-queues > summary').click();
 const pending=notifications.locator('[data-notification-queue="orders_pending"]');
 await expect(pending).toContainText('101');await pending.click();
 await expect(page).toHaveURL(/#\/admin\/business$/);
 await expect(page.locator('#studio-business')).toBeVisible();
 const ordersHeading=page.locator('#studio-business .studio-commerce-head h3');
 await expect(ordersHeading).toBeVisible();await expect(ordersHeading).toContainText('Orders');
 await expect(ordersHeading).toBeFocused();
 await selectStudioNav(page,'[data-studio-tab="overview"]');
 await expect(page.locator('#studio-school')).toBeHidden();
 await selectStudioNav(page,'[data-studio-tab="courses"]');
 await expect(page.locator('#studioCourseCreate')).toBeHidden();
 await page.locator('[data-studio-add-course]').click();
 await expect(page.locator('#studioCourseCreate')).toBeVisible();
 await page.locator('#courseForm [name="title"]').fill('Unsaved course');
 await page.locator('#studioCourseCreate [data-close-course-create]').first().click();
 await expect(page.locator('#studioCourseCreate')).toBeHidden();
 await selectStudioNav(page,'[data-studio-tab="marketing"]');
 await expect(promo).toBeVisible();
 await expect(promo.locator('[data-results]')).toContainText('PRIVATE10');
 await expect(promo.locator('[data-results]')).toContainText('Private account #123');
 await expect(page.locator('#studio-courses')).toBeHidden();
 await expect(page.locator('#studio-marketing')).toBeVisible();
 await expect(page.locator('#courseForm [name="title"]')).toHaveValue('Unsaved course');
 await promo.locator('[name="q"]').fill('save');await promo.locator('form').filter({has:page.locator('[name="q"]')}).locator('button[type="submit"]').click();
 await expect(promo.locator('[data-results]')).toContainText('SAVE20');
 await expect(promo.locator('[data-results]')).not.toContainText('PRIVATE10');
 await promo.locator('[data-create]').click();
 const dialog=promo.locator('.studio-promo-modal'),form=dialog.locator('form');
 await expect(dialog).toBeVisible();
 await form.locator('[name="code"]').fill('NEWCODE');await form.locator('[name="value"]').fill('15');
 try{await form.dispatchEvent('submit');await expect.poll(()=>creates).toBe(1);await form.dispatchEvent('submit');await expect(form.locator('[type="submit"]')).toBeDisabled();}finally{release()}
 await expect(dialog).toHaveCount(0);expect(creates).toBe(1);
 await page.reload();await openStudioNav(page);await selectStudioNav(page,'[data-studio-tab="courses"]');
 await page.locator('[data-studio-add-course]').click();
 await expect(page.locator('#courseForm [name="title"]')).toHaveValue('Unsaved course');
 await expect(page.locator('#courseForm .studio-draft-status')).toContainText('Restored unsaved draft');
});

test('Media save updates the actual status badge, preserves a failed draft, and clears only on confirmed success',async({page})=>{
 const slot={key:'school_contact',label:'School contact',type:'link',url:'',alt:'',credit:'',source_url:''};
 const target='https://fixture.example.test/contact';let writes=0;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('https://fixture.example.test/**',route=>route.fulfill({status:404,body:''}));
 await page.route('**/api/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/api/admin/media/school_contact'&&req.method()==='PATCH'){
   writes++;
   const body=req.postDataJSON();
   if(writes===1)return route.fulfill({status:503,json:{error:'Fixture media save unavailable'}});
   if(writes===2)return route.fulfill({json:{}});
   if(writes===4)return route.fulfill({json:{ok:true,slot:slot.key,asset:null}});
   Object.assign(slot,body);
   return route.fulfill({json:{ok:true,slot:slot.key,asset:body.url?{...body,type:'link'}:null}});
  }
  const data={'/api/me':{user:{id:900,role:'admin',name:'Fixture owner'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:slot.url?{school_contact:{...slot}}:{}},'/api/admin/overview':{users:[],orders:[],mentorships:[],courses:[],lessons:[]},'/api/admin/media':{slots:[slot]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/admin/website');
 await expect(page.locator('#adminMount')).toBeVisible();
 const mobile=page.locator('[data-website-select]');
 await expect(mobile).toBeAttached();
 if(await mobile.isVisible())await mobile.selectOption('media');else await page.locator('[data-website-tab="media"]').click();
 const form=page.locator('[data-media-slot="school_contact"]'),row=page.locator('.media-admin-row').filter({has:form});
 const summary=row.locator(':scope > summary');await summary.click();
 const close=form.locator('.website-media-drawer-head button');await expect(close).toBeFocused();
 const badge=row.locator('[data-media-status]'),url=form.locator('[name=url]'),status=form.locator('.media-save-result'),submit=form.locator('[type=submit]');
 await expect(badge).toHaveText('Missing');
 await url.fill(target);await url.press('Escape');
 await expect(row).not.toHaveAttribute('open','');await expect(form).toBeHidden();await expect(summary).toBeFocused();expect(writes).toBe(0);
 await summary.press('Enter');await expect(close).toBeFocused();await expect(url).toHaveValue(target);
 await close.click();await expect(summary).toBeFocused();await expect(form).toBeHidden();
 await summary.click();await expect(close).toBeFocused();await expect(url).toHaveValue(target);
 await submit.click();
 await expect(status).toBeVisible();await expect(status).toHaveText('We could not confirm that your changes were saved. Check the current status before trying again.');await expect(submit).toBeEnabled();
 await expect(url).toHaveValue(target);await expect(badge).toHaveClass(/is-neutral/);await expect(row).toHaveAttribute('data-media-filled','no');
 expect(writes).toBe(1);
 await submit.click();
 await expect.poll(()=>writes).toBe(2);await expect(submit).toBeEnabled();
 await expect(status).toHaveText('We could not confirm that your changes were saved. Check the current status before trying again.');
 await expect(url).toHaveValue(target);await expect(badge).toHaveText('Missing');
 await submit.click();
 await expect(status).toHaveText('Saved');await expect(badge).toHaveText('Configured');await expect(badge).toHaveClass(/is-success/);
 await expect(row).toHaveAttribute('data-media-filled','yes');await expect(form.locator('.media-current-preview a')).toHaveAttribute('href',target);
 expect(writes).toBe(3);
 await url.fill('');await form.locator('[name=alt]').fill('Fixture retained metadata');await submit.click();
 await expect.poll(()=>writes).toBe(4);await expect(submit).toBeEnabled();
 await expect(status).toHaveText('We could not confirm that your changes were saved. Check the current status before trying again.');
 await expect(badge).toHaveText('Configured');await expect(form.locator('[name=alt]')).toHaveValue('Fixture retained metadata');
 await form.locator('[data-clear-media]').click();await page.locator('.ui-confirm-dialog button[value="confirm"]').click();
 await expect(status).toHaveText('Saved');await expect(badge).toHaveText('Missing');await expect(badge).toHaveClass(/is-neutral/);
 await expect(row).toHaveAttribute('data-media-filled','no');await expect(url).toHaveValue('');await expect(form.locator('.media-current-preview a')).toHaveCount(0);
 expect(writes).toBe(5);
});
