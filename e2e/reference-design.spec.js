import {test,expect} from '@playwright/test';
const courseFixture={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Fixture program',price:16000,guru_price:48000};
const programLesson=(id,title,group,free=false)=>({id,course_id:1,slug:courseFixture.slug,title,curriculum_group:group,free,playback_ready:true,price:free?0:1500,duration:12,sort_order:id,kind:'Element',level:'Beginner',category:'Legwork'});
const programFixture=[programLesson(1,'Fixture preparation','prestart'),programLesson(2,'Fixture tutorial','tutorial'),programLesson(24,'Fixture free demo','tutorial',true)];
async function catalogFixture(page,{courses=[courseFixture],lessons=programFixture}={}){
 for(const [path,json] of Object.entries({'/api/me':{user:null},'/api/courses':{courses},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/email/config':{enabled:true,registration_open:true,verification_required:false}}))await page.route('**'+path,r=>r.fulfill({json}));
}
async function mentorshipFixture(page,signedIn=false){
 await catalogFixture(page);
 let user=signedIn?{id:99,name:'Demo student',role:'student'}:null,submissions=0;
 await page.route('**/api/me',r=>r.fulfill({json:{user}}));
 await page.route('**/api/auth/login',r=>{user={id:99,name:'Demo student',role:'student'};return r.fulfill({json:{user}})});
 for(const [path,json] of Object.entries({'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/mentorship/offers':{offers:[]},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}}))await page.route('**'+path,r=>r.fulfill({json}));
 await page.route('**/api/mentorships',r=>{submissions++;return r.fulfill({status:409,json:{error:'Synthetic fixture; no request sent'}})});
 return ()=>submissions;
}


test('Guest entrance uses library typography, brand red, white surfaces and soft controls',async({page})=>{
 await page.setViewportSize({width:1280,height:900});await catalogFixture(page);await page.goto('/#/');
 await expect(page.locator('.funnel-hero h1')).toBeVisible();
 const design=await page.evaluate(()=>{
  const css=s=>getComputedStyle(document.querySelector(s)),cta=css('.funnel-hero-actions .funnel-primary');
  return {font:css('.funnel-hero h1').fontFamily,header:css('.header').backgroundColor,cta:cta.backgroundColor,radius:parseFloat(cta.borderTopLeftRadius),heading:css('.funnel-hero h1').textTransform,body:getComputedStyle(document.body).backgroundColor};
 });
 expect(design.font).toContain('DM Sans');
 expect(design.header).toBe('rgb(255, 255, 255)');
 expect(design.cta).toBe('rgb(207, 0, 60)');
 expect(design.radius).toBeGreaterThanOrEqual(12);expect(design.radius).toBeLessThanOrEqual(16);
 expect(design.heading).toBe('none');expect(design.body).toBe('rgb(255, 255, 255)');
 await expect(page.locator('.home-program-primary')).toContainText('Legwork Lab');
 await expect(page.locator('.home-courses a[href^="#/course/"]')).toHaveCount(0);
});

test('Courses menu exposes only published courses without invented future offers',async({page})=>{
 const secondary={...courseFixture,id:2,slug:'wave-lab',title:'Fixture Wave'};
 await catalogFixture(page,{courses:[courseFixture,secondary]});await page.goto('/#/');
 if(await page.locator('#menuBtn').isVisible()){await page.locator('#menuBtn').click();await expect(page.locator('#nav')).toHaveClass(/open/)}
 const toggle=page.locator('#courseMenuToggle'),menu=page.locator('#coursesPopup');
 await toggle.click();await expect(toggle).toHaveAttribute('aria-expanded','true');await expect(menu).toBeVisible();
 await expect(menu.locator('a')).toHaveText([courseFixture.title,secondary.title]);
 await expect(menu).not.toContainText('Coming soon');
 await menu.locator('a[href="#/course"]').click();await expect(page).toHaveURL(/#\/course$/);
 await expect(menu).toBeHidden();
});

test('Course program shows the complete published curriculum and comparison with usable disclosure controls',async({page})=>{
 await page.setViewportSize({width:1280,height:850});await catalogFixture(page);await page.goto('/#/course');
 await expect(page.locator('.lab-course-identity')).toHaveText(courseFixture.title);
 await page.locator('.course-plan-comparison summary').click();await expect(page.locator('.course-plan-comparison table')).toBeVisible();
 const groups=page.locator('#courseProgramAccordion .course-program-group');
 await expect(groups).toHaveCount(2);
 await expect(page.locator('#courseProgramAccordion .course-curriculum-lesson')).toHaveCount(programFixture.length);
 const preparation=groups.filter({has:page.locator('summary').filter({hasText:'Prestart'})});
 await preparation.locator(':scope > summary').click();
 await expect(preparation.locator('.course-curriculum-lesson')).toBeVisible();
 await preparation.locator(':scope > summary').click();
 await expect(preparation.locator('.course-curriculum-lesson')).toBeHidden();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2)).toBe(true);
});

test('Mentorship follows four public steps and the signed-in Deep questionnaire does not imply a live charge',async({page})=>{
 const submissions=await mentorshipFixture(page,true);await page.goto('/#/mentorship');
 await expect(page.locator('#request .mentor-public-plan')).toHaveCount(2);
 await expect(page.locator('.mentor-public-steps > div')).toHaveCount(4);
 await expect(page.locator('#request .mentor-public-plan').filter({hasText:'Deep'})).toContainText('expanded questionnaire');
 await page.locator('[data-mentor-entry="Deep"]').click();
 await expect(page).toHaveURL(/#\/account\?tab=reviews&package=Deep$/);
 const form=page.locator('#studentMentorshipForm'),deep=form.locator('.mentor-deep-fields');
 await expect(form.locator('[name="package"][value="Deep"]')).toBeChecked();await expect(deep).toBeVisible();
 await form.locator('[name="video_url"]').fill('https://example.org/dance');
 await form.locator('[name="goals"]').fill('Improve transitions');
 await form.locator('[name="experience"]').fill('Fixture experience');
 await form.locator('[name="package"][value="Basic"]').check();await expect(deep).toBeHidden();
 await form.locator('[name="package"][value="Deep"]').check();await expect(deep).toBeVisible();
 await expect(form.locator('[name="goals"]')).toHaveValue('Improve transitions');
 await expect(form.locator('[name="video_url"]')).toHaveValue('https://example.org/dance');
 await expect(form.locator('[name="experience"]')).toHaveValue('Fixture experience');
 await expect(form.locator('button[type="submit"]')).toHaveText('Send review request');
 await expect(form).toContainText('does not charge you');expect(submissions()).toBe(0);
});

test('Legacy link to a free class retains explicit sign-in context without exposing video URLs',async({page})=>{
 await catalogFixture(page);await page.goto('/#/lesson/24');
 await expect(page.locator('.lesson-detail-purchase h1')).toHaveText('Fixture free demo');
 await page.locator('.lesson-detail-purchase [data-landing-unlock="24"]').click();
 await expect(page).toHaveURL(/#\/register$/);
 await expect(page.locator('.auth-continuation')).toContainText('Fixture free demo');
 await expect(page.locator('.auth-continuation')).toContainText('No payment required');
 await expect(page.locator('iframe,.student-purchase-sheet')).toHaveCount(0);
 expect(await page.locator('#app').textContent()).not.toContain('youtube.com/watch');
});

test('Reference pages are responsive without horizontal scrolling',async({page})=>{
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:860});
  for(const route of ['/#/','/#/course','/#/shop','/#/mentorship','/#/lesson/1']){
   await page.goto(route);
   const dimensions=await page.evaluate(()=>({width:innerWidth,scroll:Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)}));
   expect(dimensions.scroll,route+' at '+width).toBeLessThanOrEqual(dimensions.width+2);
  }
 }
});

