import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>page.addInitScript(()=>{window.YT={Player:class{constructor(_frame,{events}){queueMicrotask(()=>events.onReady({target:this}))}getAvailablePlaybackRates(){return [1]}getCurrentTime(){return 0}getDuration(){return 120}getPlayerState(){return 2}getVolume(){return 100}isMuted(){return false}getPlaybackRate(){return 1}setPlaybackRate(){}destroy(){}}}}));

test('Failed or stalled homework saves preserve the draft and never retry automatically',async({page})=>{
 const lesson={id:1,title:'Study recovery',kind:'Warm-up',level:'Beginner',duration:15,completed:false,homework_url:'',video_available:true,content:{}};
 await page.route('**/api/me',route=>route.fulfill({json:{user:{id:11,role:'student',name:'Test Student'}}}));
 await page.route('**/api/account/activity',route=>route.fulfill({json:{ok:true}}));
 await page.route('**/api/account/notifications',route=>route.fulfill({json:{items:[]}}));
 await page.route('**/api/account/saved-classes',route=>route.fulfill({json:{ids:[]}}));
 await page.route('**/api/account/practice-collections',route=>route.fulfill({json:{revision:0,collections:[]}}));
 await page.route('**/api/learning/1',route=>route.fulfill({json:{lesson,course:{id:1,title:'Legwork Lab',tier:'guru'},syllabus:[{id:1,title:lesson.title,duration:15,kind:'Warm-up',accessible:true,completed:false}]}}));
 await page.route('**/api/learning/1/materials',route=>route.fulfill({json:{materials:[]}}));
 await page.route('**/api/learning/1/playback',route=>route.fulfill({json:{provider:'youtube',ttl_ms:120000,lease_id:'a'.repeat(32),watermark:'LGW-'+'A'.repeat(20),video_id:'abcdefghijk'}}));
 await page.route('**/api/learning/playback/stop',route=>route.fulfill({json:{ok:true}}));
 await page.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({body:'<!doctype html><title>Video fixture</title>'}));
 let release,started,calls=0;
 const gate=new Promise(resolve=>{release=resolve});
 const seen=new Promise(resolve=>{started=resolve});
 await page.route('**/api/progress/1',async route=>{
  if(++calls===1){started();await gate;await route.abort().catch(()=>{});return}
  await route.fulfill({json:{ok:true,completed:false,homework_url:route.request().postDataJSON().homework_url}});
 });
 try{
  await page.goto('/#/study/1');
  await expect(page.locator('.study-title')).toHaveText(lesson.title);
  await page.getByRole('button',{name:'Play Study recovery'}).click();
  const frame=page.locator('#studyVideoHost iframe');
  await expect(frame).toHaveCount(1);
  await page.getByRole('tab',{name:'Homework'}).click();
  const input=page.locator('#homeworkUrl'),submit=page.locator('#studyHomeworkForm button');
  await input.fill('https://example.org/practice');
  await page.clock.install();
  await submit.click();
  await seen;
  await expect(submit).toBeDisabled();
  await page.clock.fastForward(19000);
  await expect(page.locator('.study-homework .study-save-status')).toContainText('Your changes may have been saved');
  await expect(submit).toBeEnabled();
  await expect(input).toHaveValue('https://example.org/practice');
  await expect(frame).toHaveCount(1);
  expect(calls).toBe(1);
  await submit.click();
  await expect(page.locator('.study-homework .study-save-status')).toHaveText('Homework link saved');
  expect(calls).toBe(2);
  await expect(frame).toHaveCount(1);
 }finally{release()}
});

test('An interrupted private note save checks the server before retrying and retains newer typed text',async({page})=>{
 const lesson={id:1,title:'Private note recovery',kind:'Warm-up',level:'Beginner',duration:15,completed:false,homework_url:'',video_available:true,content:{}};
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/me',route=>route.fulfill({json:{user:{id:11,role:'student',name:'Test Student'}}}));
 await page.route('**/api/account/activity',route=>route.fulfill({json:{ok:true}}));
 await page.route('**/api/account/notifications',route=>route.fulfill({json:{items:[]}}));
 await page.route('**/api/account/saved-classes',route=>route.fulfill({json:{ids:[]}}));
 await page.route('**/api/account/practice-collections',route=>route.fulfill({json:{revision:0,collections:[]}}));
 await page.route('**/api/learning/1',route=>route.fulfill({json:{lesson,course:{id:1,title:'Legwork Lab',tier:'guru'},syllabus:[{id:1,title:lesson.title,duration:15,kind:'Warm-up',accessible:true,completed:false}]}}));
 let note={body:'Original',revision:1},writes=0,reads=0,release,started;
 const gate=new Promise(resolve=>release=resolve),seen=new Promise(resolve=>started=resolve);
 await page.route('**/api/learning/1/notes',async route=>{
  if(route.request().method()==='GET'){reads++;return route.fulfill({json:{note}})}
  const data=route.request().postDataJSON();
  expect(data.expected_revision).toBe(note.revision);
  note={body:data.body,revision:note.revision+1};
  if(++writes===1){started();await gate;await route.abort().catch(()=>{});return}
  return route.fulfill({json:{note}});
 });
 try{
  await page.goto('/#/study/1');
  await page.getByRole('tab',{name:'Notes'}).click();
  const field=page.locator('#studyPrivateNote'),pane=page.locator('#study-tab-notes'),save=pane.getByRole('button',{name:'Save note',exact:true}),check=pane.getByRole('button',{name:'Check saved note'});
  await expect(field).toHaveValue('Original');
  await expect(check).toBeHidden();
  await field.fill('First change');
  await page.clock.install();
  await save.click();await seen;
  await field.fill('First change and more');
  await page.clock.fastForward(19000);
  await expect(check).toBeVisible();
  await expect(save).toBeDisabled();
  await expect(field).toHaveValue('First change and more');
  expect(writes).toBe(1);
  await check.click();
  await expect(check).toBeHidden();
  await expect(save).toBeEnabled();
  await expect(field).toHaveValue('First change and more');
  await expect(pane.getByRole('status')).toHaveText('Unsaved changes');
  expect(reads).toBe(2);expect(writes).toBe(1);
  await save.click();
  await expect(pane.getByRole('status')).toHaveText('Saved');
  expect(note.body).toBe('First change and more');
  expect(writes).toBe(2);
 }finally{release()}
});
