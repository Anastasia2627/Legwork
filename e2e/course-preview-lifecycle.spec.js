import {test,expect} from '@playwright/test';
test('Public curriculum preview mounts only for an open lesson and group and stops on collapse or navigation',async({page})=>{
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000};
 const media='https://preview.example.test/public-demo.mp4',poster='https://preview.example.test/public-demo.jpg';
 const lesson={id:101,course_id:1,title:'Fixture warmup',curriculum_group:'prestart',free:false,price:1500,duration:8,playback_ready:true,public_preview_url:media,cover_url:poster};
 await page.addInitScript(()=>{
  window.fixturePreviewPauses=0;
  const pause=HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.pause=function(){if(this.hasAttribute('data-curriculum-preview-src'))window.fixturePreviewPauses++;return pause.call(this)};
 });
 await page.route('https://preview.example.test/**',route=>route.fulfill({status:404,body:''}));
 const requests=[];
 page.on('request',req=>{if(req.url()===media)requests.push(req.url())});
 await page.route('**/api/**',route=>{
  const data={'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  const path=new URL(route.request().url()).pathname;
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/course');
 const group=page.locator('#courseProgramAccordion [data-accordion-group="prestart"]');
 const item=group.locator('.course-curriculum-lesson');
 const video=item.locator('video');
 await expect(group).toBeVisible();await expect(video).toHaveCount(1);
 await expect(video).not.toHaveAttribute('src',media);
 await expect(video).not.toHaveAttribute('poster',poster);
 expect(requests).toEqual([]);
 await group.locator(':scope > summary').click();
 await expect(item).toBeVisible();await expect(video).not.toHaveAttribute('src',media);
 expect(requests).toEqual([]);
 await item.locator(':scope > summary').click();
 await expect(video).toHaveAttribute('src',media);
 await expect(video).toHaveAttribute('poster',poster);
 await expect(video).toHaveAttribute('preload','none');
 await expect(video).not.toHaveAttribute('autoplay','');
 await item.locator(':scope > summary').click();
 await expect(video).not.toHaveAttribute('src',media);
 await expect.poll(()=>page.evaluate(()=>window.fixturePreviewPauses)).toBe(1);
 await item.locator(':scope > summary').click();
 await expect(video).toHaveAttribute('src',media);
 await group.locator(':scope > summary').click();
 await expect(video).not.toHaveAttribute('src',media);
 await expect.poll(()=>page.evaluate(()=>window.fixturePreviewPauses)).toBe(2);
 await group.locator(':scope > summary').click();
 await expect(video).toHaveAttribute('src',media);
 await page.locator('#nav [data-i18n="classes"]').click();
 await expect(page).toHaveURL(/#\/shop$/);
 await expect(video).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>window.fixturePreviewPauses)).toBe(3);
 await expect(page.locator('iframe')).toHaveCount(0);
});

test('Public outcome preview stays inert until disclosure, retires errors on close and releases on navigation',async({page})=>{
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000};
 const media='https://outcome-preview.example.test/result.mp4',poster='https://outcome-preview.example.test/result.jpg';
 const lesson={id:101,course_id:1,title:'Fixture warmup',curriculum_group:'prestart',free:false,price:1500,duration:8,playback_ready:true};
 await page.addInitScript(()=>{
  localStorage.setItem('legwork_lang','en');
  window.fixtureOutcome={plays:0,pauses:0};
  const pause=HTMLMediaElement.prototype.pause,play=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.pause=function(){if(this.hasAttribute('data-outcome-preview-src'))window.fixtureOutcome.pauses++;return pause.call(this)};
  HTMLMediaElement.prototype.play=function(){if(this.hasAttribute('data-outcome-preview-src')){window.fixtureOutcome.plays++;return Promise.reject(new Error('Synthetic preview; playback not performed'))}return play.call(this)};
 });
 const requests=[];
 await page.route('https://outcome-preview.example.test/**',route=>{requests.push(route.request().url());return route.fulfill({status:404,body:''})});
 await page.route('**/api/**',route=>{
  const data={'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[lesson]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{course_result_video:{url:media,type:'video',alt:'Fixture result preview'},course_preview:{url:poster,type:'image',alt:'Fixture result poster'}}}};
  const path=new URL(route.request().url()).pathname;
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/course');
 const disclosure=page.locator('.lab-outcome-details');
 const summary=disclosure.locator(':scope > summary');
 const video=disclosure.locator('video[data-outcome-preview-src]');
 const feedback=disclosure.locator('.promo-video-recovery');
 await expect(summary).toContainText('What you will learn');
 await expect(video).toHaveCount(1);
 await expect(disclosure).not.toHaveAttribute('open','');
 expect(await video.evaluate(v=>({src:v.hasAttribute('src'),poster:v.hasAttribute('poster'),source:v.querySelector('source'),paused:v.paused,autoplay:v.autoplay}))).toEqual({src:false,poster:false,source:null,paused:true,autoplay:false});
 expect(requests).toEqual([]);
 await summary.click();
 await expect(video).toHaveAttribute('src',media);
 await expect(video).toHaveAttribute('poster',poster);
 await expect(video).toHaveAttribute('preload','none');
 expect(await video.evaluate(v=>({controls:v.controls,paused:v.paused,autoplay:v.autoplay}))).toEqual({controls:true,paused:true,autoplay:false});
 const simulateError=()=>video.evaluate(v=>{
  Object.defineProperty(v,'error',{configurable:true,value:{code:4}});
  try{v.dispatchEvent(new Event('error'))}finally{delete v.error}
 });
 await simulateError();
 await expect(feedback).toBeVisible();
 await expect(feedback.getByRole('button',{name:'Retry video'})).toBeVisible();
 await summary.click();
 await expect.poll(()=>video.evaluate(v=>v.hasAttribute('src')||v.hasAttribute('poster'))).toBe(false);
 await expect(feedback).toHaveCount(0);
 await simulateError(); // delayed error from the retired source must not recreate the message
 await expect(feedback).toHaveCount(0);
 expect(await page.evaluate(()=>window.fixtureOutcome)).toEqual({plays:0,pauses:1});
 await summary.click();
 await expect(video).toHaveAttribute('src',media);
 await expect(feedback).toHaveCount(0);
 const retired=await video.elementHandle();
 await page.locator('#nav [data-i18n="classes"]').click();
 await expect(page).toHaveURL(/#\/shop$/);
 await expect(video).toHaveCount(0);
 expect(await retired.evaluate(v=>({connected:v.isConnected,src:v.hasAttribute('src'),poster:v.hasAttribute('poster'),paused:v.paused}))).toEqual({connected:false,src:false,poster:false,paused:true});
 expect(await page.evaluate(()=>window.fixtureOutcome)).toEqual({plays:0,pauses:2});
 await retired.dispose();
});