test('Program section disclosures preserve exact lesson membership and do not expose private content',async({page})=>{
 const synthetic=programFixture.map(l=>({...l,video_url:'https://example.invalid/private.mp4'}));
 await catalogFixture(page,{lessons:synthetic});await page.goto('/#/course');
 const pre=page.locator('[data-accordion-group="prestart"]'),main=page.locator('[data-accordion-group="tutorial"]');
 await expect(pre.locator('.course-curriculum-lesson')).toHaveCount(1);
 await expect(main.locator('.course-curriculum-lesson')).toHaveCount(2);
 await expect(pre.locator('.course-curriculum-lesson:visible')).toHaveCount(0);
 await expect(main.locator('.course-curriculum-lesson:visible')).toHaveCount(2);
 await pre.locator(':scope > summary').click();await expect(pre.locator('.course-curriculum-lesson:visible')).toHaveCount(1);
 await main.locator(':scope > summary').click();await expect(main.locator('.course-curriculum-lesson:visible')).toHaveCount(0);
 await main.locator(':scope > summary').click();await expect(main.locator('.course-curriculum-lesson:visible')).toHaveCount(2);
 expect(await page.locator('#app').innerHTML()).not.toContain('https://example.invalid/private.mp4');
 await expect(page.locator('#courseProgramAccordion iframe,#courseProgramAccordion video')).toHaveCount(0);
});

