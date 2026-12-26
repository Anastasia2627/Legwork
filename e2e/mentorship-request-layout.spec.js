import {test,expect} from '@playwright/test';

const offers=[{package:'Basic',published:true,price_usd_cents:2500,turnaround_business_days:7},{package:'Deep',published:true,price_usd_cents:4000,turnaround_business_days:10}];
async function fixture(page,{student=false}={}){
 let user=student?{id:88,role:'student',name:'Fixture'}:null,writes=0,payments=0;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('https://fixture.example.test/**',route=>route.fulfill({status:404,body:''}));
 await page.route('**/api/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/api/mentorships'&&req.method()==='POST'){writes++;return route.fulfill({json:{message:'Fixture request recorded'}})}
  if((path.startsWith('/api/orders')||path.startsWith('/api/payments'))&&req.method()!=='GET'){payments++;return route.fulfill({status:409,json:{error:'Unexpected commerce write'}})}
  const data={'/api/me':{user},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/email/config':{registration_open:true,enabled:true,verification_required:false},'/api/mentorship/offers':{offers},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],orders:[],mentorships:[]},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 return {writes:()=>writes,payments:()=>payments,signIn:()=>{user={id:88,role:'student',name:'Fixture'}}};
}

test('review request fields and controls stay reachable without sideways scrolling',async({page},testInfo)=>{
 if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:620});
 const f=await fixture(page,{student:true});
 await page.goto('/#/mentorship');
 await page.locator('[data-mentor-entry=Deep]').click();
 await expect(page).toHaveURL(/#\/account\?tab=reviews&package=Deep$/);
 const form=page.locator('#studentMentorshipForm'),deep=form.locator('[name=package][value=Deep]'),basic=form.locator('[name=package][value=Basic]'),url=form.locator('[name=video_url]'),goals=form.locator('[name=goals]'),submit=form.locator('[type=submit]');
 await expect(deep).toBeChecked();await expect(form.locator('.mentor-deep-fields')).toBeVisible();
 const fits=()=>page.evaluate(()=>{
  const form=document.querySelector('#studentMentorshipForm').getBoundingClientRect();
  return form.right<=document.documentElement.clientWidth+1&&document.documentElement.scrollWidth<=document.documentElement.clientWidth+1;
 });
 await expect.poll(fits).toBe(true);
 // The WebKit trace shows a successful physical submit click but no local
 // error. Record synthetic form events/validity so native constraints and
 // late input changes can be distinguished without bypassing either.
 await form.evaluate(element=>{
  const events=[],field=element.elements.video_url;
  const describe=node=>node?{tag:node.tagName,name:node.getAttribute?.('name'),type:node.getAttribute?.('type'),id:node.id||null}:null;
  const validity=()=>({valid:field.validity.valid,typeMismatch:field.validity.typeMismatch,valueMissing:field.validity.valueMissing,customError:field.validity.customError});
  const snapshot=()=>({active:describe(document.activeElement),urlIsExactFixture:field.value==='http://fixture.example.test/video',validity:validity(),errorHidden:element.querySelector('#mentorFormError').hidden,ariaInvalid:field.getAttribute('aria-invalid'),connected:element.isConnected});
  for(const type of ['pointerdown','pointerup','click','input','change','invalid','submit','focusin','focusout']){
   document.addEventListener(type,event=>{
    const record={type,target:describe(event.target),withinForm:element.contains(event.target),defaultPrevented:event.defaultPrevented,...snapshot()};
    events.push(record);if(events.length>40)events.shift();
    setTimeout(()=>{record.preventedAfterTask=event.defaultPrevented;record.after=snapshot()},0);
   },true);
  }
  window.__mentorFixtureDiagnostic=()=>({events,state:snapshot()});
 });
 await url.fill('http://fixture.example.test/video');await goals.fill('Fixture goals');
 try{
  await submit.click();await expect(form.locator('#mentorFormError')).toBeVisible();await expect(url).toBeFocused();await expect(url).toBeInViewport();
 }catch(error){
  try{
   const diagnostic=await page.evaluate(()=>window.__mentorFixtureDiagnostic?.());
   console.log('MENTORSHIP_FIXTURE_DIAGNOSTIC '+JSON.stringify(diagnostic));
   await testInfo.attach('mentorship-validation-events',{contentType:'application/json',body:JSON.stringify(diagnostic,null,2)});
  }catch{/* original browser failure remains authoritative */}
  throw error;
 }
 expect(f.writes()).toBe(0);
 await url.fill('https://fixture.example.test/video');
 await form.locator('[name=experience]').fill('Fixture experience');
 await basic.check();await expect(form.locator('.mentor-deep-fields')).not.toBeVisible();
 await deep.check();await expect(form.locator('.mentor-deep-fields')).toBeVisible();
 await expect(form.locator('[name=experience]')).toHaveValue('Fixture experience');
 await expect(url).toHaveValue('https://fixture.example.test/video');await expect(goals).toHaveValue('Fixture goals');
 await submit.scrollIntoViewIfNeeded();await expect(submit).toBeInViewport();await expect(submit).toBeEnabled();
 await expect.poll(fits).toBe(true);
 expect(f.writes()).toBe(0);expect(f.payments()).toBe(0);
});

test('Mentorship package selection shows current terms before requesting a review',async({page})=>{
 await page.setViewportSize({width:320,height:780});
 const f=await fixture(page);
 await page.goto('/#/mentorship');
 const basic=page.locator('.mentor-public-plan').filter({has:page.getByRole('heading',{name:'Basic',exact:true})}),deep=page.locator('.mentor-public-plan').filter({has:page.getByRole('heading',{name:'Deep',exact:true})});
 await expect(basic).toContainText('$25');await expect(basic).toContainText('7 business days after payment');
 await expect(deep).toContainText('$40');await expect(deep).toContainText('10 business days after payment');
 await deep.locator('[data-mentor-entry=Deep]').click();await expect(page).toHaveURL(/#\/register$/);
 expect(f.writes()).toBe(0);expect(f.payments()).toBe(0);
 f.signIn();await page.goto('/#/mentorship');await page.reload();
 await deep.locator('[data-mentor-entry=Deep]').click();
 const form=page.locator('#studentMentorshipForm');
 await expect(form.locator('[name=package][value=Deep]')).toBeChecked();
 await expect(form.locator('.mentor-package-option').filter({has:page.locator('[name=package][value=Basic]')}).locator('.mentor-plan-price')).toHaveText('$25 USD · 7 business days after payment');
 await expect(form.locator('.mentor-package-option').filter({has:page.locator('[name=package][value=Deep]')}).locator('.mentor-plan-price')).toHaveText('$40 USD · 10 business days after payment');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 expect(f.writes()).toBe(0);expect(f.payments()).toBe(0);
});
