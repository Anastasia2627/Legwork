#!/usr/bin/env node
// Read-only guest journey and optional public teaser playback. No accounts or
// private videos are requested; the protected classroom has its own test.
import {chromium,devices} from 'playwright';

const origin=process.argv[2];
let base;
try{
 const u=new URL(origin);
 if(u.protocol!=='https:'||u.pathname!=='/'||u.search||u.hash||u.username||u.password||u.port)throw Error();
 base=u.origin;
}catch{console.error('Expected a public HTTPS origin');process.exit(2)}
const catalog=await fetch(base+'/api/lessons',{redirect:'error',signal:AbortSignal.timeout(15000)});
if(!catalog.ok)throw Error('Public catalog unavailable');
const {lessons}=await catalog.json();
const demo=lessons?.find(l=>Number(l.id)===24&&l.free&&l.slug==='legwork-lab');
if(!demo)throw Error('Free demo not published');
const validTeaser=l=>{try{const u=new URL(l.public_preview_url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&/\.(mp4|webm)$/i.test(u.pathname)}catch{return false}};
const teaser=validTeaser(demo)?demo:lessons.find(validTeaser);
const browser=await chromium.launch({headless:true});
let failed=false;
try{
 for(const [label,options] of [
  ['desktop Chromium',{viewport:{width:1280,height:800}}],
  ['mobile Chromium emulation',devices['Pixel 7']]
 ]){
  const context=await browser.newContext(options);
  const page=await context.newPage();
  let stage='opening demo';
  try{
   await page.goto(base+'/course#/lesson/24',{waitUntil:'domcontentloaded',timeout:25000});
   if(new URL(page.url()).origin!==base)throw Error();
   stage='free lesson landing';
   await page.locator('.lesson-landing h1').waitFor({state:'visible',timeout:25000});
   if(!page.url().endsWith('#/lesson/24'))throw Error('Landing destination was not preserved');
   if(await page.locator('iframe[src*="youtube"]').count())throw Error('Private player exposed');
   stage='guest registration entry';
   // The public landing CTA was renamed when the guest journey was simplified.
   // Scope to visible buttons so responsive duplicate controls do not make the test ambiguous.
   await page.locator('button[data-landing-unlock="24"]:visible').first().click();
   await page.locator('#authForm input[name=name]').waitFor({state:'visible',timeout:15000});
   if(!page.url().endsWith('#/register'))throw Error('Registration destination not preserved');
   const destination=await page.evaluate(()=>sessionStorage.getItem('legwork_login_return'));
   if(destination!=='#/study/24')throw Error('Lesson destination not preserved');
   console.log(label+': PASS (free lesson landing and registration; no account created)');
   if(!teaser){console.log(label+': SKIP (no separate public MP4/WebM teaser configured; protected lesson playback not tested)');continue}
   stage='opening configured public teaser';
   await page.goto(base+'/#/lesson/'+Number(teaser.id),{waitUntil:'domcontentloaded',timeout:25000});
   const video=page.locator('.lesson-teaser-player video');
   await video.waitFor({state:'visible',timeout:25000});
   stage='public teaser playback';
   await video.evaluate(v=>{v.muted=true;v.play().catch(()=>{})});
   const observed=await page.waitForFunction(()=>{
    const v=document.querySelector('.lesson-teaser-player video');
    return v&&(v.error||v.currentTime>=0.75);
   },null,{timeout:30000}).then(()=>true,()=>false);
   const status=await video.evaluate(v=>({position:v.currentTime,duration:Number.isFinite(v.duration)?Math.round(v.duration):null,error:v.error?.code??null,readyState:v.readyState,networkState:v.networkState}));
   if(!observed||status.error||status.position<0.75){
    failed=true;console.log(label+': FAIL '+JSON.stringify(status));
   }else console.log(label+': PASS (configured public teaser) '+JSON.stringify(status));
  }catch{
   failed=true;console.log(label+': FAIL ('+stage+')');
  }finally{await context.close()}
 }
}finally{await browser.close()}
if(failed)process.exitCode=1;
