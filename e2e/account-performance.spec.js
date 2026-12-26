import {test,expect} from '@playwright/test';

test('Account tabs fetch only their required data and recover from failure',async({page})=>{
 const calls=[];
 let failProfile=false;
 const user={id:99099,name:'Performance student',role:'student',email:'perf@example.org'};
 await page.route('**/api/me',route=>route.fulfill({json:{user}}));
 for(const [path,json] of Object.entries({'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}}))await page.route('**'+path,route=>route.fulfill({json}));
 const model={
  '/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},
  '/api/account/achievements':{streak:0,badges:[],completed:0},
  '/api/account/homework-reviews':{reviews:[]},
  '/api/mentorship/offers':{offers:[]},
  '/api/payments/config':{enabled:false},
  '/api/payments/mine':{payments:[]},
  '/api/account/email-status':{verified:true,verification_required:false},
  '/api/account/certificates':{certificates:[]},
  '/api/account/deletion-request':{request:null},
  '/api/account/sessions':{active_sessions:1,max_sessions:4},
  '/api/account/email-preferences':{entries:[]},
  '/api/account/referrals':{enabled:false,code:null,stats:{invited:0,rewarded:0},rewards:[]},
  '/api/account/rewards':{balance:0,entries:[]}
 };
 for(const [path,data] of Object.entries(model))await page.route('**'+path,route=>{
  calls.push(path);
  if(failProfile&&path==='/api/account/sessions')return route.fulfill({status:503,json:{error:'Unavailable for test'}});
  return route.fulfill({json:data});
 });
 await page.goto('/#/account');
 await expect(page.locator('.student-overview .overview-resume')).toBeVisible();
 expect(calls).toHaveLength(4);
 expect(calls).not.toContain('/api/account/deletion-request');
 calls.length=0;
 await page.locator('.cabinet-nav [data-tab="lessons"]').click();
 await expect(page.locator('#studentLibraryMount')).toBeVisible();
 expect(calls).toEqual(['/api/dashboard']);
 calls.length=0;
 await page.locator('[data-library-filter-open]').click();
 await page.locator('[data-library-filter="done"]').click();
 expect(calls).toEqual([]);
 await page.locator('.cabinet-nav [data-tab="profile"]').click();
 await expect(page.locator('.student-profile-surface')).toBeVisible();calls.length=0;
 await page.locator('.student-profile-surface [data-tab="orders"]').click();
 await expect(page.locator('.cabinet-main h2')).toContainText('Purchases');
 expect(calls.sort()).toEqual(['/api/dashboard','/api/payments/config','/api/payments/mine']);
 calls.length=0;
 await page.locator('.cabinet-nav [data-tab="profile"]').click();
 await expect(page.locator('.student-profile-surface')).toBeVisible();calls.length=0;
 await page.locator('.student-profile-surface [data-tab="reviews"]').click();
 await expect(page.locator('#studentMentorship')).toBeVisible();
 expect(calls.sort()).toEqual(['/api/dashboard','/api/mentorship/offers']);
 calls.length=0;
 await page.locator('.cabinet-nav [data-tab="homework"]').click();
 await expect(page.locator('.cabinet-main h2')).toHaveText('Homework');
 expect(calls.sort()).toEqual(['/api/account/homework-reviews','/api/dashboard']);
 calls.length=0;
 await page.locator('.cabinet-nav [data-tab="profile"]').click();
 await expect(page.locator('.student-profile-surface')).toBeVisible();
 await page.locator('[data-profile-dialog="studentPersonalDialog"]').first().click();
 await expect(page.locator('#profileForm')).toBeVisible();
 await page.locator('#studentPersonalDialog [data-profile-close]').click();
 await expect.poll(()=>[...calls].sort()).toEqual(['/api/account/deletion-request','/api/account/email-preferences','/api/account/email-status','/api/account/sessions']);
 failProfile=true;
 await page.locator('.cabinet-nav [data-tab="profile"]').click();
 await expect(page.locator('.cabinet-main [role="alert"]')).toBeVisible();
 failProfile=false;
 await page.locator('.cabinet-main [data-tab="profile"]').click();
 await expect(page.locator('.student-profile-surface')).toBeVisible();
 await page.locator('.student-profile-surface [data-tab="achievements"]').click();
 await expect(page.locator('.cabinet-main')).not.toContainText('LOYALTY POINTS');
 await expect(page.locator('.legwork-medal-grid')).toBeVisible();
});

test('Optional practice modules load only when the student opens practice tools',async({page})=>{
 const user={id:99099,name:'Lazy practice student',role:'student',email:'perf@example.org'};
 const responses={
 '/api/me':{user},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},
 '/api/account/achievements':{streak:0,badges:[],completed:0},'/api/account/homework-reviews':{reviews:[]},
 '/api/account/email-status':{verified:true,verification_required:false},
 '/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}}
 };
 for(const [path,data] of Object.entries(responses))await page.route('**'+path,route=>route.fulfill({json:data}));
 const loaded=[];
 page.on('request',request=>{const path=new URL(request.url()).pathname;if(['/daily-practice.js','/review-map.js'].includes(path))loaded.push(path)});
 await page.goto('/#/account');
 await expect(page.locator('.student-overview .overview-resume')).toBeVisible();
 const tools=page.locator('.student-practice-tools');
 await expect(tools).toBeVisible();
 expect(loaded).toEqual([]);
 await tools.locator(':scope > summary').click();
 await expect(page.locator('#dailyPracticeMount.daily-practice')).toBeVisible();
 await expect(page.locator('#reviewMapMount.review-map')).toBeVisible();
 expect(loaded.sort()).toEqual(['/daily-practice.js','/review-map.js']);
 await tools.locator(':scope > summary').click();
 await tools.locator(':scope > summary').click();
 await expect(page.locator('#dailyPracticeMount.daily-practice')).toBeVisible();
 expect(loaded).toHaveLength(2);
});

test('Student overview uses a compact full-width dock and other tabs retain floating navigation',async({page})=>{
 const user={id:99099,name:'Mobile learner',role:'student',email:'perf@example.org'};
 const responses={
 '/api/me':{user},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},
 '/api/account/achievements':{streak:0,badges:[],completed:0},'/api/account/homework-reviews':{reviews:[]},
 '/api/account/email-status':{verified:true,verification_required:false},
 '/api/account/deletion-request':{request:null},'/api/account/sessions':{active_sessions:1,max_sessions:4},'/api/account/email-preferences':{entries:[]},
 '/api/account/certificates':{certificates:[]},
 '/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}}
 };
 for(const [path,data] of Object.entries(responses))await page.route('**'+path,route=>route.fulfill({json:data}));
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/account?tab=overview');
 const nav=page.locator('.cabinet-primary-nav');
 await expect(nav).toBeVisible();
 await expect(nav.getByRole('button',{name:'Overview'})).toHaveAttribute('aria-current','page');
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});
  const dims=await nav.evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,bottom:el.getBoundingClientRect().bottom,position:getComputedStyle(el).position,buttons:[...el.querySelectorAll('button')].map(b=>({width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height})),scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
  expect(dims.position).toBe('fixed');expect(Math.abs(dims.left)).toBeLessThanOrEqual(1);expect(Math.abs(dims.right-width)).toBeLessThanOrEqual(1);expect(Math.abs(dims.bottom-844)).toBeLessThanOrEqual(1);
  expect(dims.buttons.every(b=>b.width>=44&&b.height>=44)).toBeTruthy();expect(dims.scroll).toBeLessThanOrEqual(dims.viewport+1);
 }
 await expect(nav.locator('button')).toHaveCount(5);
 for(const key of ['overview','lessons','explore','homework','profile']){
   const label=nav.locator('[data-tab='+key+'] span');await expect(label).toBeVisible();
   expect(await label.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 }
 await nav.getByRole('button',{name:'My library'}).click();
 await expect(page.locator('#studentLibraryMount')).toBeVisible();
 await expect(nav.getByRole('button',{name:'My library'})).toHaveAttribute('aria-current','page');
 const empty=page.locator('#studentLibraryMount .account-library-empty');await expect(empty).toBeVisible();
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});
  const libraryNav=await nav.boundingBox();
  expect(libraryNav.x).toBeGreaterThanOrEqual(10);expect(libraryNav.x+libraryNav.width).toBeLessThanOrEqual(width-10);expect(libraryNav.y+libraryNav.height).toBeLessThan(844);
  const label=nav.locator('[data-tab=lessons] span');
  await expect.poll(()=>label.evaluate(el=>el.scrollWidth-el.clientWidth),{timeout:1000}).toBeLessThanOrEqual(1);
 }
 await nav.locator('[data-tab=profile]').click();
 await expect(page.locator('.student-profile-surface')).toBeVisible();
 await page.locator('.student-profile-surface [data-tab=achievements]').click();
 await expect(page.locator('.legwork-medal-grid')).toBeVisible();
});