test('Guest mentorship package survives authentication without sending a review request automatically',async({page})=>{
 const submissions=await mentorshipFixture(page);await page.goto('/#/mentorship');
 await page.locator('[data-mentor-entry="Deep"]').click();await expect(page).toHaveURL(/#\/register$/);
 await expect(page.locator('.auth-continuation')).toContainText('Deep');
 await page.locator('#authForm a[href="#/login"]').click();
 await expect(page).toHaveURL(/#\/login$/);
 await expect(page.locator('#authForm [name=mode]')).toHaveValue('login');
 await expect(page.locator('#authForm [name=name]')).toHaveCount(0);
 await expect(page.locator('.auth-continuation')).toContainText('Deep');
 await page.locator('#authForm [name="email"]').fill('demo@example.org');
 await page.locator('#authForm [name="password"]').fill('synthetic-login-fixture');
 const login=page.waitForResponse(r=>r.url().endsWith('/api/auth/login')&&r.request().method()==='POST');
 await page.locator('#authForm button[type="submit"]').click();
 const response=await login;expect(response.ok()).toBeTruthy();expect(await response.json()).toMatchObject({user:{id:99,role:'student'}});
 await expect(page).toHaveURL(/#\/account\?tab=reviews&package=Deep$/);
 const form=page.locator('#studentMentorshipForm');
 await expect(form.locator('[name="package"][value="Deep"]')).toBeChecked();
 await expect(form.locator('.mentor-deep-fields')).toBeVisible();
 await expect(form.locator('[name="video_url"]')).toBeEmpty();
 await expect(form.locator('[name="goals"]')).toBeEmpty();
 await expect(form.locator('button[type="submit"]')).toHaveText('Send review request');
 expect(submissions()).toBe(0);
});

test('Approved video-only reviews appear on the correct public pages without autoplay',async({page})=>{
 const clip='https://media.example.org/approved-public-clip.mp4';
 await page.route('**/api/media',route=>route.fulfill({json:{assets:{home_workshop_video_7:{type:'video',url:clip,alt:'Workshop demonstration'},home_review_video_2:{type:'video',url:clip,alt:'Student review'},course_review_video_10:{type:'video',url:clip,alt:'Course review'},mentorship_review_video_1:{type:'video',url:clip,alt:'Mentorship review'}}}}));
 await page.route('https://media.example.org/**',route=>route.abort());
 await page.goto('/#/');
 await expect(page.locator('.home-reviews-published video')).toHaveCount(1);
 await expect(page.locator('.home-reviews-published video')).toHaveAttribute('aria-label','Student review');
 await expect(page.locator('.home-reviews-published video')).toHaveAttribute('preload','none');
 await expect(page.locator('.home-reviews-published video')).not.toHaveAttribute('autoplay','');
 await expect(page.locator('.home-reviews-published [aria-label="Workshop demonstration"]')).toHaveCount(0);
 await page.goto('/#/course');
 await expect(page.locator('.course-review-track video')).toHaveAttribute('aria-label','Course review');
 await page.goto('/#/mentorship');
 await expect(page.locator('.mentor-review-track video')).toHaveAttribute('aria-label','Mentorship review');
});

test('Course section edges stay compact without reducing touch targets or viewport fit',async({page})=>{
 await catalogFixture(page);
 await page.goto('/#/course');
 const section=page.locator('#app .lab-landing .lab-section').first();
 await expect(section).toBeVisible();
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:844});
  const geometry=await section.evaluate(el=>{
   const next=el.nextElementSibling,inner=next?.querySelector(':scope > .section-inner');
   if(!inner)throw new Error('Expected adjacent course section with its real content container');
   return {seam:parseFloat(getComputedStyle(el).paddingBottom)+parseFloat(getComputedStyle(next).paddingTop)+parseFloat(getComputedStyle(inner).paddingTop),
    overflows:document.documentElement.scrollWidth>innerWidth+1};
  });
  expect(geometry.seam).toBeGreaterThanOrEqual(24);
  expect(geometry.seam).toBeLessThanOrEqual(64);
  expect(geometry.overflows).toBe(false);
  const summary=page.locator('#courseProgramAccordion .course-program-group > summary').first();
  await expect(summary).toBeVisible();
  expect((await summary.boundingBox()).height).toBeGreaterThanOrEqual(44);
 }
});

