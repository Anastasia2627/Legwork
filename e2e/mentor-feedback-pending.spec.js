import {test,expect} from '@playwright/test';

async function fixture(page,{draft=false,fail=false,lang='en',timeout=false,committed=false,checkFail=false,conflict=''}={}){
 const writes=[];let release,finishReload,refreshHeld=false,saved='',version=0,reviewReads=0,recommendations=[];
 const hold=new Promise(r=>release=r),holdList=new Promise(r=>finishReload=r);
 if(timeout)await page.clock.install();
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname;
  const entry={id:7,status:saved&&!draft?'answered':'paid',package:'Deep',name:'Fixture student',email:'fixture@example.test',feedback:saved,recommendations};
  if(path==='/api/admin/mentorship-queue'){
   if(writes.length&&timeout){reviewReads++;if(conflict==='published')return r.fulfill({json:{requests:[{...entry,status:'answered',feedback:'Different teacher feedback',recommendations:[]}]}})}
   if(writes.length&&!draft&&!fail&&!timeout){refreshHeld=true;await holdList}
   return r.fulfill({json:{count:1,requests:[entry],totals:{paid:1},has_more:false}});
  }
  if(path==='/api/admin/mentorships/7/draft'&&req.method()==='GET'){
   if(writes.length&&timeout){reviewReads++;if(checkFail)return r.fulfill({status:503,json:{error:'Unavailable for check'}});if(conflict==='malformed')return r.fulfill({json:{draft:{revision:4,feedback:17,recommendations:[]}}});if(conflict==='draft')return r.fulfill({json:{draft:{revision:3,feedback:'Other teacher text',recommendations:[]}}})}
   return r.fulfill({json:{draft:draft&&version?{revision:version,feedback:saved,recommendations}:null}});
  }
  if((path==='/api/admin/mentorships/7/draft'&&req.method()==='PUT')||(path==='/api/admin/mentorships/7'&&req.method()==='PATCH')){
   const payload=req.postDataJSON();writes.push([req.method(),payload]);if(timeout&&committed){saved=payload.feedback;version++;recommendations=payload.recommendations}await hold;
   if(timeout){try{await r.fulfill({json:{ok:true,revision:1}})}catch{}return}
   if(fail)return r.fulfill({status:409,json:{error:'Feedback changed; review before retrying'}});
   saved=payload.feedback;recommendations=payload.recommendations;version++;return r.fulfill({json:{ok:true,revision:version}});
  }
  const course={id:1,title:'Fixture course'},lesson={id:2,title:'Fixture lesson',course_id:1,published:1};
  const data={'/api/me':{user:{id:20,name:'Teacher',role:'admin'}},'/api/admin/overview':{counts:{},users:[],orders:[],mentorships:[],courses:[course],lessons:[lesson]},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}},'/api/content':{pages:{},documents:{}},'/api/account/notifications':{items:[]},'/api/admin/attention':{items:[]}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside local fixture'}});
 });
 await page.goto('/#/admin/mentorship');await page.locator('[data-open-mentor="7"]').first().click();
 const form=page.locator('[data-review-editor]'),text=form.locator('textarea'),select=form.locator('select');
 await text.fill('First observation');await form.locator('.studio-review-recommendations summary').click();await select.selectOption('lesson:2');
 if(draft)await form.locator('[data-save-draft]').click();
 else{page.once('dialog',d=>d.accept());await form.locator('[type=submit]').click()}
 await expect.poll(()=>writes.length).toBe(1);
 return {writes,release,finishReload,reviewReads:()=>reviewReads,refreshHeld:()=>refreshHeld,form,text,select};
}

