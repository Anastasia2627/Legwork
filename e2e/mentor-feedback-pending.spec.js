import {test,expect} from '@playwright/test';

async function fixture(page,{draft=false,fail=false,lang='en'}={}){
 const writes=[];let release,finishReload,refreshHeld=false,saved='',version=0;
 const hold=new Promise(r=>release=r),holdList=new Promise(r=>finishReload=r);
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname;
  const entry={id:7,status:saved&&!draft?'answered':'paid',package:'Deep',name:'Fixture student',email:'fixture@example.test',feedback:saved,recommendations:[]};
  if(path==='/api/admin/mentorship-queue'){
   if(writes.length&&!draft&&!fail){refreshHeld=true;await holdList}
   return r.fulfill({json:{count:1,requests:[entry],totals:{paid:1},has_more:false}});
  }
  if(path==='/api/admin/mentorships/7/draft'&&req.method()==='GET')return r.fulfill({json:{draft:version?{revision:version,feedback:saved,recommendations:[]}:null}});
  if((path==='/api/admin/mentorships/7/draft'&&req.method()==='PUT')||(path==='/api/admin/mentorships/7'&&req.method()==='PATCH')){
   const payload=req.postDataJSON();writes.push([req.method(),payload]);await hold;
   if(fail)return r.fulfill({status:409,json:{error:'Feedback changed; review before retrying'}});
   saved=payload.feedback;version++;return r.fulfill({json:{ok:true,revision:version}});
  }
  const course={id:1,title:'Fixture course'},lesson={id:2,title:'Fixture lesson',course_id:1,published:1};
  const data={'/api/me':{user:{id:20,name:'Teacher',role:'admin'}},'/api/admin/overview':{counts:{},users:[],orders:[],mentorships:[],courses:[course],lessons:[lesson]},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}},'/api/content':{pages:{},documents:{}},'/api/account/notifications':{items:[]},'/api/admin/attention':{items:[]}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside local fixture'}});
 });
 await page.goto('/#/admin/mentorship');await page.locator('[data-open-mentor="7"]').first().click();
 const form=page.locator('[data-review-editor]'),text=form.locator('textarea'),select=form.locator('select');
 await text.fill('First observation');await form.locator('summary').click();await select.selectOption('lesson:2');
 if(draft)await form.locator('[data-save-draft]').click();
 else{page.once('dialog',d=>d.accept());await form.locator('[type=submit]').click()}
 await expect.poll(()=>writes.length).toBe(1);
 return {writes,release,finishReload,refreshHeld:()=>refreshHeld,form,text,select};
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
