import {test,expect} from '@playwright/test';
test('Mentorship shows the actual next step without promising an unknown quote or duration',async({page})=>{
 const requests=[
  {id:1,package:'Basic',status:'awaiting_payment',goals:'Waiting fixture',order_id:null},
  {id:2,package:'Deep',status:'awaiting_payment',goals:'Payment fixture',order_id:77,order_status:'pending',quoted_price_cents:2000,turnaround_business_days:3},
  {id:3,package:'Basic',status:'paid',goals:'Review fixture',order_id:78,order_status:'approved',quoted_price_cents:1500,turnaround_business_days:2},
  {id:4,package:'Basic',status:'answered',goals:'Finished fixture',feedback:'Fixture feedback'},
  {id:5,package:'Basic',status:'cancelled',goals:'Cancelled fixture'}
 ];
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:requests,orders:[]},'/api/mentorship/offers':{offers:[]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/account?tab=reviews');
 const card=title=>page.locator('.mentor-request-card').filter({hasText:title});
 const waiting=card('Waiting fixture'),payment=card('Payment fixture'),review=card('Review fixture');
 await expect(waiting.locator('summary')).toContainText('Waiting for school confirmation');
 await expect(waiting.locator('[aria-current=step]')).toContainText('School confirmation');
 await expect(waiting.locator('.mentor-pay')).toHaveCount(0);
 await expect(payment.locator('summary')).toContainText('3 business days after payment confirmation');
 await expect(payment.locator('[aria-current=step]')).toContainText('Payment');await payment.locator('summary').click();await expect(payment.locator('.mentor-pay')).toHaveAttribute('href','#/account?tab=orders');
 await expect(review.locator('[aria-current=step]')).toContainText('Review');await expect(review.locator('summary')).toContainText('2 business days after payment confirmation');
 await page.locator('[data-mentor-tab=completed]').click();await expect(card('Finished fixture').locator('[aria-current=step]')).toContainText('Feedback');await expect(card('Cancelled fixture').locator('.mentor-progress-track')).toHaveCount(0);
});
for(const future of [true,false,null])test('Homework sheet shows the known status and only a confirmed future submission date: '+future,async({page})=>{
 const end=future===null?null:Date.now()+(future?86400000:-86400000);
 const course={id:1,title:'Fixture course',tier:'guru',guru_feedback_expires_at:end};
 const lesson={id:24,course_id:1,title:'Fixture homework',free:false,content:{homework:'Practice'},homework_url:'https://example.test/fixture',teacher_feedback:'Previous fixture feedback',reviewed_at:'2026-01-01T00:00:00Z',approved:false};
 const progress={lesson_id:24,completed:true,homework_url:lesson.homework_url,homework_submitted_at:Date.parse('2026-01-02T00:00:00Z')};
 const review={lesson_id:24,title:lesson.title,feedback:lesson.teacher_feedback,reviewed_at:lesson.reviewed_at,approved:false};
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/dashboard':{enrollments:[course],lessonAccess:[],progress:[progress],mentorships:[],orders:[]},'/api/account/homework-reviews':{reviews:[review]},'/api/learning/24':{lesson,course,syllabus:[lesson]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/account?tab=homework');await page.locator('.homework-row[data-homework-id="24"]').click();
 const sheet=page.locator('#homeworkSheet');
 await expect(sheet.locator('.homework-sheet-status')).toHaveText('Awaiting review');await expect(sheet).toContainText('Previous feedback from Svitlana');
 if(future)await expect(sheet.locator('.homework-sheet-deadline')).toContainText('Guru submissions until');else await expect(sheet.locator('.homework-sheet-deadline')).toHaveCount(0);
});
