import {test,expect} from '@playwright/test';

// Real lease lifecycle, synthetic iframe and JS transport only.
test.beforeEach(async({page})=>page.addInitScript(()=>{window.YT={Player:class{constructor(_frame,{events}){queueMicrotask(()=>events.onReady({target:this}))}getAvailablePlaybackRates(){return [1]}getCurrentTime(){return 0}getDuration(){return 120}getPlayerState(){return 2}getVolume(){return 100}isMuted(){return false}getPlaybackRate(){return 1}setPlaybackRate(){}destroy(){}}}}));

test('Structured classroom displays source sections and opens clips only on request',async({page})=>{
 const lesson={id:2,title:'Leg Throw Over the Pole',category:'Legwork',kind:'Element',level:'Beginner',duration:15,equipment:'Pole',video_url:null,completed:false,homework_url:'',teacher_feedback:'',content:{group:'tutorial',intro:'Welcome to the class.',intro_videos:[],preparation_notes:'',preparation:[{title:'Warm up',url:'https://youtu.be/abcdefghijk'}],tutorial_notes:'Watch closely.',tutorials:[{title:'Main tutorial',url:'https://youtu.be/lmnopqrstuv'},{title:'Second tutorial',url:'https://youtu.be/zyxwvutsrqp'}],homework:'Practise the move.',examples:[{title:'Example',url:'https://youtu.be/abcdefghijk'}],closing:'See you next time.',closing_videos:[]}};
 await page.route('**/api/me',route=>route.fulfill({json:{user:{id:11,role:'student',name:'Test Student'}}}));
 await page.route('**/api/account/activity',route=>route.fulfill({json:{ok:true}}));
 await page.route('**/api/account/notifications',route=>route.fulfill({json:{items:[]}}));
 await page.route('**/api/account/saved-classes',route=>route.fulfill({json:{ids:[]}}));
 await page.route('**/api/account/practice-collections',route=>route.fulfill({json:{revision:0,collections:[]}}));
 await page.route('**/api/learning/2',route=>route.fulfill({json:{lesson,course:{id:1,title:'Legwork Lab',tier:'guru'},syllabus:[{id:1,title:'Preparation',duration:10,kind:'Warm-up',completed:false,accessible:true,curriculum_group:'prestart'},{id:2,title:lesson.title,duration:15,kind:'Element',completed:false,accessible:true,curriculum_group:'tutorial'}]}}));
 await page.route('**/api/learning/2/materials',route=>route.fulfill({json:{materials:[]}}));
 const requested=[];
 await page.route('**/api/learning/2/playback',async route=>{
  const clip=route.request().postDataJSON().clip;requested.push(clip);
  await route.fulfill({json:{provider:'youtube',ttl_ms:120000,lease_id:'a'.repeat(32),watermark:'LGW-'+'A'.repeat(20),video_id:clip==='tutorials-1'?'zyxwvutsrqp':'abcdefghijk'}});
 });
 await page.route('**/api/learning/playback/stop',route=>route.fulfill({json:{ok:true}}));
 await page.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({body:'<!doctype html><title>Video fixture</title>'}));
 await page.goto('/#/study/2');
 await expect(page.locator('.study-title')).toContainText(lesson.title);
 await expect(page.locator('.study-group-heading')).toHaveCount(2);
 const syllabusToggle=page.locator('#toggleSyllabus'),sidebar=page.locator('#studySidebar');
 const mobileSyllabus=await page.evaluate(()=>matchMedia('(max-width:850px)').matches);
 if(mobileSyllabus){await expect(syllabusToggle).toHaveAttribute('aria-expanded','false');await syllabusToggle.click();await expect(sidebar).toBeVisible();}
 else{await expect(syllabusToggle).toHaveAttribute('aria-expanded','true');await expect(sidebar).toBeVisible();}
 await expect(sidebar.getByRole('progressbar',{name:'Course progress'})).toHaveAttribute('aria-valuenow','0');
 if(mobileSyllabus){await sidebar.locator('[data-study-syllabus-close]').click();await expect(syllabusToggle).toBeFocused();}
 await expect(page.locator('.study-primary-video')).toBeVisible();
 await expect(page.getByRole('tab',{name:'Lesson'})).toHaveAttribute('aria-selected','true');
 await expect(page.locator('.study-instruction')).toHaveCount(4);
 await expect(page.locator('#study-tab-homework')).toContainText('Practise the move.');
 const clips=page.locator('.study-clip-row[data-study-video-select]');
 await expect(clips).toHaveCount(4);
 await expect(page.locator('.study-content iframe')).toHaveCount(0);
 expect(requested).toEqual([]);
 await page.locator('.study-clip-row[data-study-video-select="preparation-0"]').click();
 await expect(page.locator('.study-content iframe')).toHaveCount(1);
 await page.locator('.study-clip-row[data-study-video-select="tutorials-1"]').click();
 await expect(page.locator('.study-content iframe')).toHaveCount(1);
 await expect(page.locator('.study-content iframe')).toHaveAttribute('title','Second tutorial · Legwork');
 await expect(page.locator('.study-clip-row[data-study-video-select="preparation-0"]')).toBeVisible();
 await expect(page.locator('.study-clip-row[data-study-video-select="tutorials-1"]')).toHaveAttribute('aria-pressed','true');
 expect(requested).toEqual(['preparation-0','tutorials-1']);
 await expect(page.locator('#studyComplete')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2)).toBe(true);
});


