import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Technique program',price:16000,guru_price:36000};
const row=(id,title,free)=>({id,slug:course.slug,course_id:1,title,free,price:free?0:1500,duration:12,kind:'Element',category:'Legwork',level:'Beginner',sort_order:id,playback_ready:true});
const prestart={...row(1,'Prestart · The basics',1),curriculum_group:'prestart'}, paid=row(8,'Leg Throw Over the Pole',0), demo=row(24,'Lesson 8 · Leg Throw Over the Pole (Free Demo)',1);

test('Homepage and course feature lesson 8 while Prestart stays free and the original keeps its purchase gate',async({page})=>{
 let user=null;
 await page.route('**/api/me',r=>r.fulfill({json:{user}}));
 for(const [path,json] of Object.entries({'/api/courses':{courses:[course]},'/api/lessons':{lessons:[prestart,paid,demo]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}},'/api/content':{pages:{},documents:{}},'/api/email/config':{enabled:true,registration_open:true,verification_required:false},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}}))
  await page.route('**'+path,r=>r.fulfill({json}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[],progress:[],orders:[],mentorships:[]}}));
 await page.route('**/api/auth/login',r=>{user={id:99,name:'Test student',role:'student'};return r.fulfill({json:{user}})});
 let orders=0;
 await page.route('**/api/orders**',r=>{orders++;return r.fulfill({json:{}})});
 await page.route('**/api/learning/24',r=>r.fulfill({json:{lesson:{...demo,free:true,completed:false,homework_url:'',content:{tutorials:[{title:paid.title}]}},course:{...course,tier:'none'},syllabus:[{...demo,accessible:true,completed:false},{...paid,accessible:false,completed:false}]}}));
 await page.route('**/api/learning/24/materials',r=>r.fulfill({json:{materials:[]}}));
 await page.route('**/api/account/activity',r=>r.fulfill({json:{ok:true}}));
 await page.goto('/#/');
 const link=page.locator('.home-free-invite .funnel-free-button');
 await expect(link).toHaveAttribute('href','#/lesson/24');
 await link.click();
 await expect(page).toHaveURL(/#\/lesson\/24$/);
 await page.locator('.lesson-detail-purchase [data-landing-sign-in="24"]').click();
 await expect(page).toHaveURL(/#\/login$/);
 await expect(page.locator('iframe,.student-purchase-sheet')).toHaveCount(0);
 await expect(page.locator('.auth-continuation')).toContainText('No payment required');
 await expect(page.locator('#authForm')).toBeVisible();
 await page.locator('#authForm [name="email"]').fill('test@example.org');
 await page.locator('#authForm [name="password"]').fill('fixture-password');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/study\/24$/);
 await expect(page.locator('.study-title')).toHaveText('Lesson 8 · Leg Throw Over the Pole');
 expect(orders).toBe(0);
 await page.goto('/#/course');
 await expect(page).toHaveURL(/#\/course$/);
 await expect(page.locator('.lab-hero .lab-demo-link[href="#/study/24"]')).toBeVisible();
 const prestartGroup=page.locator('#courseProgramAccordion [data-accordion-group="prestart"]');
 await prestartGroup.locator(':scope > summary').click();
 const prestartRow=prestartGroup.locator('.course-curriculum-lesson').filter({hasText:prestart.title});
 await prestartRow.locator('summary').click();
 await expect(prestartRow.locator('a[href="#/study/1"]')).toBeVisible();
 await page.goto('/#/lesson/8');
 await expect(page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:8"]')).toHaveText('Buy now');
 await expect(page.locator('iframe')).toHaveCount(0);expect(orders).toBe(0);
});

test('the same home keeps owner copy and the selected demo for visitors and enrolled students',async({page})=>{
 const selected={...demo,title:'Renamed demonstration',featured_demo:true};
 let user=null;
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const responses={
   '/api/me':{user},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[prestart,selected]},
   '/api/bundles':{bundles:[]},'/api/media':{assets:{}},
   '/api/content':{pages:{home:{en:{headlineTop:'Owner headline'}}},documents:{}},
   '/api/dashboard':{enrollments:[{id:course.id,tier:'self'}],lessonAccess:[]},
   '/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},
   '/api/account/practice-collections':{revision:0,collections:[]}
  };
  return route.fulfill({json:responses[path]||{}});
 });
 for(const enrolled of [false,true]){
  user=enrolled?{id:99,name:'Student',role:'student'}:null;
  if(enrolled)await page.reload();
  else await page.goto('/#/');
  const home=page.locator('.guest-school');
  await expect(home.locator('h1')).toContainText('Owner headline');
  await expect(home.locator('.guest-demo-info h3')).toHaveText(selected.title);
  await expect(home.locator('.funnel-primary')).toHaveAttribute('href',enrolled?'#/account?tab=lessons':'#/course');
  await expect(home.locator('.guest-watch')).toHaveAttribute('href',enrolled?'#/study/24':'#/lesson/24');
 }
});
