import {test,expect} from '@playwright/test';
test('Homework draft survives refused navigation and confirmed attachment needs only a read retry',async({page})=>{
 const course={id:1,title:'Fixture course',slug:'fixture',tier:'guru'};
 const lesson=id=>({id,course_id:1,title:'Fixture lesson '+id,accessible:true,completed:false,free:false,content:{},duration:12,homework_url:''});
 const lessons=[lesson(24),lesson(25)];
 let writes=0,reads=0,saved=false,release;
 const gate=new Promise(resolve=>{release=resolve});
 let releaseRead;const readGate=new Promise(resolve=>{releaseRead=resolve});
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/learning/24/homework-file'&&request.method()==='POST'){writes++;await gate;saved=true;return route.fulfill({json:{ok:true,homework_url:'/api/learning/homework-files/24'}})}
  if(path==='/api/learning/24'||path==='/api/learning/25'){
   const id=Number(path.split('/').pop());
   if(id===24){reads++;if(saved&&reads===2)return route.fulfill({status:503,json:{error:'Fixture read failure'}});if(saved&&reads===3)await readGate}
   return route.fulfill({json:{lesson:{...lesson(id),homework_url:id===24&&saved?'/api/learning/homework-files/24':''},course,syllabus:lessons}});
  }
  if(path.endsWith('/notes'))return route.fulfill({json:{note:{body:'',revision:0}}});
  if(path.endsWith('/materials'))return route.fulfill({json:{materials:[]}});
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/activity':{ok:true}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/study/24?tab=homework');
 const file=page.locator('#studyUploadFile'),submit=page.locator('#studyFileUploadForm button[type=submit]');
 await expect(file).toBeVisible();
 await file.setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nfixture')});
 page.once('dialog',dialog=>dialog.dismiss());
 await page.evaluate(()=>location.hash='#/study/25');
 await expect(page).toHaveURL(/#\/study\/24\?tab=homework$/);
 expect(await file.evaluate(node=>node.files.length)).toBe(1);
 await submit.click();
 try{
  await expect.poll(()=>writes).toBe(1);
  await expect(file).toBeDisabled();
  await page.evaluate(()=>location.hash='#/study/25');
  await expect(page).toHaveURL(/#\/study\/24\?tab=homework$/);
 }finally{release()}
 const retry=page.locator('#studyRefreshRequired button');
 await expect(retry).toBeVisible();
 await expect(submit).toBeDisabled();
 await retry.click();
 try{
  await expect.poll(()=>reads).toBe(3);
  await page.locator('#study-tab-button-notes').click();
  await page.locator('#studyPrivateNote').fill('Latest draft while reload waits');
 }finally{releaseRead()}
 await expect(page.locator('#studyPrivateNote')).toHaveValue('Latest draft while reload waits');
 await page.locator('#study-tab-button-homework').click();
 await expect(page.locator('.study-private-attachment')).toBeVisible();
 expect(writes).toBe(1);
 await file.setInputFiles({name:'other.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nfixture 2')});
 page.once('dialog',dialog=>dialog.accept());
 await page.evaluate(()=>location.hash='#/study/25');
 await expect(page.locator('.study-title')).toContainText('Fixture lesson 25');
 expect(writes).toBe(1);
});

test('Quick homework sheet retains unsent submission and prevents editing a pending request',async({page})=>{
 const course={id:1,title:'Fixture course',slug:'fixture',tier:'guru'};
 const lesson={id:24,course_id:1,title:'Fixture lesson',duration:12,homework_url:'',content:{homework:'Practice'},free:false,completed:false};
 let writes=0,release;const gate=new Promise(resolve=>{release=resolve});
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/progress/24'&&request.method()==='POST'){writes++;await gate;return route.fulfill({status:409,json:{error:'Fixture rejected'}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/dashboard':{enrollments:[course],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/homework-reviews':{reviews:[]},'/api/learning/24':{lesson,course,syllabus:[lesson]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/account?tab=homework');
 await page.locator('[data-homework-id="24"]').click();
 const sheet=page.locator('#homeworkSheet'),input=sheet.locator('[name=video_url]'),file=sheet.locator('[name=practice_file]'),submit=sheet.locator('[type=submit]');
 await input.fill('https://example.test/draft');
 page.once('dialog',dialog=>dialog.dismiss());
 await sheet.locator('[data-homework-close]').click();
 await expect(input).toHaveValue('https://example.test/draft');
 page.once('dialog',dialog=>dialog.dismiss());
 await page.evaluate(()=>location.hash='#/account?tab=lessons');
 await expect(page).toHaveURL(/#\/account\?tab=homework$/);await expect(sheet).toBeVisible();
 await submit.click();
 try{
  await expect.poll(()=>writes).toBe(1);await expect(input).toBeDisabled();await expect(file).toBeDisabled();
  await page.evaluate(()=>location.hash='#/account?tab=lessons');
  await expect(page).toHaveURL(/#\/account\?tab=homework$/);
 }finally{release()}
 await expect(input).toBeEnabled();await expect(file).toBeEnabled();await expect(input).toHaveValue('https://example.test/draft');
 page.once('dialog',dialog=>dialog.accept());
 await page.keyboard.press('Escape');await expect(sheet).toBeHidden();expect(writes).toBe(1);
});

test('Guru retains an unsaved homework URL while confirming lesson completion',async({page})=>{
 const course={id:1,title:'Fixture',tier:'guru'},lesson={id:24,course_id:1,title:'Fixture lesson',accessible:true,completed:false,free:false,content:{},duration:12,homework_url:''};
 let completed=false,writes=0;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/progress/24'&&request.method()==='POST'){writes++;expect(Object.keys(request.postDataJSON())).toEqual(['completed']);completed=request.postDataJSON().completed;return route.fulfill({json:{ok:true,completed,homework_url:''}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/account/activity':{ok:true},'/api/account/saved-classes':{ids:[]},'/api/learning/24':{lesson:{...lesson,completed},course,syllabus:[{...lesson,completed}]},'/api/learning/24/notes':{note:{body:'',revision:0}}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/study/24?tab=homework');
 const input=page.locator('#homeworkUrl'),complete=page.locator('#studyComplete');
 await input.fill('https://example.test/unsaved-draft');
 await complete.click();await expect(complete).toContainText('Completed');await expect(input).toHaveValue('https://example.test/unsaved-draft');
 await complete.click();await expect(complete).toContainText('Mark as completed');await expect(input).toHaveValue('https://example.test/unsaved-draft');expect(writes).toBe(2);
});