test('Slow or unavailable study notes do not block playback and can be retried independently',async({page})=>{
 const lesson={id:2,title:'Independent materials',kind:'Element',level:'Beginner',duration:15,video_available:true,completed:false,homework_url:'',content:{}};
 await page.route('**/api/me',route=>route.fulfill({json:{user:{id:11,role:'student',name:'Test Student'}}}));
 await page.route('**/api/account/activity',route=>route.fulfill({json:{ok:true}}));
 await page.route('**/api/account/notifications',route=>route.fulfill({json:{items:[]}}));
 await page.route('**/api/account/saved-classes',route=>route.fulfill({json:{ids:[]}}));
 await page.route('**/api/account/practice-collections',route=>route.fulfill({json:{revision:0,collections:[]}}));
 await page.route('**/api/learning/2',route=>route.fulfill({json:{lesson,course:{id:1,title:'Legwork Lab',tier:'self'},syllabus:[{id:2,title:lesson.title,duration:15,kind:'Element',accessible:true}]}}));
 let finishFirst;
 const firstResponse=new Promise(resolve=>{finishFirst=resolve});
 let attempts=0;
 await page.route('**/api/learning/2/materials',async route=>{
  if(++attempts===1){await firstResponse;await route.fulfill({status:503,json:{error:'Unavailable'}});return}
  await route.fulfill({json:{materials:[{id:17,title:'Practice checklist',bytes:2048}]}});
 });
 await page.route('**/api/learning/2/playback',route=>route.fulfill({json:{provider:'youtube',ttl_ms:120000,lease_id:'a'.repeat(32),watermark:'LGW-'+'A'.repeat(20),video_id:'abcdefghijk'}}));
 await page.route('**/api/learning/playback/stop',route=>route.fulfill({json:{ok:true}}));
 await page.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({body:'<!doctype html><title>Video fixture</title>'}));
 try{
  await page.goto('/#/study/2');
  await expect(page.locator('.study-title')).toHaveText(lesson.title);
  await expect(page.locator('.study-material-state')).toHaveAttribute('aria-busy','true');
  await page.getByRole('button',{name:'Play Independent materials'}).click();
  const frame=page.locator('#studyVideoHost iframe');
  await expect(frame).toHaveCount(1);
  expect(attempts).toBe(0);
  await page.getByRole('tab',{name:'Materials'}).click();
  await expect.poll(()=>attempts).toBe(1);
  finishFirst();
  await expect(page.locator('.study-material-state')).toContainText('Study notes could not be loaded');
  await page.getByRole('button',{name:'Retry study notes'}).click();
  await expect(page.getByRole('link',{name:/Practice checklist/})).toHaveAttribute('href','/api/learning/materials/17/download');
  await expect(page.locator('.study-material-state')).toHaveAttribute('aria-busy','false');
  await expect(frame).toHaveCount(1);
  expect(attempts).toBe(2);
 }finally{finishFirst()}
});


