import {test,expect} from '@playwright/test';
import {MEDIA} from '../public/media.js';
const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:36000};
const demo={id:24,course_id:1,title:'Lesson 8 · Real demo (Free Demo)',free:true,price:0,playback_ready:true,duration:11};
const photo='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#7890a0"/></svg>';
const imageOK=route=>route.fulfill({contentType:'image/svg+xml',body:photo,headers:{'Cache-Control':'no-store'}});
const broken=route=>route.fulfill({status:404,body:'',headers:{'Cache-Control':'no-store'}});
const selectors=['.funnel-hero-photo','.funnel-teacher-photo'];
function mediaFixture(type){
 if(type==='default')return {assets:{},urls:[MEDIA.stage.src,MEDIA.portrait.src]};
 const urls=['/assets/approved-test-stage.svg','/assets/approved-test-portrait.svg'];
 return {urls,assets:{home_hero_poster:{type:'image',url:urls[0],alt:'Approved stage photograph',credit:'Stage photographer'},mentorship_portrait:{type:'image',url:urls[1],alt:'Approved portrait photograph',credit:'Portrait photographer'}}};
}
async function fixture(page,lang,assets){
 const writes=[];
 await page.addInitScript(l=>localStorage.setItem('legwork_lang',l),lang);
 await page.route('**/api/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(req.method()!=='GET'){writes.push(path);return route.fulfill({status:403,json:{error:'Read-only photo fixture'}})}
  const data={'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[demo]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets}};
  return route.fulfill({json:data[path]||{}});
 });
 return writes;
}
const match=url=>url.startsWith('/')?'**'+url:url;
async function loadAll(page){
 for(const selector of selectors){
  const figure=page.locator('.guest-school '+selector);
  await figure.scrollIntoViewIfNeeded();
  await expect.poll(()=>figure.locator('img').evaluate(i=>i.complete)).toBe(true);
 }
}
async function stateFor(figure){
 const image=figure.locator('img');
 return await image.evaluate(i=>{const f=i.closest('figure'),b=i.getBoundingClientRect(),placeholder=getComputedStyle(f,'::before'),caption=f.querySelector('.photo-credit');return {w:b.width,h:b.height,complete:i.complete,natural:i.naturalWidth,visibility:getComputedStyle(i).visibility,placeholder:placeholder.backgroundColor,placeholderWidth:parseFloat(placeholder.width),placeholderHeight:parseFloat(placeholder.height),captionVisibility:getComputedStyle(caption).visibility,src:i.getAttribute('src'),alt:i.alt}});
}
for(const lang of ['en','es'])for(const type of ['default','cms'])test('Guest '+type+' photography recovers from missing or blocked images / '+lang,async({page})=>{
 const {assets,urls}=mediaFixture(type),writes=await fixture(page,lang,assets);
 for(const url of urls)await page.route(match(url),imageOK);
 await page.goto('/#/');await expect(page.locator('.guest-school h1')).toBeVisible();
 await loadAll(page);
 const before=new Map();
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  for(const selector of selectors){
   const figure=page.locator('.guest-school '+selector),state=await stateFor(figure);
   expect(state.natural).toBeGreaterThan(0);expect(state.visibility).toBe('visible');expect(state.captionVisibility).toBe('visible');expect(state.alt).not.toBe('');
   before.set(width+selector,state);
   await expect(figure).not.toHaveAttribute('data-home-photo-unavailable','true');
  }
 }
 await expect(page.locator('.funnel-hero-photo img')).toHaveAttribute('loading','eager');
 await expect(page.locator('.funnel-teacher-photo img')).toHaveAttribute('loading','lazy');
 for(const [index,url] of urls.entries()){await page.unroute(match(url));await page.route(match(url),index===0?broken:r=>r.abort('blockedbyclient'))}
 await page.reload();await expect(page.locator('.guest-school h1')).toBeVisible();await loadAll(page);
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  for(const selector of selectors){
   const figure=page.locator('.guest-school '+selector);
   await expect(figure).toHaveAttribute('data-home-photo-unavailable','true');
   await expect(figure).toHaveAttribute('aria-label',lang==='en'?'Photo unavailable':'Foto no disponible');
   const actual=await stateFor(figure),previous=before.get(width+selector);
   expect(actual.natural).toBe(0);expect(actual.visibility).toBe('hidden');expect(actual.captionVisibility).toBe('hidden');
   expect(actual.placeholder).toBe('rgb(240, 243, 245)');
   expect(Math.abs(actual.w-previous.w)).toBeLessThanOrEqual(1);expect(Math.abs(actual.h-previous.h)).toBeLessThanOrEqual(1);
   expect(Math.abs(actual.placeholderWidth-actual.w)).toBeLessThanOrEqual(1);expect(Math.abs(actual.placeholderHeight-actual.h)).toBeLessThanOrEqual(1);
   expect(actual.src).toBe(previous.src);expect(actual.alt).toBe(previous.alt);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 await expect(page.locator('.guest-school .funnel-primary')).toHaveAttribute('href','#/course');
 await expect(page.locator('.guest-school [data-funnel-entry="free"]')).toHaveAttribute('href','#/lesson/24');
 for(const url of urls){await page.unroute(match(url));await page.route(match(url),imageOK)}
 await page.goto('/#/shop');await expect(page.locator('.shop-heading h1')).toBeVisible();await page.goto('/#/');await loadAll(page);
 for(const s of selectors){
  const f=page.locator('.guest-school '+s);
  await expect(f).not.toHaveAttribute('data-home-photo-unavailable','true');
  await expect(f.locator('.photo-credit')).toBeVisible();expect((await stateFor(f)).natural).toBeGreaterThan(0);
 }
 expect(writes).toEqual([]);
});