test('Visual anchors separate key decisions from secondary headings and keep readable controls',async({page})=>{
 await catalogFixture(page);
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:844});
  await page.goto('/#/');
  const lockup=page.locator('.funnel-course-art .legwork-lockup');
  await expect(lockup).toBeVisible();
  expect(await lockup.evaluate(el=>{const host=el.closest('.funnel-course-art').getBoundingClientRect(),nodes=[...el.children];return nodes.every(n=>{const range=document.createRange();range.selectNodeContents(n);const r=range.getBoundingClientRect();return r.left>=host.left-1&&r.right<=host.right+1&&r.top>=host.top-1&&r.bottom<=host.bottom+1})})).toBe(true);
  await page.goto('/#/course');
  await expect(page.locator('#prices')).toBeVisible();
  await expect(page.locator('.ux-course-placeholder')).toBeHidden();
  const course=await page.evaluate(()=>{
   const style=s=>getComputedStyle(document.querySelector(s));
   const size=s=>parseFloat(style(s).fontSize);
   return {title:size('.lab-hero h1'),program:size('.lab-program h2'),about:size('.lab-about h2'),offer:size('#prices h2'),faq:size('.course-faq h2'),price:size('.price-card.featured .price'),feature:style('.price-card.featured').backgroundColor,priceColor:style('.price-card.featured .price').color,cta:style('.price-card.featured .btn').backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth+1};
  });
  expect(course.title).toBeGreaterThan(course.program);
  expect(course.program).toBeGreaterThan(course.about);
  expect(course.offer).toBeGreaterThan(course.faq);
  expect(course.price).toBeGreaterThan(course.about);
  expect(course.feature).toBe('rgb(32, 33, 36)');
  expect(course.priceColor).toBe('rgb(255, 255, 255)');
  expect(course.cta).toBe('rgb(207, 0, 60)');
  expect(course.overflow).toBe(false);
  expect((await page.locator('.price-card.featured .btn').boundingBox()).height).toBeGreaterThanOrEqual(44);
  await page.goto('/#/shop');
  await expect(page.locator('.shop-catalog-count')).toBeVisible();
  const categories=page.locator('.shop-category-links'),active=categories.locator('a[aria-current=page]'),all=categories.locator('a[data-shop-category=""]'),free=categories.locator('a[data-shop-category=free]');
  const style=tab=>tab.evaluate(el=>{const s=getComputedStyle(el);return {background:s.backgroundColor,color:s.color,underline:s.textDecorationLine,accent:s.textDecorationColor,weight:Number(s.fontWeight),height:el.getBoundingClientRect().height}});
  async function assertSelected(current,other){
   await expect(active).toHaveCount(1);
   await expect(current).toHaveAttribute('aria-current','page');
   await expect(other).not.toHaveAttribute('aria-current','page');
   const selected=await style(current),inactive=await style(other);
   expect(selected.background).toBe('rgb(237, 242, 246)');
   expect(selected.background).not.toBe(inactive.background);
   expect(selected.color).toBe('rgb(32, 33, 36)');
   expect(selected.underline).toContain('underline');
   expect(inactive.underline).toBe('none');
   expect(selected.accent).toBe('rgb(207, 0, 60)');
   expect(selected.weight).toBeGreaterThan(inactive.weight);
   expect(selected.height).toBeGreaterThanOrEqual(44);
   expect(inactive.height).toBeGreaterThanOrEqual(44);
  }
  await assertSelected(all,free);
  await free.click();await expect(page).toHaveURL(/free=1/);
  await assertSelected(free,all);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
});
