#!/usr/bin/env node
// Read-only, anonymous playback probe. Never signs in or requests private media.
import {chromium,devices} from 'playwright';

const origin=process.argv[2];
let target;
try{
 const u=new URL(origin);
 if(u.protocol!=='https:'||u.pathname!=='/'||u.search||u.hash||u.username||u.password||u.port)throw Error();
 target=u.origin+'/course#/lesson/24';
}catch{console.error('Expected a public HTTPS origin');process.exit(2)}
const browser=await chromium.launch({headless:true});
let failed=false;
try{
 for(const [label,options] of [
  ['desktop Chromium',{viewport:{width:1280,height:800}}],
  ['mobile Chromium emulation',devices['Pixel 7']]
 ]){
  const context=await browser.newContext(options);
  const page=await context.newPage();
  try{
   await page.goto(target,{waitUntil:'domcontentloaded',timeout:25000});
   if(new URL(page.url()).origin!==new URL(target).origin)throw Error('Unexpected page origin');
   const video=page.locator('.lesson-teaser-player video');
   await video.waitFor({state:'visible',timeout:25000});
   // Muted playback checks media delivery and decoding without relying on
   // the host audio device or browser autoplay permission. No source URL is logged.
   await video.evaluate(v=>{v.muted=true;v.play().catch(()=>{})});
   const observed=await page.waitForFunction(()=>{
    const v=document.querySelector('.lesson-teaser-player video');
    return v&&(v.error||v.currentTime>=0.75);
   },null,{timeout:30000}).then(()=>true,()=>false);
   const status=await video.evaluate(v=>({position:v.currentTime,duration:Number.isFinite(v.duration)?Math.round(v.duration):null,error:v.error?.code??null,readyState:v.readyState,networkState:v.networkState}));
   if(!observed||status.error||status.position<0.75){
    failed=true;console.log(label+': FAIL '+JSON.stringify(status));
   }else console.log(label+': PASS '+JSON.stringify(status));
  }catch{
   failed=true;console.log(label+': FAIL (public lesson or preview player did not become available)');
  }finally{await context.close()}
 }
}finally{await browser.close()}
if(failed)process.exitCode=1;
