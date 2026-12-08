import {test,expect} from '@playwright/test';

test('Account tabs fetch only their required data and recover from failure',async({page})=>{
 const calls=[];
 let failProfile=false,failAchievements=false,failFeedback=false;
 const user={id:99099,name:'Performance student',role:'student',email:'perf@example.org'};
 await page.route('**/api/me',route=>route.fulfill({json:{user}}));
 const model={
  '/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},
  '/api/account/achievements':{streak:0,badges:[],completed:0},
  '/api/account/homework-reviews':{reviews:[]},
  '/api/payments/config':{enabled:false},
  '/api/payments/mine':{payments:[]},
  '/api/account/email-status':{verified:true,verification_required:false},
  '/api/account/certificates':{certificates:[]},
  '/api/account/deletion-request':{request:null},
  '/api/account/sessions':{active_sessions:1,max_sessions:4},
  '/api/account/referrals':{enabled:false,code:null,stats:{invited:0,rewarded:0},rewards:[]},
  '/api/account/rewards':{balance:0,entries:[]}
 };
 for(const [path,data] of Object.entries(model))await page.route('**'+path,route=>{
  calls.push(path);
  if((failAchievements&&path==='/api/account/achievements')||(failFeedback&&path==='/api/account/homework-reviews'))return route.fulfill({status:503,json:{error:'Unavailable for test'}});
  if(failProfile&&path==='/api/account/sessions')return route.fulfill({status:503,json:{error:'Unavailable for test'}});
  return route.fulfill({json:data});
 });
 await page.goto('/#/account');
 await expect(page.locator('.account-continue')).toBeVisible();
 expect(calls).toHaveLength(7);
 expect(calls).not.toContain('/api/account/deletion-request');
 expect(await page.locator('.account-course-grid').evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector('#trainingCalendarMount'))&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
 calls.length=0;
 await page.locator('.cabinet-nav [data-tab="lessons"]').click();
 await expect(page.locator('#studentLibraryMount')).toBeVisible();
 expect(calls).toEqual(['/api/dashboard']);
 calls.length=0;
 await page.locator('[data-library-filter="done"]').click();
 expect(calls).toEqual([]);
 await page.locator('.cabinet-nav [data-tab="orders"]').click();
 await expect(page.locator('.cabinet-main h2')).toContainText('ORDERS & PAYMENTS');
 expect(calls.sort()).toEqual(['/api/dashboard','/api/payments/config','/api/payments/mine']);
 calls.length=0;
 await page.locator('.cabinet-nav [data-tab="reviews"]').click();
 await expect(page.locator('[data-review-group="mentorship"]')).toBeVisible();
 await expect(page.locator('[data-review-group="homework"]')).toBeVisible();
 expect(calls.sort()).toEqual(['/api/account/homework-reviews','/api/dashboard']);
 calls.length=0;
 await page.locator('[data-review-filter="homework"]').click();
 await expect(page.locator('[data-review-group="mentorship"]')).toBeHidden();
 await expect(page.locator('[data-review-group="homework"]')).toBeVisible();
 expect(calls).toEqual([]);
 await page.locator('[data-review-filter="all"]').click();
 await expect(page.locator('[data-review-group="mentorship"]')).toBeVisible();
 await page.locator('.cabinet-nav [data-tab="profile"]').click();
 await expect(page.locator('#profileForm')).toBeVisible();
 await expect.poll(()=>[...calls].sort()).toEqual(['/api/account/deletion-request','/api/account/referrals','/api/account/sessions']);
 failProfile=true;
 await page.locator('.cabinet-nav [data-tab="profile"]').click();
 await expect(page.locator('.cabinet-main [role="alert"]')).toBeVisible();
 failProfile=false;
 await page.locator('.cabinet-main [data-tab="profile"]').click();
 await expect(page.locator('#profileForm')).toBeVisible();
 await page.locator('.cabinet-nav [data-tab="achievements"]').click();
 await expect(page.locator('.cabinet-main')).toContainText('LOYALTY POINTS');
 await expect(page.locator('.cabinet-main')).toContainText('0 points');
 failAchievements=true;failFeedback=true;
 await page.locator('.cabinet-nav [data-tab="overview"]').click();
 await expect(page.locator('.account-continue')).toBeVisible();
 await expect(page.locator('.cabinet-main')).toContainText('Achievement statistics are temporarily unavailable.');
 await expect(page.locator('.cabinet-main')).toContainText('Homework feedback is temporarily unavailable.');
 await expect(page.locator('.account-achievements')).toHaveCount(0);
 await page.setViewportSize({width:390,height:820});
 const settings=page.locator('.cabinet-nav [data-tab="profile"]');
 await settings.focus();await settings.press('Enter');
 await expect(page.locator('#profileForm')).toBeVisible();
 await expect(settings).toBeFocused();
 expect(await settings.evaluate(node=>{const bar=node.parentElement.getBoundingClientRect(),item=node.getBoundingClientRect();return item.left>=bar.left-2&&item.right<=bar.right+2})).toBe(true);
});