for(const delay of [0,220])test('A late detached photo error cannot hide healthy replacement media on return / '+delay+'ms response',async({page})=>{
 const {assets,urls}=mediaFixture('cms'),writes=await fixture(page,'en',assets);
 let release,settleHandler,settleNetwork,firstRequest=null,requests=0;
 const hold=new Promise(r=>{release=r}),handlerSettled=new Promise(r=>{settleHandler=r}),networkSettled=new Promise(r=>{settleNetwork=r});
 const onSettled=request=>{if(request===firstRequest)settleNetwork()};
 page.on('requestfinished',onSettled);page.on('requestfailed',onSettled);
 const pause=()=>new Promise(r=>setTimeout(r,delay));
 await page.route(match(urls[0]),async route=>{
  if(++requests===1){
   firstRequest=route.request();
   await hold;await pause();
   // The browser may cancel a detached image before our response arrives.
   try{await broken(route)}catch{}finally{settleHandler()}
   return;
  }
  await pause();return imageOK(route);
 });
 await page.route(match(urls[1]),imageOK);
 await page.goto('/#/',{waitUntil:'domcontentloaded'});const old=await page.locator('.guest-school .funnel-hero-photo img').elementHandle();
 try{
  await expect.poll(()=>requests).toBe(1);
  // The first request is intentionally pending. Change the SPA hash rather
  // than waiting for the document's load event (which includes that image).
  await page.evaluate(()=>{location.hash='#/shop'});
  await expect(page.locator('.shop-heading h1')).toBeVisible();
  expect(await old.evaluate(i=>i.isConnected)).toBe(false);
 }finally{release()}
 // Do not accidentally let the returning page reuse the outstanding failure.
 await Promise.all([handlerSettled,networkSettled]);
 await page.evaluate(()=>{location.hash='#/'});
 await expect.poll(()=>requests).toBe(2);
 await expect.poll(()=>page.locator('.guest-school .funnel-hero-photo img').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
 const current=page.locator('.guest-school .funnel-hero-photo');
 await expect(current).not.toHaveAttribute('data-home-photo-unavailable','true');
 await expect(current.locator('.photo-credit')).toBeVisible();
 await old.evaluate(i=>i.dispatchEvent(new Event('error')));
 await expect(current).not.toHaveAttribute('data-home-photo-unavailable','true');
 await expect(current.locator('.photo-credit')).toBeVisible();
 expect(await current.locator('img').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
 expect(writes).toEqual([]);
});

test('Immediate invalid image cannot hide a healthy neighbour and a successful source recovery restores credit',async({page})=>{
 const {assets,urls}=mediaFixture('cms');
 assets.home_hero_poster.url='data:image/png;base64,AA==';
 const writes=await fixture(page,'es',assets);
 await page.route(match(urls[0]),imageOK);await page.route(match(urls[1]),imageOK);
 await page.goto('/#/');await loadAll(page);
 const hero=page.locator('.guest-school .funnel-hero-photo'),portrait=page.locator('.guest-school .funnel-teacher-photo');
 await expect(hero).toHaveAttribute('data-home-photo-unavailable','true');
 await expect(hero.locator('.photo-credit')).toBeHidden();
 await expect(portrait.locator('img')).toBeVisible();
 await expect(portrait.locator('.photo-credit')).toHaveText('Portrait photographer');
 await expect(portrait).not.toHaveAttribute('data-home-photo-unavailable','true');
 const image=hero.locator('img'),before=await stateFor(hero);
 await image.evaluate((i,url)=>{i.src=url},urls[0]);
 await expect.poll(()=>image.evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
 await expect(hero).not.toHaveAttribute('data-home-photo-unavailable','true');
 await expect(hero).not.toHaveAttribute('aria-label','Foto no disponible');
 await expect(image).not.toHaveAttribute('aria-hidden','true');
 await expect(image).toBeVisible();await expect(hero.locator('.photo-credit')).toHaveText('Stage photographer');
 const after=await stateFor(hero);expect(after.alt).toBe(before.alt);expect(Math.abs(after.h-before.h)).toBeLessThanOrEqual(1);
 expect(writes).toEqual([]);
});
