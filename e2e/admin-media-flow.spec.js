import {test,expect} from '@playwright/test';

test('Admin filters structured lessons and saves one public media field without resetting other editors',async({page})=>{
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
   '/api/content':{},'/api/media':{assets:{}},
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
 await page.goto('/#/account');
 await page.locator('[data-tab="admin"]').click();
 await page.locator('[data-studio-tab="school"]').click();
 await expect(page.locator('#adminLessonCourse')).toBeVisible();
 await page.locator('#adminLessonCourse').selectOption('701');
 await expect(page.locator('#adminLessonList .admin-edit-lesson:visible')).toHaveCount(1);
 await expect(page.locator('#admin-lesson-detail-711 summary')).toContainText('2 tutorials');
 await page.locator('#adminLessonStatus').selectOption('missing-video');
 await expect(page.locator('#adminLessonList .admin-edit-lesson:visible')).toHaveCount(0);
 await page.locator('#adminLessonStatus').selectOption('all');
 await page.locator('#admin-lesson-detail-711 summary').click();
 await page.locator('#admin-lesson-detail-711 [name="title"]').fill('Unsaved working title');
 
 await page.locator('[data-studio-tab="website"]').click();
 await page.locator('[data-website-tab="media"]').click();
 const form=page.locator('[data-media-slot="school_contact"]');
 await expect(form).toBeAttached();
 await form.locator('xpath=..').locator('summary').click();
 await form.locator('[name="url"]').fill('https://example.org/contact');
 await form.locator('button[type="submit"]').click();
 await expect(form.locator('.media-save-result')).toHaveText('Saved');
 
 await page.locator('[data-studio-tab="school"]').click();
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
 page.once('dialog',dialog=>dialog.dismiss());await page.locator('[data-tab="profile"]').click();
 await expect(page.locator('#admin-lesson-detail-711 [name="title"]')).toHaveValue('Unsaved working title');
 page.once('dialog',dialog=>dialog.accept());await page.locator('[data-tab="profile"]').click();
 await expect(page.locator('#adminMount')).toHaveCount(0);
});


test('Owner tool finder and promo search retain draft forms and suppress duplicate submission',async({page})=>{
 const expires=Date.now()+86400000;
 const codes=[{id:1,code:'SAVE20',kind:'percent',value:20,scope:'all',enabled:1,expires_at:expires,max_uses:5,used:0,assigned_user_id:null},{id:2,code:'PRIVATE10',kind:'percent',value:10,scope:'all',enabled:0,expires_at:expires,max_uses:1,used:0,assigned_user_id:123}];
 let creates=0,release;const gate=new Promise(resolve=>{release=resolve});
 await page.route('**/api/**',async route=>{
  const url=new URL(route.request().url()),path=url.pathname,method=route.request().method();
  if(path==='/api/admin/promos'&&method==='GET'){const q=(url.searchParams.get('q')||'').toUpperCase(),promos=codes.filter(p=>p.code.includes(q));return route.fulfill({json:{promos,total:promos.length,has_more:false,offset:0}})}
  if(path==='/api/admin/promos'&&method==='POST'){creates++;await gate;return route.fulfill({status:201,json:{id:3,enabled:false}})}
  if(path==='/api/admin/attention')return route.fulfill({json:{checked_at:new Date().toISOString(),items:['payment_review','orders_pending','homework_pending','homework_reviewed','mentorship_paid','payment_cases','privacy_requests','mail_failed'].map(code=>({code,count:code==='orders_pending'?101:0}))}});
  const data={'/api/me':{user:{id:900,role:'admin',name:'Owner'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}},'/api/admin/overview':{counts:{users:1234,pending_orders:101,paid_mentorships:0},users:[],orders:[],mentorships:[],courses:[],lessons:[]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Unavailable in isolated UI fixture'}});
 });
 await page.goto('/#/account');await page.locator('[data-tab="admin"]').click();
 const promo=page.locator('#studio-marketing .admin-school-tools').filter({has:page.locator('[data-promos]')});
 await expect(promo.locator('[data-promos]')).toContainText('PRIVATE10');
 await expect(promo.locator('[data-promos]')).toContainText('Private account #123');
 await expect(page.locator('.studio-kpi').filter({hasText:'Registered profiles'})).toContainText('1234');
 await expect(page.locator('#studio-overview')).toBeVisible();
 await expect(page.locator('#studioAttention')).toContainText('101');
 await expect(page.locator('.studio-attention-toggle')).toContainText('Attention · 1');
 await page.locator('[data-attention-code="orders_pending"]').click();
 await expect(page.locator('#studioPurchaseHeading')).toBeFocused();
 await expect(page.locator('#studio-business')).toBeVisible();
 await page.locator('[data-studio-tab="overview"]').click();
 await expect(page.locator('#studio-school')).toBeHidden();
 await page.locator('[data-studio-tab="courses"]').click();
 await expect(page.locator('#studioCourseCreate')).toBeHidden();
 await page.locator('[data-studio-add-course]').click();
 await expect(page.locator('#studioCourseCreate')).toBeVisible();
 await page.locator('#courseForm [name="title"]').fill('Unsaved course');
 await page.locator('#studioCourseCreate [data-close-course-create]').first().click();
 await expect(page.locator('#studioCourseCreate')).toBeHidden();
 await page.locator('[data-studio-tab="marketing"]').click();
 await expect(promo).toBeVisible();
 await expect(page.locator('#studio-courses')).toBeHidden();
 await expect(page.locator('#studio-marketing')).toBeVisible();
 await expect(page.locator('#courseForm [name="title"]')).toHaveValue('Unsaved course');
 await promo.locator('[name="q"]').fill('save');await promo.locator('form').filter({has:page.locator('[name="q"]')}).locator('button').click();
 await expect(promo.locator('[data-promos]')).toContainText('SAVE20');
 await expect(promo.locator('[data-promos]')).not.toContainText('PRIVATE10');
 const form=promo.locator('form').filter({has:page.locator('[name="code"]')});
 await form.locator('[name="code"]').fill('NEWCODE');await form.locator('[name="value"]').fill('15');await form.locator('[name="expires"]').fill('2027-01-01T12:00');
 try{await form.dispatchEvent('submit');await expect.poll(()=>creates).toBe(1);await form.dispatchEvent('submit');await expect(form).toHaveAttribute('aria-busy','true');}finally{release()}
 await expect(form).not.toHaveAttribute('aria-busy','true');expect(creates).toBe(1);
 await expect(form.locator('[name="code"]')).toHaveValue('');
 await page.reload();await page.locator('.studio-nav-family').first().locator('summary').click();await page.locator('[data-studio-tab="courses"]').click();
 await page.locator('[data-studio-add-course]').click();
 await expect(page.locator('#courseForm [name="title"]')).toHaveValue('Unsaved course');
 await expect(page.locator('#courseForm .studio-draft-status')).toContainText('Restored unsaved draft');
});
