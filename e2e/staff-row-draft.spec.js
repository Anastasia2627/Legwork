import {test,expect} from '@playwright/test';
async function fixture(page,role,{reject=false,lang='en',invalid=false}={}){
 let release;const pending=new Promise(r=>release=r);const writes=[],reads=[];
 const lessons=[{id:31,title:'Lesson A',duration:12},{id:32,title:'Lesson B',duration:16}];
 const homework=[{user_id:51,lesson_id:31,name:'Student A',title:'Lesson A',homework_url:'https://example.test/a',feedback:null},{user_id:52,lesson_id:32,name:'Student B',title:'Lesson B',homework_url:'https://example.test/b',feedback:null}];
 const staff={course_id:7,role};
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname,method=req.method();
  if(path.startsWith('/api/staff/lessons/')||path.includes('/api/staff/homework/')){
   const data=req.postDataJSON();writes.push({method,path,data});
   if(writes.length===1)await pending;
   if(reject)return r.fulfill({status:409,json:{error:'Draft changed'}});
   if(invalid)return r.fulfill({json:{}});
   if(role==='editor'){const l=lessons.find(l=>l.id===Number(path.split('/').pop()));l.title=data.title.trim();l.duration=data.duration}
   else{const h=homework.find(h=>h.user_id===Number(path.split('/')[4]));h.feedback=data.feedback.trim()}
   return r.fulfill({json:{ok:true}});
  }
  if(path==='/api/staff/work')reads.push(path);
  const data={'/api/me':{user:{id:99,name:'Synthetic staff',email:'staff@example.test',role:'student',staff,staff_mfa:true},features:{staff:true}},'/api/staff/mfa/status':{enabled:true},'/api/staff/work':{role,course:{id:7,title:'Fixture course'},lessons,homework},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]}};
  return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside isolated fixture'}});
 });
 page.on('dialog',d=>d.accept());
 await page.goto('/#/shop');await expect(page.locator('.shop-catalog')).toBeVisible();
 await page.evaluate(()=>{location.hash='#/account?tab=staff'});
 const selector=role==='editor'?'[data-draft]':'[data-review]';
 const rows=page.locator(selector);await expect(rows).toHaveCount(2);
 const a=rows.nth(0),b=rows.nth(1),field=role==='editor'?'[name=title]':'[name=feedback]';
 const submit=async row=>{
  await row.locator('button[type=submit],button:not([type])').click();
 };
 const settle=async()=>{
  const response=page.waitForResponse(r=>/\/api\/staff\/(lessons|homework)\//.test(r.url()));
  release();await response;await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 };
 return {a,b,field,submit,writes,reads,release,settle,role};
}
for(const role of ['editor','mentor']){
 test('staff '+role+' confirms one row without erasing another draft',async({page})=>{
  const f=await fixture(page,role);
  // Keep identity by explicit ID, even after the other row is replaced.
  const b=page.locator(role==='editor'?'[data-draft="32"]':'[data-review="52:32"]').locator(f.field);
  try{
   await f.a.locator(f.field).fill('  First saved draft  ');
   await f.b.locator(f.field).fill('Second unsaved draft');
   await f.submit(f.a);await expect.poll(()=>f.writes.length).toBe(1);
   await b.fill('Second draft still being edited');await b.focus();
   await f.settle();
   await expect(b).toHaveValue('Second draft still being edited');
   await expect(b).toBeFocused();expect(f.reads).toHaveLength(1);
   expect(f.writes).toHaveLength(1);
   if(role==='editor'){
    await expect(f.a.locator(f.field)).toHaveValue('First saved draft');
    await f.a.locator(f.field).fill('Further edit');
    await f.submit(f.a);await expect.poll(()=>f.writes.length).toBe(2);
    expect(f.writes[1].data.expected_title).toBe('First saved draft');
    expect(f.writes[1].data.expected_duration).toBe(12);
   }else{
    await expect(page.locator('[data-review="51:31"]')).toHaveCount(0);
    await expect(page.locator('#staffMount')).toContainText('First saved draft');
   }
  }finally{f.release()}
 });
 for(const [invalid,lang] of [[false,'es'],[true,'uk']])test('staff '+role+' retains drafts on '+(invalid?'ambiguous receipt':'conflict')+' / '+lang,async({page})=>{
   const f=await fixture(page,role,{reject:!invalid,invalid,lang});
   try{
    await f.a.locator(f.field).fill('First local draft');await f.b.locator(f.field).fill('Second local draft');await f.submit(f.a);await expect.poll(()=>f.writes.length).toBe(1);
    await expect(f.a.locator(f.field)).toHaveAttribute('readonly','');await expect(f.b.locator(f.field)).toBeEditable();
    await f.a.evaluate(form=>form.requestSubmit());await f.settle();
    await expect(f.a.locator(f.field)).toBeEditable();await expect(f.a.locator(f.field)).toHaveValue('First local draft');await expect(f.b.locator(f.field)).toHaveValue('Second local draft');await expect(f.a.locator('[role=alert]')).toBeVisible();expect(f.writes).toHaveLength(1);
    if(invalid)await expect(f.a.locator('[role=alert]')).toContainText('Не вдалося підтвердити збереження');
   }finally{f.release()}
 });
 test('staff '+role+' late response cannot modify newly opened workspace',async({page})=>{
  const f=await fixture(page,role);
  try{
   await f.a.locator(f.field).fill('First local draft');await f.submit(f.a);await expect.poll(()=>f.writes.length).toBe(1);
   await page.goBack();await expect(page.locator('.shop-catalog')).toBeVisible();
   await page.evaluate(()=>{location.hash='#/account?tab=staff'});
   await f.a.locator(f.field).fill('New workspace draft');await f.settle();
   await expect(f.a.locator(f.field)).toHaveValue('New workspace draft');expect(f.writes).toHaveLength(1);expect(f.reads).toHaveLength(2);
  }finally{f.release()}
 });
 test('staff '+role+' late acknowledgement does not replace another route',async({page})=>{
  const f=await fixture(page,role);
  try{
   await f.a.locator(f.field).fill('First local draft');await f.submit(f.a);await expect.poll(()=>f.writes.length).toBe(1);
   await page.goBack();await expect(page.locator('.shop-catalog')).toBeVisible();
   await f.settle();await expect(page).toHaveURL(/#\/shop$/);await expect(page.locator('.shop-catalog')).toBeVisible();await expect(page.locator('#staffMount')).toHaveCount(0);expect(f.writes).toHaveLength(1);
  }finally{f.release()}
 });
}