for(const [action,fail,lang] of [['publish',false,'uk'],['publish',true,'es'],['draft',false,'en'],['draft',true,'uk']]){
 test(action+' locks only the submitted snapshot until settled / '+lang,async({page})=>{
  const draft=action==='draft',f=await fixture(page,{draft,fail,lang});
  try{
   await expect(f.text).not.toBeEditable();await expect(f.select).toBeDisabled();await expect(f.form.locator('[type=submit]')).toBeDisabled();
   await f.text.focus();await page.keyboard.type('Second correction');await expect(f.text).toHaveValue('First observation');
   expect(f.writes).toEqual([[draft?'PUT':'PATCH',{feedback:'First observation',recommendations:[{kind:'lesson',id:2}],[draft?'expected_revision':'expected_draft_revision']:0}]]);
   f.release();
   if(fail){
    await expect(f.text).toBeEditable();await expect(f.select).toBeEnabled();await expect(f.text).toHaveValue('First observation');await expect(f.select).toHaveValues(['lesson:2']);
    await expect(f.form.locator('[data-save-status]')).toHaveAttribute('role','alert');await expect(f.form.locator('[data-save-status]')).not.toBeEmpty();
    await expect(f.form.locator('[type=submit]')).toBeEnabled();
   }else if(draft){
    await expect(f.text).toBeEditable();await expect(f.select).toBeEnabled();await expect(f.form.locator('[data-save-draft]')).toBeDisabled();await expect(f.text).toHaveValue('First observation');
   }else{
    await expect.poll(f.refreshHeld).toBe(true);await expect(f.text).not.toBeEditable();await expect(f.select).toBeDisabled();
    f.finishReload();await expect(f.form).toHaveCount(0);
    await page.locator('[data-open-mentor="7"]').first().click();await expect(f.text).toHaveValue('First observation');
   }
   expect(f.writes).toHaveLength(1);
  }finally{f.release();f.finishReload()}
 });
}


for(const [draft,committed,checkFail] of [[false,true,false],[false,false,false],[true,true,false],[true,false,true]]){
 test('timeout checks without resending: '+[draft,committed,checkFail].join('/'),async({page})=>{
  const f=await fixture(page,{draft,timeout:true,committed,checkFail});
  try{
   await page.clock.fastForward(31000);
   const check=f.form.locator('[data-verify-feedback]'),send=f.form.locator('[type=submit]'),save=f.form.locator('[data-save-draft]'),status=f.form.locator('[data-save-status]');
   await expect(status).toContainText('Save not confirmed');await expect(check).toBeEnabled();
   await expect(send).toBeDisabled();await expect(save).toBeDisabled();await expect(f.text).toHaveValue('First observation');
   await f.text.fill('First observation, plus a correction');await f.form.evaluate(f=>f.requestSubmit());
   expect(f.writes).toHaveLength(1);expect(f.reviewReads()).toBe(0);
   await check.click();
   if(checkFail){await expect(check).toBeEnabled();await expect(status).toContainText('Could not verify');await expect(send).toBeDisabled();await expect(save).toBeDisabled()}
   else{await expect(check).toBeHidden();await expect(status).toContainText(committed?'matches what you submitted':'does not match yet');await expect(send).toBeEnabled()}
   await expect(f.text).toHaveValue('First observation, plus a correction');
   if(!draft&&committed){await f.text.fill('First observation');await expect(send).toBeDisabled();await f.form.evaluate(f=>f.requestSubmit())}
   expect(f.writes).toHaveLength(1);expect(f.reviewReads()).toBeGreaterThan(0);
  }finally{f.release();f.finishReload()}
 });
}


for(const [draft,conflict] of [[true,'draft'],[false,'draft'],[false,'published']]){
 test('timeout never silently adopts unseen '+conflict+' after '+(draft?'draft':'publish'),async({page})=>{
  const f=await fixture(page,{draft,timeout:true,conflict});
  try{
   await page.clock.fastForward(31000);const check=f.form.locator('[data-verify-feedback]');
   await check.click();await expect(f.form.locator('[data-save-status]')).toContainText('different version');
   await f.form.locator('[data-saved-snapshot] summary').click();await expect(f.form.locator('[data-saved-snapshot]')).toContainText(conflict==='draft'?'Other teacher text':'Different teacher feedback');
   await expect(f.text).toHaveValue('First observation');await expect(f.form.locator('[data-save-draft]')).toBeDisabled();await expect(f.form.locator('[type=submit]')).toBeDisabled();
   await f.form.evaluate(f=>f.requestSubmit());expect(f.writes).toHaveLength(1);await expect(check).toBeEnabled();
  }finally{f.release();f.finishReload()}
 });
}


test('invalid but successful verification cannot clear an uncertain send',async({page})=>{
 const f=await fixture(page,{draft:true,timeout:true,conflict:'malformed'});
 try{
  await page.clock.fastForward(31000);await f.form.locator('[data-verify-feedback]').click();
  await expect(f.form.locator('[data-save-status]')).toContainText('Could not verify');
  await expect(f.form.locator('[data-save-draft]')).toBeDisabled();await expect(f.form.locator('[type=submit]')).toBeDisabled();expect(f.writes).toHaveLength(1);
 }finally{f.release();f.finishReload()}
});
