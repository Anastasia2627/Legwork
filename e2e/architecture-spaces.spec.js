import {test,expect} from '@playwright/test';
const course={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Course details',price:16000,guru_price:36000};
const lessons=[{id:8,course_id:1,title:'Free technique',free:true,price:0,category:'Legwork',level:'Beginner',duration:12,playback_ready:true},{id:9,course_id:1,title:'Paid technique',free:false,price:1500,category:'Legwork',level:'Intermediate',duration:15,playback_ready:true}];
async function mock(page,user){await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));for(const [p,json] of Object.entries({'/api/me':{user},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/account/achievements':{streak:0,badges:[],completed:0},'/api/account/homework-reviews':{reviews:[]},'/api/account/email-status':{verified:true},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{terms:{en:'Purchase terms'}}},'/api/media':{assets:{}},'/api/email/config':{registration_open:true,enabled:false},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],orders:[],mentorships:[]}}))await page.route('**'+p,r=>r.fulfill({json}));}
test('Public course and individual lesson have independent landing pages',async({page})=>{await mock(page,null);await page.goto('/#/course');await expect(page.locator('.legwork-signature-hero')).toBeVisible();await expect(page).toHaveURL(/#\/course$/);await page.goto('/#/lesson/8');await expect(page.locator('.lesson-landing h1')).toHaveText('Free technique');await expect(page.locator('.study-content')).toHaveCount(0);await page.getByRole('button',{name:'Get free access'}).first().click();await expect(page).toHaveURL(/#\/register$/);await expect(page.locator('#authForm')).toBeVisible();});
test('Student Explore is an authenticated cabinet destination',async({page})=>{await mock(page,{id:11,name:'Student',role:'student'});await page.setViewportSize({width:320,height:780});await page.goto('/#/account?tab=explore');await expect(page.locator('.cabinet-primary-nav [data-tab=explore]')).toHaveAttribute('aria-current','page');await expect(page.locator('.student-explore-row[data-explore-kind=classes]')).toHaveCount(2);await page.locator('#studentExploreSearchToggle').click();await page.locator('#studentExploreSearch').fill('Paid technique');await expect(page.locator('.student-explore-row:visible')).toHaveCount(1);await expect(page.locator('.student-explore-row:visible[data-explore-purchase="lesson:9"]')).toBeVisible();});
test('Owner preview stays inside a read-only student cabinet',async({page})=>{await mock(page,{id:1,name:'Owner',role:'admin'});let writes=0;page.on('request',r=>{if(r.url().includes('/api/')&&r.method()!=='GET')writes++});await page.addInitScript(()=>{localStorage.setItem('legwork_practice_v1_1',JSON.stringify({saved:[9]}));localStorage.setItem('legwork_practice_v1_guest',JSON.stringify({saved:[8]}));});await page.goto('/#/account?preview=student&tab=lessons');await expect(page.locator('.student-preview-notice')).toBeVisible();await expect(page.locator('.cabinet-main > [inert]')).toBeVisible();await expect(page.locator('.cabinet-primary-nav [data-tab=explore]')).toBeVisible();await page.locator('.cabinet-primary-nav [data-tab=explore]').click();await expect(page).toHaveURL(/preview=student/);await expect(page.locator('.student-preview-notice')).toBeVisible();expect(writes).toBe(0);await page.locator('.cabinet-primary-nav [data-tab=overview]').click();const avatar=page.locator('.overview-avatar');await expect(avatar).toHaveAttribute('href','#/account?preview=student&tab=profile');await avatar.click();
 await expect(page).toHaveURL(/#\/account\?preview=student&tab=profile$/);await expect(page.locator('.student-preview-notice')).toBeVisible();await expect(page.locator('#adminMount')).toHaveCount(0);expect(writes).toBe(0);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_practice_v1_1')).saved)).toEqual([9]);expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_practice_v1_guest')).saved)).toEqual([8]);});

test('Five mobile student destinations stay in one horizontal floating row',async({page})=>{
 await mock(page,{id:11,name:'Student',role:'student'});
 await page.goto('/#/account?tab=explore');
 const nav=page.locator('.cabinet-primary-nav');
 await expect(nav.locator('button')).toHaveCount(5);
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});
  const rect=await nav.evaluate(el=>({direction:getComputedStyle(el).flexDirection,height:el.getBoundingClientRect().height,buttons:[...el.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();return {top:r.top,left:r.left,right:r.right,width:r.width,height:r.height}})}));
  expect(rect.direction).toBe('row');expect(rect.height).toBeLessThanOrEqual(80);
  expect(rect.buttons.every(b=>b.width>=44&&b.height>=44&&Math.abs(b.top-rect.buttons[0].top)<=1)).toBeTruthy();
  expect(rect.buttons.every((b,i)=>i===0||b.left>=rect.buttons[i-1].right)).toBeTruthy();
 }
});

test('Explore checkout stays in the learner shell and returns to explicit purchase history',async({page})=>{
 await mock(page,{id:11,name:'Student',email:'student@example.org',role:'student'});
 await page.route('**/api/payments/config',r=>r.fulfill({json:{enabled:false}}));
 await page.route('**/api/account/email-status',r=>r.fulfill({json:{verified:true,verification_required:false}}));
 await page.route('**/api/payments/mine',r=>r.fulfill({json:{payments:[]}}));
 let orders=0;
 await page.route('**/api/orders/batch',r=>{orders++;expect(r.request().postDataJSON().lesson_ids).toEqual([9]);expect(r.request().postDataJSON().expected_prices).toEqual([{kind:'lesson',id:9,amount:1500}]);return r.fulfill({json:{message:'Request saved',orders:[{id:1}]}})});
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/account?tab=explore');
 await page.locator('.student-explore-row[data-explore-purchase="lesson:9"]').click();
 await page.locator('.student-purchase-sheet [data-purchase-now]').click();
 await expect(page.locator('.cabinet #checkoutPage')).toBeVisible();
 await expect(page.locator('.cabinet #checkoutPage')).toBeVisible();
 await expect(page.locator('#checkoutTotal')).toHaveText('$15');
 await page.locator('#checkoutTerms').check();
 await page.locator('#continueCheckout').click();
 await expect(page).toHaveURL(/#\/account\?tab=orders$/);
 expect(orders).toBe(1);
});

test('Public website account icon opens student preview for a signed-in owner',async({page})=>{
 await mock(page,{id:1,name:'Owner',role:'admin'});
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/');
 const link=page.locator('#accountLink');
 await expect(link).toHaveAttribute('href','#/account?preview=student&tab=overview');
 await link.click();
 await expect(page).toHaveURL(/#\/account\?preview=student&tab=overview$/);
 await expect(page.locator('.student-preview-notice')).toBeVisible();
 await expect(page.locator('.student-topbar a[href="#/admin/overview"]')).toBeVisible();
 await expect(page.locator('#adminMount')).toHaveCount(0);
});
test('Public website account icon opens the real student cabinet for a student',async({page})=>{
 await mock(page,{id:11,name:'Student',role:'student'});
 await page.goto('/#/');
 await expect(page.locator('#accountLink')).toHaveAttribute('href','#/account?tab=overview');
 await page.locator('#accountLink').click();
 await expect(page).toHaveURL(/#\/account\?tab=overview$/);
 await expect(page.locator('.cabinet-primary-nav')).toBeVisible();
 await expect(page.locator('.student-preview-notice')).toHaveCount(0);
});

test('Free lesson uses the same completion and notes controls as purchased lessons',async({page})=>{
 await mock(page,{id:11,name:'Student',role:'student'});
 await page.route('**/api/account/activity',r=>r.fulfill({json:{ok:true}}));
 await page.route('**/api/learning/8/materials',r=>r.fulfill({json:{materials:[]}}));
 const lesson={id:8,title:'Free technique (Free Demo)',free:true,kind:'Tutorial',level:'Beginner',duration:12,completed:false,homework_url:'',video_available:true,content:{}};
 let completed=false,writes=0;
 await page.route('**/api/learning/8',r=>r.fulfill({json:{lesson:{...lesson,completed},course:{id:1,title:'Legwork Lab',tier:'none'},syllabus:[{id:8,title:lesson.title,accessible:true,completed}]}}));
 await page.route('**/api/learning/8/notes',r=>r.fulfill({json:{note:{body:'My private practice notes',revision:1}}}));
 await page.route('**/api/progress/8',r=>{writes++;completed=r.request().postDataJSON().completed;return r.fulfill({json:{ok:true,completed,homework_url:''}})});
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/study/8');
 await expect(page.locator('.study-title')).toHaveText('Free technique');
 await expect(page.locator('#studyComplete')).toBeVisible();
 await page.locator('#studyComplete').click();
 await expect(page.locator('#studyComplete')).toContainText('Completed');
 expect(writes).toBe(1);
 await expect(page.getByRole('tab',{name:'Homework',exact:true})).toHaveCount(0);
 await page.getByRole('tab',{name:'Notes',exact:true}).click();
 await expect(page.locator('#studyPrivateNote')).toHaveValue('My private practice notes');
 await expect(page.getByRole('link',{name:'My library',exact:true})).toHaveAttribute('href','#/account?tab=lessons');
 await page.reload();
 await expect(page.locator('#studyComplete')).toContainText('Completed');
});
test('Guest free landing offers sign-in without losing the requested lesson',async({page})=>{
 await mock(page,null);
 await page.goto('/#/lesson/8');
 await page.locator('[data-landing-sign-in]').click();
 await expect(page).toHaveURL(/#\/login$/);
 expect(await page.evaluate(()=>sessionStorage.getItem('legwork_login_return'))).toBe('#/study/8');
});

test('Legwork Lab shows current prices, collapsed program groups and no demo placeholders',async({page})=>{
 await mock(page,null);
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/course');
 await expect(page.locator('.lab-landing')).toBeVisible();
 const group=page.locator('.course-program-group').first();
 await expect(group).toBeVisible();
 if(await group.getAttribute('open')!==null){await group.locator('summary').first().click();await expect(group).not.toHaveAttribute('open','')}
 await group.locator('summary').first().click();await expect(group).toHaveAttribute('open','');
 await expect(page.locator('#prices [data-plan=self]')).toBeVisible();
 await expect(page.locator('#prices [data-plan=guru]')).toBeVisible();
 await expect(page.locator('.lab-landing')).not.toContainText('Free Demo');
 await expect(page.locator('.course-promo-disclosure')).not.toHaveAttribute('open','');
 for(const width of [320,360,390,430,1280]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 }
});
