import {test,expect} from '@playwright/test';

for(const modal of [false,true])test('Mentorship '+(modal?'dialog':'first request')+' retains draft on refused leave and pending rejection',async({page})=>{
 let writes=0,release;const gate=new Promise(resolve=>{release=resolve});
 const requests=modal?[{id:9,package:'Basic',status:'reviewed',video_url:'https://example.test/old'}]:[];
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/mentorships'&&request.method()==='POST'){writes++;await gate;return route.fulfill({status:409,json:{error:'Isolated fixture rejection'}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture',instagram:'fixture'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:requests,orders:[]},'/api/mentorship/offers':{offers:[]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/account?tab=reviews');
 if(modal)await page.locator('[data-mentor-new]').click();
 const form=page.locator('#studentMentorshipForm'),input=form.locator('[name=video_url]'),goals=form.locator('[name=goals]');
 await input.fill('https://example.test/new');await goals.fill('Fixture goals');
 if(modal){page.once('dialog',d=>d.dismiss());await page.locator('[data-mentor-close]').click();await expect(form).toBeVisible()}
 page.once('dialog',d=>d.dismiss());
 await page.evaluate(()=>location.hash='#/account?tab=lessons');await expect(page).toHaveURL(/#\/account\?tab=reviews$/);
 await expect(goals).toHaveValue('Fixture goals');
 await form.locator('[type=submit]').click();
 try{
  await expect.poll(()=>writes).toBe(1);await expect(input).toBeDisabled();await expect(goals).toBeDisabled();
  if(modal){await page.keyboard.press('Escape');await expect(form).toBeVisible()}
  await page.evaluate(()=>location.hash='#/account?tab=lessons');await expect(page).toHaveURL(/#\/account\?tab=reviews$/);
 }finally{release()}
 await expect(input).toBeEnabled();await expect(input).toHaveValue('https://example.test/new');await expect(goals).toHaveValue('Fixture goals');
 page.once('dialog',d=>d.accept());
 await page.evaluate(()=>location.hash='#/account?tab=lessons');await expect(page).toHaveURL(/#\/account\?tab=lessons$/);
 expect(writes).toBe(1);
});
