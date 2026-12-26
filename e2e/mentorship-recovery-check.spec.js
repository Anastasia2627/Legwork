import {test,expect} from '@playwright/test';
const url='https://example.test/student-video',goals='Improve controlled lines and smooth transitions';
async function fixture(page,{result='503',lang='en',modal=false}={}){
 let check='503',writes=[],gets=0,hold,release;
 const existing=modal?[{id:9,user_id:88,package:'Basic',status:'reviewed',video_url:'https://example.test/old'}]:[];
 const matched={id:19,user_id:88,package:'Deep',status:'awaiting_payment',video_url:url,goals};
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname;
  if(path==='/api/mentorships'&&req.method()==='POST'){
   writes.push(req.postDataJSON());
   if(result==='503')return r.fulfill({status:503,json:{error:'Temporary failure'}});
   if(result==='malformed')return r.fulfill({json:{}});
   if(result==='invalidQuote')return r.fulfill({status:201,json:{id:19,order_id:20,quote:{price_usd_cents:0,turnaround_business_days:0},message:'Malformed quote'}});
   check='matched';return r.fulfill({status:201,json:result==='quote'?{id:19,order_id:20,quote:{price_usd_cents:4200,turnaround_business_days:7},message:'Request saved. No payment was taken.'}:{id:19,order_id:null,quote:null,message:'Request saved.'}});
  }
  // The catalogue reads bookmarks through POST with an empty changes list.
  // Fulfill only that known read-equivalent request; any changes or payment
  // or other domain writes still fail the single-submission assertion.
  if(path==='/api/account/saved-classes'&&req.method()==='POST'){
   const input=req.postDataJSON();if(input.owner===88&&Array.isArray(input.changes)&&input.changes.length===0)return r.fulfill({json:{ids:[]}});
  }
  if(path==='/api/account/practice-collections'&&req.method()==='POST'){
   const input=req.postDataJSON();if(input.owner===88&&input.revision===undefined&&input.collections===undefined)return r.fulfill({json:{revision:0,collections:[]}});
  }
  if(req.method()!=='GET'){writes.push({unexpected:path});return r.fulfill({status:409,json:{error:'Outside isolated fixture'}})}
  if(path==='/api/dashboard'){
   gets++;const mode=gets===1?'empty':check;
   if(hold)await hold;
   if(mode==='503')return r.fulfill({status:503,json:{error:'Refresh failed'}});
   if(mode==='malformed')return r.fulfill({json:{}});
   const mentorships=mode==='matched'?[...existing,matched]:mode==='differentOwner'?[...existing,{...matched,user_id:89}]:existing;
   return r.fulfill({json:{enrollments:[],lessonAccess:[],progress:[],mentorships,orders:[]}})
  }
  const data={'/api/me':{user:{id:88,name:'Fixture learner',role:'student',instagram:'fixture'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/mentorship/offers':{offers:[]}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside isolated fixture'}});
 });
 await page.goto('/#/account?tab=reviews');
 if(modal)await page.locator('[data-mentor-new]').click();
 const form=page.locator('#studentMentorshipForm');await form.locator('[name=package][value=Deep]').check();
 await form.locator('[name=video_url]').fill(url);await form.locator('[name=goals]').fill(goals);await form.locator('[name=experience]').fill('Fixture experience');
 await form.locator('button[type=submit]').click();await expect.poll(()=>writes.length).toBe(1);
 return {form,writes,check:v=>check=v,gets:()=>gets,hold:()=>{hold=new Promise(r=>release=r)},release:()=>{release?.();hold=null}};
}
for(const [result,lang,modal] of [['503','en',false],['malformed','es',true],['invalidQuote','en',false]]){
 test('ambiguous mentorship '+result+' never erases the request or creates a quote',async({page})=>{
  const f=await fixture(page,{result,lang,modal}),form=f.form,submit=form.locator('button[type=submit]'),check=form.locator('[data-mentorship-recovery] button[data-check-mentorship]'),retry=form.locator('[data-retry-mentorship]');
  await expect(submit).toBeDisabled();await expect(form.locator('[name=goals]')).toHaveValue(goals);await expect(check).toBeVisible();
  await form.locator('[name=goals]').fill(goals+' / edit');
  for(const mode of ['503','malformed','differentOwner']){
   const count=f.gets();f.check(mode);await check.click();await expect.poll(()=>f.gets()).toBe(count+1);await expect(check).toBeEnabled();await expect(form.locator('[name=goals]')).toHaveValue(goals+' / edit');await expect(submit).toBeDisabled();await expect(retry).toBeHidden();
  }
  f.check('empty');await check.click();await expect(retry).toBeVisible();await expect(form.locator('[name=video_url]')).toHaveValue(url);await expect(form.locator('[name=goals]')).toHaveValue(goals+' / edit');await expect(submit).toBeDisabled();
  await retry.click();await expect(submit).toBeEnabled();expect(f.writes).toHaveLength(1);
  await expect(page).toHaveURL(/#\/account\?tab=reviews$/);
 });
}
test('read-only check finds a matching saved request without auto-submitting, charging, or discarding edited notes',async({page})=>{
 const f=await fixture(page),form=f.form;
 await form.locator('[name=goals]').fill(goals+' / local amendment');f.check('matched');await form.locator('[data-check-mentorship]').click();
 await expect(form.locator('[data-mentorship-recovery]')).toContainText('#19');await expect(form.locator('[name=goals]')).toHaveValue(goals+' / local amendment');await expect(form.locator('[data-retry-mentorship]')).toBeHidden();await expect(form.locator('button[type=submit]')).toBeDisabled();expect(f.writes).toHaveLength(1);
 await expect(form.locator('[data-open-mentorship-requests]')).toBeVisible();
 page.once('dialog',d=>d.dismiss());await form.locator('[data-open-mentorship-requests]').click();await expect(form.locator('[name=goals]')).toHaveValue(goals+' / local amendment');
});
test('complete manual acknowledgement retains the normal success flow',async({page})=>{
 const f=await fixture(page,{result:'success'});await expect(page.locator('.mentor-request-card')).toContainText('#19');expect(f.writes).toHaveLength(1);await expect(page).toHaveURL(/#\/account\?tab=reviews$/);
});

test('a complete quoted acknowledgement may open orders but never sends payment',async({page})=>{
 const f=await fixture(page,{result:'quote'});
 await expect(page).toHaveURL(/#\/account\?tab=orders$/);expect(f.writes).toHaveLength(1);
});
test('a late ledger read after explicitly leaving cannot alter a new request or route',async({page})=>{
 const f=await fixture(page),form=f.form;
 f.check('matched');f.hold();try{
  const count=f.gets();await form.locator('[data-check-mentorship]').click();await expect.poll(()=>f.gets()).toBe(count+1);
  page.once('dialog',dialog=>dialog.accept());await page.evaluate(()=>location.hash='#/shop');
  f.release();await expect(page.locator('.shop-catalog')).toBeVisible();await expect(form).toHaveCount(0);await expect(page).toHaveURL(/#\/shop$/);expect(f.writes).toHaveLength(1);
 }finally{f.release()}
});
