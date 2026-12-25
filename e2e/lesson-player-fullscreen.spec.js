import {expect,test} from '@playwright/test';

async function startLesson(page){
 const lesson={id:1,title:'Parterre Opening Leg Waves',kind:'Warm-up',level:'Beginner',duration:18,completed:false,video_available:true,content:{}};
 await page.route('**/api/me',route=>route.fulfill({json:{user:{id:11,role:'student',name:'Test Student'}}}));
 await page.route('**/api/account/activity',route=>route.fulfill({json:{ok:true}}));
 await page.route('**/api/account/notifications',route=>route.fulfill({json:{items:[]}}));
 await page.route('**/api/account/saved-classes',route=>route.fulfill({json:{ids:[]}}));
 await page.route('**/api/account/practice-collections',route=>route.fulfill({json:{revision:0,collections:[]}}));
 await page.route('**/api/learning/1/materials',route=>route.fulfill({json:{materials:[]}}));
 await page.route('**/api/learning/1',route=>route.fulfill({json:{lesson,course:{id:1,title:'Legwork Lab',tier:'none'},syllabus:[]}}));
 await page.route('**/api/learning/1/playback',route=>route.fulfill({json:{provider:'youtube',ttl_ms:120000,lease_id:'a'.repeat(32),watermark:'LGW-'+'A'.repeat(20),video_id:'abcdefghijk'}}));
 await page.route('**/api/learning/playback/stop',route=>route.fulfill({json:{ok:true}}));
 await page.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Test video</title>'}));
 await page.addInitScript(()=>{
  window.YT={Player:class {
   constructor(frame,{events}){this.frame=frame;this.time=3;this.playing=true;queueMicrotask(()=>events.onReady({target:this}))}
   getAvailablePlaybackRates(){return [.5,.75,1,1.25,1.5,2]}
   getCurrentTime(){return this.time}
   getDuration(){return 1094}
   getPlayerState(){return this.playing?1:2}
   pauseVideo(){this.playing=false}
   playVideo(){this.playing=true}
   getVolume(){return 100}
   isMuted(){return !!this.muted}
   mute(){this.muted=true}
   unMute(){this.muted=false}
   setPlaybackRate(rate){this.rate=rate}
   getPlaybackRate(){return this.rate||1}
   seekTo(time){this.time=time}
   destroy(){}
  }};
 });
 await page.goto('/#/study/1');
 await page.getByRole('button',{name:'Play '+lesson.title}).click();
 await expect(page.getByText('0:03 / 18:14',{exact:true})).toBeVisible();
 return page.locator('.lgw-player-shell');
}

test('320px lesson player keeps the compact transport and frame intact in fullscreen fallback',async({page})=>{
 await page.setViewportSize({width:320,height:700});
 await page.addInitScript(()=>{Element.prototype.requestFullscreen=()=>Promise.reject(new DOMException('Denied','NotAllowedError'))});
 const shell=await startLesson(page),bar=shell.locator('.lgw-player-controls'),frame=shell.locator('iframe');
 const full=bar.getByRole('button',{name:'Fullscreen'});
 const bounds=await bar.boundingBox(),button=await full.boundingBox(),speed=await bar.getByRole('combobox').boundingBox();
 expect(bounds.height).toBeLessThanOrEqual(78);
 expect(button.x+button.width).toBeLessThanOrEqual(bounds.x+bounds.width);
 expect(speed.y).toBe(button.y);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await expect(frame).toHaveCSS('pointer-events','none');
 await frame.evaluate(el=>el.dataset.preserved='true');
 await bar.getByRole('button',{name:'Pause',exact:true}).click();
 await expect(bar.getByRole('button',{name:'Play',exact:true})).toBeEnabled();
 await bar.getByRole('button',{name:'Mute',exact:true}).click();
 await expect(bar.getByRole('button',{name:'Unmute',exact:true})).toBeEnabled();
 await full.click();
 const expanded=page.getByRole('dialog',{name:'Video player'}),exit=expanded.getByRole('button',{name:'Exit fullscreen'});
 await expect(exit).toBeFocused();
 await expect(expanded).toHaveCSS('position','fixed');
 const size=await expanded.boundingBox();
 expect(size).toMatchObject({x:0,y:0,width:320,height:700});
 await expect(frame).toHaveAttribute('data-preserved','true');
 await page.keyboard.press('Escape');
 await expect(expanded).toHaveCount(0);
 await expect(full).toBeFocused();
 await expect(frame).toHaveAttribute('data-preserved','true');
 await expect(bar.getByRole('button',{name:'Play',exact:true})).toBeEnabled();
});

test('switches native fullscreen on and off without replacing the player',async({page})=>{
 const shell=await startLesson(page),frame=shell.locator('iframe');
 test.skip(!(await page.evaluate(()=>document.fullscreenEnabled)), 'Native fullscreen unavailable in this browser');
 await frame.evaluate(el=>el.dataset.preserved='true');
 await shell.getByRole('button',{name:'Fullscreen'}).click();
 await expect.poll(()=>page.evaluate(()=>document.fullscreenElement?.className)).toBe('lgw-player-shell');
 await shell.getByRole('button',{name:'Exit fullscreen'}).click();
 await expect.poll(()=>page.evaluate(()=>Boolean(document.fullscreenElement))).toBe(false);
 await expect(frame).toHaveAttribute('data-preserved','true');
});
