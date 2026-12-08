import {test,expect} from '@playwright/test';

test('Reference system uses bold condensed typography, true red CTAs and grayscale surfaces',async({page})=>{
 await page.setViewportSize({width:1280,height:900});
 await page.goto('/#/');
 const design=await page.evaluate(()=>{
  const css=s=>getComputedStyle(document.querySelector(s));
  return {
   font:css('.home-hero h1').fontFamily,
   header:css('.header').backgroundColor,
   cta:css('.header-cta').backgroundColor,
   heading:css('.home-hero h1').textTransform,
   body:getComputedStyle(document.body).backgroundColor
  };
 });
 expect(design.font).toContain('Barlow Condensed');
 expect(design.header).toBe('rgb(255, 255, 255)');
 expect(design.cta).toBe('rgb(208, 6, 53)');
 expect(design.heading).toBe('uppercase');
 expect(design.body).toBe('rgb(255, 255, 255)');
 await expect(page.locator('.home-program-primary')).toContainText('LEGWORK');
 await expect(page.locator('.home-program-primary')).toContainText('LAB');
 await expect(page.locator('.home-program-link.is-coming-soon')).toHaveCount(3);
 await expect(page.locator('a.home-program-link')).toHaveCount(0);
 await expect(page.locator('.home-program-grid')).not.toHaveClass(/is-single/);
});