for(const scenario of ['recover','deny','expire']){
 test('Playback renewal: '+scenario,async({page})=>{
  const lesson={id:2,title:'Playback renewal',kind:'Element',level:'Beginner',duration:15,video_available:true,completed:false,homework_url:'',content:{}};
  await page.clock.install();
  await page.route('**/api/me',route=>route.fulfill({json:{user:{id:11,role:'student',name:'Test Student'}}}));
 await page.route('**/api/account/activity',route=>route.fulfill({json:{ok:true}}));
 await page.route('**/api/account/notifications',route=>route.fulfill({json:{items:[]}}));
 await page.route('**/api/account/saved-classes',route=>route.fulfill({json:{ids:[]}}));
 await page.route('**/api/account/practice-collections',route=>route.fulfill({json:{revision:0,collections:[]}}));
  await page.route('**/api/learning/2',route=>route.fulfill({json:{lesson,course:{id:1,title:'Legwork Lab',tier:'self'},syllabus:[{id:2,title:lesson.title,duration:15,kind:'Element',accessible:true}]}}));
  await page.route('**/api/learning/2/materials',route=>route.fulfill({json:{materials:[]}}));
  await page.route('**/api/learning/2/playback',route=>route.fulfill({json:{provider:'youtube',ttl_ms:scenario==='expire'?40000:120000,lease_id:'a'.repeat(32),watermark:'LGW-'+'A'.repeat(20),video_id:'abcdefghijk'}}));
  await page.route('**/api/learning/playback/stop',route=>route.fulfill({json:{ok:true}}));
  await page.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({body:'<!doctype html><title>Video fixture</title>'}));
  let attempts=0;
  await page.route('**/api/learning/playback/heartbeat',route=>{
   attempts++;
   if(scenario==='deny')return route.fulfill({status:409,json:{error:'Playback expired'}});
   if(scenario==='recover'&&attempts>1)return route.fulfill({json:{ok:true,ttl_ms:120000}});
   return route.fulfill({status:503,json:{error:'Unavailable'}});
  });
  await page.goto('/#/study/2');
  await page.getByRole('button',{name:'Play Playback renewal'}).click();
  const frame=page.locator('#studyVideoHost iframe');
  await expect(frame).toHaveCount(1);
  await expect(frame).toBeVisible();
  const original=await frame.elementHandle();
  await page.clock.runFor(31000);
  const connection=page.locator('.study-connection-status');
  if(scenario==='deny'){
   await expect(frame).toHaveCount(0);
   await expect(page.getByRole('button',{name:'Play Playback renewal'})).toBeEnabled();
   expect(attempts).toBe(1);
   return;
  }
  await expect(connection).toContainText('Reconnecting');
  await expect(connection).toBeVisible();
  await expect(frame).toHaveCount(1);
  if(scenario==='recover'){
   await page.clock.runFor(6000);
   await expect(connection).toBeHidden();
   expect(await original.evaluate(node=>node.isConnected)).toBe(true);
   expect(attempts).toBe(2);
  }else{
   await page.clock.runFor(10000);
   await expect(frame).toHaveCount(0);
   await expect(connection).toHaveCount(0);
   await expect(page.getByRole('button',{name:'Play Playback renewal'})).toBeEnabled();
  }
 });
}
