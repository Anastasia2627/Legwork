import {test,expect} from '@playwright/test';
import {MEDIA} from '../public/media.js';

const photo='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="960"><rect width="640" height="960" fill="#7890a0"/></svg>';
const ok=r=>r.fulfill({contentType:'image/svg+xml',body:photo,headers:{'Cache-Control':'no-store'}});
const broken=r=>r.fulfill({status:404,body:'',headers:{'Cache-Control':'no-store'}});
const assets={
 mentorship_hero_poster:{type:'image',url:'/fixture-mentor-hero.svg',alt:'Approved hero photograph',credit:'Hero photographer'},
 mentorship_portrait:{type:'image',url:'/fixture-mentor-portrait.svg',alt:'Approved portrait photograph',credit:'Portrait photographer'},
 mentorship_example:{type:'image',url:'/fixture-mentor-example.svg',alt:'Approved review example',credit:'Example source'},
 mentorship_review_1:{type:'image',url:'/fixture-mentor-review-1.svg',alt:'First approved review'},
 mentorship_review_2:{type:'image',url:'/fixture-mentor-review-2.svg',alt:'Second approved review'}
};
const match=url=>url.startsWith('/')?'**'+url:url;
async function fixture(page,lang,media){
 const writes=[];
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('https://**',r=>r.abort());
 await page.route('**/api/**',r=>{
  const req=r.request(),path=new URL(req.url()).pathname;
  if(req.method()!=='GET'){writes.push(path);return r.fulfill({status:403,json:{error:'Read-only photo fixture'}})}
  const data={'/api/me':{user:null},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:media},'/api/mentorship/offers':{offers:[]}};
  return r.fulfill({json:data[path]||{}});
 });
 return writes;
}
const photoSelectors=['.mentor-public-photo','.mentor-public-portrait'];
async function loadImages(page){
 for(const figure of await page.locator('.mentor-public figure:has(img)').all()){
  await figure.evaluate(el=>{if(!el.closest('[hidden]'))el.scrollIntoView({block:'center',behavior:'instant'})});
  await expect.poll(()=>figure.locator('img').evaluate(img=>img.complete)).toBe(true);
 }
}
async function stateFor(figure){
 return figure.locator('img').evaluate(i=>{
  const f=i.closest('figure'),b=i.getBoundingClientRect(),p=getComputedStyle(f,'::before'),c=f.querySelector('.photo-credit');
  return {w:b.width,h:b.height,natural:i.naturalWidth,visibility:getComputedStyle(i).visibility,captionVisibility:getComputedStyle(c).visibility,placeholder:p.backgroundColor,pw:parseFloat(p.width),ph:parseFloat(p.height),src:i.getAttribute('src'),alt:i.alt};
 });
}
for(const lang of ['en','es'])for(const type of ['default','cms'])test('Mentorship '+type+' decorative photography retains a neutral slot without false credits: '+lang,async({page})=>{
 const media=type==='cms'?assets:{},urls=type==='cms'?[assets.mentorship_hero_poster.url,assets.mentorship_portrait.url]:[MEDIA.portrait.src],writes=await fixture(page,lang,media);
 for(const url of urls)await page.route(match(url),ok);
 if(type==='cms')for(const key of ['mentorship_example','mentorship_review_1','mentorship_review_2'])await page.route(match(assets[key].url),ok);
 await page.goto('/#/mentorship');await expect(page.locator('.mentor-public h1')).toBeVisible();await loadImages(page);
 const before=new Map();
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  for(const s of photoSelectors){
   const f=page.locator('.mentor-public '+s),state=await stateFor(f);
   expect(state.visibility).toBe('visible');expect(state.captionVisibility).toBe('visible');expect(state.natural).toBeGreaterThan(0);
   before.set(width+s,state);
  }
 }
 for(const [index,url] of urls.entries()){await page.unroute(match(url));await page.route(match(url),index===0?broken:r=>r.abort('blockedbyclient'))}
 await page.reload();await loadImages(page);
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  for(const s of photoSelectors){
   const f=page.locator('.mentor-public '+s);
   await expect(f).toHaveAttribute('data-mentor-photo-unavailable','true');
   await expect(f).toHaveAttribute('aria-label',lang==='es'?'Foto no disponible':'Photo unavailable');
   await expect(f.locator('img')).toHaveAttribute('aria-hidden','true');
   const state=await stateFor(f),old=before.get(width+s);
   expect(state.natural).toBe(0);expect(state.visibility).toBe('hidden');expect(state.captionVisibility).toBe('hidden');
   expect(state.placeholder).toBe('rgb(240, 243, 245)');expect(state.h).toBeGreaterThan(45);
   expect(Math.abs(state.w-old.w)).toBeLessThanOrEqual(1);expect(Math.abs(state.h-old.h)).toBeLessThanOrEqual(1);
   expect(Math.abs(state.pw-state.w)).toBeLessThanOrEqual(1);expect(Math.abs(state.ph-state.h)).toBeLessThanOrEqual(1);
   expect(state.src).toBe(old.src);expect(state.alt).toBe(old.alt);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 await expect(page.locator('.mentor-public-hero a')).toHaveAttribute('href','#/mentorship#request');
 await expect(page.locator('[data-mentor-entry="Basic"]')).toHaveAttribute('href','#/account?tab=reviews&package=Basic');
 await expect(page.locator('.mentor-public-teacher a')).toHaveAttribute('href','#/about');
 for(const url of urls){await page.unroute(match(url));await page.route(match(url),ok)}
 await page.evaluate(()=>{location.hash='#/shop'});await expect(page.locator('.shop-heading h1')).toBeVisible();
 await page.evaluate(()=>{location.hash='#/mentorship'});await loadImages(page);
 for(const s of photoSelectors){const f=page.locator('.mentor-public '+s);await expect(f).not.toHaveAttribute('data-mentor-photo-unavailable','true');await expect(f.locator('.photo-credit')).toBeVisible();expect((await stateFor(f)).natural).toBeGreaterThan(0)}
 expect(writes).toEqual([]);
});
for(const lang of ['en','es'])test('Failed optional stills retire only their own examples or reviews; healthy neighbours and video controls stay: '+lang,async({page})=>{
 const media={...assets},writes=await fixture(page,lang,media);
 let healthyReview=false;
 for(const key of ['mentorship_hero_poster','mentorship_portrait'])await page.route(match(assets[key].url),ok);
 await page.route(match(assets.mentorship_example.url),broken);
 await page.route(match(assets.mentorship_review_1.url),broken);
 await page.route(match(assets.mentorship_review_2.url),r=>healthyReview?ok(r):broken(r));
 await page.goto('/#/mentorship');await loadImages(page);
 const example=page.locator('.mentor-example-screen'),track=page.locator('.mentor-review-track'),exampleSection=example.locator('..'),reviewSection=track.locator('..');
 await expect(exampleSection).toBeHidden();await expect(reviewSection).toBeHidden();
 await expect(page.locator('.mentor-public-photo img')).toBeVisible();await expect(page.locator('.mentor-public-teacher')).toBeVisible();
 healthyReview=true;await page.reload();await loadImages(page);
 await expect(exampleSection).toBeHidden();await expect(reviewSection).toBeVisible();
 const reviews=track.locator('.mentor-review-frame');
 await expect(reviews.first()).toBeHidden();await expect(reviews.last()).toBeVisible();
 expect(await reviews.last().locator('img').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
 // When the source is repaired without leaving the page, reveal its own
 // previous slot and the relevant section, not a neighbouring failed slot.
 await example.locator('img').evaluate(i=>{i.loading='eager';i.src='/fixture-mentor-hero.svg'});
 await expect(exampleSection).toBeVisible();await expect(example.locator('.photo-credit')).toBeVisible();
 await expect(reviews.first()).toBeHidden();await expect(reviews.last()).toBeVisible();
 expect(writes).toEqual([]);
});

test('Broken stills alongside intentional video previews do not remove native video controls',async({page})=>{
 const media={...assets,mentorship_hero_video:{type:'video',url:'/fixture-hero.mp4',alt:'Hero preview'},mentorship_example_video:{type:'video',url:'/fixture-example.mp4',alt:'Example preview'},mentorship_review_video_2:{type:'video',url:'/fixture-review.mp4',alt:'Review video'}},writes=await fixture(page,'en',media);
 for(const image of Object.values(assets))await page.route(match(image.url),broken);
 await page.route('**/fixture-*.mp4',r=>r.abort());
 await page.goto('/#/mentorship');const hero=page.locator('.mentor-public-photo video'),example=page.locator('.mentor-example-screen video'),review=page.locator('.mentor-review-track video');
 for(const video of [hero,example,review]){await expect(video).toBeVisible();await expect(video).toHaveAttribute('controls','');expect(await video.evaluate(v=>v.autoplay)).toBe(false)}
 await loadImages(page);await expect(page.locator('.mentor-review-frame').first()).toBeHidden();
 await expect(review).toBeVisible();await expect(page.locator('.mentor-example-screen').locator('..')).toBeVisible();
 await expect(page.locator('.mentor-public-portrait')).toHaveAttribute('data-mentor-photo-unavailable','true');
 expect(writes).toEqual([]);
});

for(const delay of [0,220])test('A delayed detached mentorship photo failure cannot hide the new healthy visit: '+delay,async({page})=>{
 const media={mentorship_hero_poster:assets.mentorship_hero_poster,mentorship_portrait:assets.mentorship_portrait},writes=await fixture(page,'en',media);
 let release,handlerDone,networkDone,firstRequest,requests=0;
 const hold=new Promise(r=>{release=r}),handlerSettled=new Promise(r=>{handlerDone=r}),networkSettled=new Promise(r=>{networkDone=r});
 const settled=request=>{if(request===firstRequest)networkDone()};
 page.on('requestfinished',settled);page.on('requestfailed',settled);
 await page.route(match(media.mentorship_portrait.url),ok);
 await page.route(match(media.mentorship_hero_poster.url),async r=>{
  if(++requests===1){firstRequest=r.request();await hold;await new Promise(r=>setTimeout(r,delay));try{await broken(r)}catch{}finally{handlerDone()}return}
  return ok(r);
 });
 await page.goto('/#/mentorship',{waitUntil:'domcontentloaded'});
 const old=await page.locator('.mentor-public-photo img').elementHandle();
 try{
  await expect.poll(()=>requests).toBe(1);
  await page.evaluate(()=>{location.hash='#/shop'});await expect(page.locator('.shop-heading h1')).toBeVisible();
  expect(await old.evaluate(i=>i.isConnected)).toBe(false);
 }finally{release()}
 await Promise.all([handlerSettled,networkSettled]);
 await page.evaluate(()=>{location.hash='#/mentorship'});
 await expect.poll(()=>requests).toBe(2);
 const current=page.locator('.mentor-public-photo');
 await expect.poll(()=>current.locator('img').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
 await old.evaluate(i=>i.dispatchEvent(new Event('error')));
 await expect(current).not.toHaveAttribute('data-mentor-photo-unavailable','true');await expect(current.locator('.photo-credit')).toBeVisible();
 expect(writes).toEqual([]);
});

test('Already-settled invalid still and spurious errors do not retire healthy media',async({page})=>{
 const invalid='data:image/png;base64,AA==',media={...assets,mentorship_hero_poster:{...assets.mentorship_hero_poster,url:invalid},mentorship_review_1:{...assets.mentorship_review_1,url:invalid}},writes=await fixture(page,'es',media);
 for(const key of ['mentorship_hero_poster','mentorship_portrait','mentorship_example','mentorship_review_2'])await page.route(match(assets[key].url),ok);
 await page.goto('/#/mentorship');await loadImages(page);
 const hero=page.locator('.mentor-public-photo'),portrait=page.locator('.mentor-public-portrait'),reviews=page.locator('.mentor-review-frame');
 await expect(hero).toHaveAttribute('aria-label','Foto no disponible');await expect(hero.locator('.photo-credit')).toBeHidden();
 await expect(reviews.first()).toBeHidden();await expect(reviews.last()).toBeVisible();
 await portrait.locator('img').evaluate(i=>i.dispatchEvent(new Event('error')));
 await expect(portrait).not.toHaveAttribute('data-mentor-photo-unavailable','true');await expect(portrait.locator('.photo-credit')).toBeVisible();
 await hero.locator('img').evaluate(i=>{i.loading='eager';i.src='/fixture-mentor-hero.svg'});
 await expect.poll(()=>hero.locator('img').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
 await expect(hero).not.toHaveAttribute('data-mentor-photo-unavailable','true');await expect(hero.locator('.photo-credit')).toBeVisible();
 await reviews.first().locator('img').evaluate(i=>{i.loading='eager';i.src='/fixture-mentor-review-2.svg'});
 await expect(reviews.first()).toBeVisible();await expect(reviews.last()).toBeVisible();
 expect(writes).toEqual([]);
});

for(const lang of ['en','es'])test('Mentorship video hero keeps copy and native player separate, and its retry is a real pointer target: '+lang,async({page})=>{
 const media={...assets,mentorship_hero_video:{type:'video',url:'/fixture-hero.mp4',alt:'Hero preview'},mentorship_example_video:{type:'video',url:'/fixture-example.mp4',alt:'Example preview'}},writes=await fixture(page,lang,media);
 for(const image of Object.values(assets))await page.route(match(image.url),ok);
 const requests={hero:0,example:0};
 for(const kind of Object.keys(requests))await page.route('**/fixture-'+kind+'.mp4',r=>{requests[kind]++;return r.fulfill({status:404,body:'',headers:{'Cache-Control':'no-store'}})});
 await page.goto('/#/mentorship');
 const host=page.locator('.mentor-public-photo'),players={hero:host,example:page.locator('.mentor-example-screen')};
 await expect(host.locator('video')).toBeVisible();
 // Before a request or recovery, both controlled players fit the actual
 // viewport; at 320px the generic 180px minimum must not make them wider.
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>host.evaluate(el=>{
   const copy=el.parentElement.querySelector(':scope > div:not(.mentor-public-photo)'),r=el.getBoundingClientRect(),c=copy.getBoundingClientRect(),example=document.querySelector('.mentor-example-screen').getBoundingClientRect();
   return {separate:innerWidth<=760?c.bottom<=r.top+1:c.right<=r.left+1,inside:[r,example].every(b=>b.left>=0&&b.right<=innerWidth+1),overflow:document.documentElement.scrollWidth<=innerWidth+1};
  })).toEqual({separate:true,inside:true,overflow:true});
 }
 for(const player of Object.values(players)){
  const video=player.locator('video'),retry=player.locator('.promo-video-recovery button');
  await expect(video).toHaveAttribute('controls','');
  await video.evaluate(v=>{v.preload='metadata';v.load()});
  await expect(retry).toHaveText(lang==='es'?'Reintentar vídeo':'Retry video');
 }
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>host.evaluate(el=>{
   const copy=el.parentElement.querySelector(':scope > div:not(.mentor-public-photo)'),r=el.getBoundingClientRect(),c=copy.getBoundingClientRect();
   return {separate:innerWidth<=760?c.bottom<=r.top+1:c.right<=r.left+1,inside:r.left>=0&&r.right<=innerWidth+1,overflow:document.documentElement.scrollWidth<=innerWidth+1};
  })).toEqual({separate:true,inside:true,overflow:true});
  for(const [kind,player] of Object.entries(players)){
   const video=player.locator('video'),retry=player.locator('.promo-video-recovery button');
   await retry.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await expect.poll(()=>retry.evaluate(el=>{
    const r=el.getBoundingClientRect(),host=el.closest('.public-promo').getBoundingClientRect(),feedback=el.closest('.promo-video-recovery').getBoundingClientRect(),message=el.previousElementSibling.getBoundingClientRect();
    const contained=b=>b.left>=host.left-1&&b.right<=host.right+1&&b.top>=host.top-1&&b.bottom<=host.bottom+1;
    return [r,feedback,message].every(contained)&&parseFloat(getComputedStyle(el.previousElementSibling).fontSize)<=16&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   })).toBe(true);
   const before=requests[kind];
   await retry.click();
   await expect.poll(()=>requests[kind]).toBeGreaterThan(before);
   await expect(retry).toBeVisible();
   await expect(video).toBeVisible();await expect(video).toHaveAttribute('controls','');
  }
 }
 await expect(page.locator('.mentor-public-hero a')).toHaveAttribute('href','#/mentorship#request');
 expect(writes).toEqual([]);
});