test('Courses menu exposes published courses without invented future offers',async({page})=>{
 await page.goto('/#/');
 if(await page.locator('#menuBtn').isVisible()){
  await page.locator('#menuBtn').click();
  await expect(page.locator('#nav')).toHaveClass(/open/);
 }
 const toggle=page.locator('#courseMenuToggle');
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-expanded','true');
 await expect(page.locator('#coursesPopup')).toBeVisible();
 await expect(page.locator('#coursesPopup a[href="#/course"]')).toHaveCount(1);
 await expect(page.locator('#coursesPopup')).toContainText('Available course');
 await expect(page.locator('#coursesPopup')).not.toContainText('Coming soon');
 await expect(page.locator('#coursesPopup a[href="#/courses"]')).toHaveCount(1);
 await page.locator('#coursesPopup a[href="#/course"]').click();
 await expect(page).toHaveURL(/#\/course/);
});

test('Course program offers four cards per desktop row and a real carousel mode',async({page})=>{
 await page.setViewportSize({width:1280,height:850});
 await page.goto('/#/course');
 await expect(page.locator('.legwork-signature-hero .legwork-lockup')).toHaveAttribute('aria-label','Legwork Lab');
 await page.locator('.course-plan-comparison summary').click();
 await expect(page.locator('.course-plan-comparison table')).toBeVisible();
 await expect(page.locator('#courseProgramAccordion')).toBeVisible();
 await page.locator('[data-program-mode="grid"]').click();
 const cards=page.locator('.course-program-card');
 expect(await cards.count()).toBeGreaterThan(0);
 const layout=await page.locator('#courseProgramGrid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
 expect(layout).toBe(4);
 await page.locator('[data-program-mode="carousel"]').click();
 await expect(page.locator('#courseProgramGrid')).toHaveClass(/is-carousel/);
 await expect(page.locator('[data-program-mode="carousel"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('[data-program-mode="grid"]').click();
 await expect(page.locator('#courseProgramGrid')).not.toHaveClass(/is-carousel/);
});

test('Mentorship follows the four-step reference, shows Deep questionnaire, does not imply live payment',async({page})=>{
 await page.goto('/#/mentorship');
 await expect(page.locator('.ref-prices .price-card')).toHaveCount(2);
 await expect(page.locator('.mentor-request-stages span')).toHaveCount(4);
 await expect(page.locator('#deepFields')).toHaveClass(/hidden/);
 await page.locator('.mentor-plan-toggle [data-package="Deep"]').click();
 await expect(page.locator('#mentorshipPackage')).toHaveValue('Deep');
 await expect(page.locator('#deepFields')).not.toHaveClass(/hidden/);
 const next=page.locator('.mentor-wizard-nav .btn-red');
 await next.click();
 await expect(page.locator('.mentor-request-stages [aria-current="step"]')).toContainText('Video');
 await next.click();
 await expect(page.locator('.mentor-request-stages [aria-current="step"]')).toContainText('Video');
 await page.locator('[name="video_url"]').fill('https://example.org/dance');
 await next.click();
 await expect(page.locator('#deepFields')).toBeVisible();
 await page.locator('[name="goals"]').fill('Improve transitions');
 await page.locator('.mentor-wizard-nav .btn-outline').click();
 await expect(page.locator('[name="video_url"]')).toHaveValue('https://example.org/dance');
 await next.click();
 await expect(page.locator('[name="goals"]')).toHaveValue('Improve transitions');
 await next.click();
 await expect(page.locator('#mentorshipForm button[type="submit"]')).toBeVisible();
 await expect(page.locator('.mentor-review-summary')).toContainText('Deep');
 await expect(page.locator('.mentor-review-summary')).toContainText('Improve transitions');
 await expect(page.locator('.mentor-review-summary')).toContainText('https://example.org/dance');
 await expect(page.locator('#mentorshipForm button[type="submit"]')).toContainText('Log in to continue');
 await expect(page.locator('#mentorshipForm')).toContainText('Direct file upload is not available yet');
 await expect(page.locator('#mentorshipForm')).toContainText('does not charge you');
});

test('Shop individual class has an actual detail template without leaking private video URLs',async({page})=>{
 await page.goto('/#/lesson/1');
 await expect(page.locator('.lesson-breadcrumbs')).toContainText('Classes');
 await expect(page.locator('.lesson-detail-purchase h1')).toBeVisible();
 await expect(page.locator('[data-watch="1"]')).toHaveCount(1);
 await expect(page.locator('.lesson-details-list>div')).toHaveCount(4);
 expect(await page.locator('.lesson-detail').textContent()).not.toContain('youtube.com/watch');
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

test('Program section filters work in grid and carousel without exposing private content',async({page})=>{
 await page.route('**/api/lessons',async route=>{
  const response=await route.fetch(),body=await response.json();
  const lessons=body.lessons.filter(l=>l.slug==='legwork-lab');
  if(lessons.length<2)throw Error('Test fixture requires at least two published lessons');
  lessons.forEach((l,i)=>{l.curriculum_group=i===0?'prestart':'tutorial'});
  await route.fulfill({response,json:body});
 });
 await page.goto('/#/course');
 await expect(page.locator('[data-program-group="all"]')).toBeVisible();
 await page.locator('[data-program-mode="grid"]').click();
 const total=await page.locator('.course-program-card').count();
 await page.locator('[data-program-group="prestart"]').click();
 await expect(page.locator('.course-program-card:visible')).toHaveCount(1);
 await expect(page.locator('[data-program-group="prestart"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('[data-program-mode="carousel"]').click();
 await page.locator('[data-program-group="tutorial"]').click();
 await expect(page.locator('.course-program-card:visible')).toHaveCount(total-1);
 await page.locator('[data-program-group="all"]').click();
 await expect(page.locator('.course-program-card:visible')).toHaveCount(total);
});

test('Guest mentorship draft survives sign-in without sending a request automatically',async({page})=>{
 let submissions=0;
 await page.route('**/api/me',r=>r.fulfill({json:{user:null}}));
 await page.route('**/api/auth/login',r=>r.fulfill({json:{user:{id:99,name:'Demo student',email:'demo@example.org',role:'student'}}}));
 await page.route('**/api/mentorships',r=>{submissions++;return r.fulfill({json:{message:'Request saved'}})});
 await page.goto('/#/mentorship');
 const form=page.locator('#mentorshipForm'),next=form.locator('.mentor-wizard-nav .btn-red');
 await next.click();
 await form.locator('[name="video_url"]').fill('https://example.org/practice');
 await next.click();
 await form.locator('[name="goals"]').fill('Improve balance');
 await next.click();
 await form.locator('button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/login/);
 await page.locator('#authForm [name="email"]').fill('demo@example.org');
 await page.locator('#authForm [name="password"]').fill('synthetic-login-fixture');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/mentorship#request/);
 await expect(page.locator('.mentor-review-summary')).toBeVisible();
 await expect(page.locator('.mentor-review-summary')).toContainText('Improve balance');
 await expect(page.locator('.mentor-review-summary')).toContainText('https://example.org/practice');
 await expect(page.locator('#mentorshipForm button[type="submit"]')).toContainText('Send review request');
 expect(submissions).toBe(0);
});

test('Approved video-only reviews appear on the correct public pages without autoplay',async({page})=>{
 const clip='https://media.example.org/approved-public-clip.mp4';
 await page.route('**/api/media',route=>route.fulfill({json:{assets:{home_workshop_video_7:{type:'video',url:clip,alt:'Workshop demonstration'},home_review_video_2:{type:'video',url:clip,alt:'Student review'},course_review_video_10:{type:'video',url:clip,alt:'Course review'},mentorship_review_video_1:{type:'video',url:clip,alt:'Mentorship review'}}}}));
 await page.route('https://media.example.org/**',route=>route.abort());
 await page.goto('/#/');
 await expect(page.locator('.home-gallery-grid video')).toHaveCount(1);
 await expect(page.locator('.home-approved-reviews video')).toHaveAttribute('preload','none');
 await expect(page.locator('.home-approved-reviews video')).not.toHaveAttribute('autoplay','');
 await page.goto('/#/course');
 await expect(page.locator('.course-review-track video')).toHaveAttribute('aria-label','Course review');
 await page.goto('/#/mentorship');
 await expect(page.locator('.mentor-review-track video')).toHaveAttribute('aria-label','Mentorship review');
});
