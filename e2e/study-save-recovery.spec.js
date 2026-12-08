import {test,expect} from '@playwright/test';

test('Failed or stalled homework saves preserve the draft and never retry automatically',async({page})=>{
 const lesson={id:1,title:'Study recovery',kind:'Warm-up',level:'Beginner',duration:15,completed:false,homework_url:'',video_available:true,content:{}};
 await page.route('**/api/me',route=>route.fulfill({json:{user:{id:11,role:'student',name:'Test Student'}}}));
 await page.route('**/api/account/activity',route=>route.fulfill({json:{ok:true}}));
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
