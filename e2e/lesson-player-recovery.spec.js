import {expect,test} from '@playwright/test';

test('failed player load releases its lease and allows a fresh explicit Play',async({page})=>{
 const lesson={id:1,title:'Test lesson',kind:'Warm-up',level:'Beginner',duration:18,completed:false,video_available:true,content:{}};
 let starts=0,apiAttempts=0;
 const stopped=[];
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:11,role:'student',name:'Fixture Student'}}}));
 await page.route('**/api/account/activity',r=>r.fulfill({json:{ok:true}}));
 await page.route('**/api/account/notifications',r=>r.fulfill({json:{items:[]}}));
 await page.route('**/api/account/saved-classes',route=>route.fulfill({json:{ids:[]}}));
 await page.route('**/api/account/practice-collections',route=>route.fulfill({json:{revision:0,collections:[]}}));
 await page.route('**/api/learning/1/materials',r=>r.fulfill({json:{materials:[]}}));
 await page.route('**/api/learning/1',r=>r.fulfill({json:{lesson,course:{id:1,title:'Legwork Lab',tier:'none'},syllabus:[]}}));
 await page.route('**/api/learning/1/playback',r=>r.fulfill({json:{provider:'youtube',ttl_ms:120000,lease_id:String(++starts).repeat(32),watermark:'LGW-'+'A'.repeat(20),video_id:'abcdefghijk'}}));
 await page.route('**/api/learning/playback/stop',r=>{stopped.push(r.request().postDataJSON().lease_id);return r.fulfill({json:{ok:true}})});
 await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Fixture only</title>'}));
 await page.route('https://www.youtube.com/iframe_api',r=>{
  apiAttempts++;
  if(apiAttempts===1)return r.abort();
  return r.fulfill({contentType:'application/javascript',body:`
   window.YT={Player:class {
    constructor(_frame,{events}){queueMicrotask(()=>events.onReady({target:this}))}
    getAvailablePlaybackRates(){return [1]}
    getCurrentTime(){return 0}
    getDuration(){return 120}
    getPlayerState(){return 2}
    getVolume(){return 100}
    isMuted(){return false}
    getPlaybackRate(){return 1}
    setPlaybackRate(){}
    destroy(){}
   }};
   window.onYouTubeIframeAPIReady();
  `});
 });
 await page.goto('/#/study/1');
 const play=page.getByRole('button',{name:'Play Test lesson'});
 await play.click();
 await expect(page.locator('[data-playback-error]')).toContainText('Press Play to try again.');
 await expect(page.locator('.lgw-player-shell')).toHaveCount(0);
 await expect(play).toBeEnabled();
 await expect.poll(()=>stopped).toEqual(['1'.repeat(32)]);
 expect(starts).toBe(1);
 await play.click();
 await expect(page.locator('.lgw-player-seek')).toBeEnabled();
 await expect(page.locator('[data-playback-error]')).toHaveCount(0);
 expect(starts).toBe(2);
 expect(apiAttempts).toBe(2);
});
