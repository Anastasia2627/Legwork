import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Technique program',price:16000,guru_price:36000};
const row=(id,title,free)=>({id,slug:course.slug,course_id:1,title,free,price:free?0:1500,duration:12,kind:'Element',category:'Legwork',level:'Beginner',sort_order:id});
const prestart=row(1,'Prestart · The basics',1), paid=row(8,'Leg Throw Over the Pole',0), demo=row(24,'Lesson 8 · Leg Throw Over the Pole (Free Demo)',1);

test('Homepage and course feature lesson 8 while Prestart stays free and the original keeps its purchase gate',async({page})=>{
 for(const [path,json] of Object.entries({'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[prestart,paid,demo]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}}}))
  await page.route('**'+path,r=>r.fulfill({json}));
 await page.route('**/api/auth/login',r=>r.fulfill({json:{user:{id:99,name:'Test student',role:'student'}}}));
 let orders=0;
 await page.route('**/api/orders**',r=>{orders++;return r.fulfill({json:{}})});
 await page.route('**/api/learning/24',r=>r.fulfill({json:{lesson:{...demo,completed:false,homework_url:'',content:{tutorials:[{title:paid.title}]}},course:{...course,tier:'none'},syllabus:[{...demo,accessible:true,completed:false},{...paid,accessible:false,completed:false}]}}));
 await page.route('**/api/learning/24/materials',r=>r.fulfill({json:{materials:[]}}));
 await page.route('**/api/account/activity',r=>r.fulfill({json:{ok:true}}));
 await page.goto('/#/');
 const link=page.locator('.home-free-invite a');
 await expect(link).toHaveAttribute('href','#/study/24');
 await link.click();
 await expect(page.locator('#authForm')).toBeVisible();
 await page.locator('#authForm [name="email"]').fill('test@example.org');
 await page.locator('#authForm [name="password"]').fill('fixture-password');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/study\/24$/);
 await expect(page.locator('.study-title')).toHaveText(demo.title);
 expect(orders).toBe(0);
 await page.goto('/#/course');
 await expect(page.locator('.course-hero-actions [href="#/study/24"]')).toBeVisible();
 await expect(page.locator('[data-accordion-group="prestart"] .course-curriculum-lesson')).toHaveCount(1);
 await expect(page.locator('[data-accordion-group="tutorial"] .course-curriculum-lesson')).toHaveCount(1);
 await expect(page.locator('#courseProgramAccordion')).not.toContainText(demo.title);
 await page.goto('/#/lesson/8');
 await expect(page.locator('.lesson-detail-purchase [data-cart="8"]')).toBeVisible();
});
