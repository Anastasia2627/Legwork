#!/usr/bin/env node
// Manual live test, with an existing, dedicated student account.
// Never logs email, password, token, iframe URL, response body, screenshots or traces.
import {chromium,devices} from 'playwright';

const base='https://legwork-school.vlasiuk-anastasiia15.workers.dev';
const email=process.env.LEGWORK_SMOKE_EMAIL,password=process.env.LEGWORK_SMOKE_PASSWORD;
if(!email||!password){console.error('Dedicated student smoke credentials are not configured');process.exit(2)}
const browser=await chromium.launch({headless:true});
let failed=false;
try{
 for(const [label,options] of [
  ['desktop Chromium',{viewport:{width:1280,height:800}}],
  ['mobile Chromium emulation',devices['Pixel 7']]
 ]){
  const context=await browser.newContext(options);
  const page=await context.newPage();
  let stage='open demo',signedIn=false;
  try{
   await page.goto(base+'/course#/lesson/24',{waitUntil:'domcontentloaded',timeout:25000});
   await page.locator('[data-watch="24"]').click({timeout:25000});
   stage='student login';
   await page.locator('#authForm input[name=email]').fill(email);
   await page.locator('#authForm input[name=password]').fill(password);
   await page.locator('#authForm button[type=submit]').click();
   await page.waitForURL(url=>url.origin===base&&url.hash==='#/study/24',{timeout:25000});
   signedIn=true;
   const account=await page.evaluate(async()=>{
    const response=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});
    const data=await response.json();
    return {student:data.user?.role==='student'&&!data.user?.staff&&!data.user?.staff_mfa};
   });
   if(!account.student)throw Error();
   stage='verified student and paid access boundary';
   const checks=await page.evaluate(async()=>{
    const options={credentials:'same-origin',cache:'no-store'};
    const emailStatus=await fetch('/api/account/email-status',options);
    const verified=emailStatus.ok&&(await emailStatus.json()).verified===true;
    const catalog=await fetch('/api/lessons',options);
    if(!catalog.ok)return {verified,denied:false};
    const {lessons}=await catalog.json();
    const paid=lessons.find(l=>!l.free&&Number.isSafeInteger(l.id));
    if(!paid)return {verified,denied:false};
    const result=await fetch('/api/learning/'+paid.id,options);
    return {verified,denied:result.status===403};
   });
   if(!checks.verified||!checks.denied)throw Error();
   stage='free classroom';
   await page.locator('.study-title').waitFor({state:'visible',timeout:25000});
   stage='authorized playback';
   await page.locator('#studyVideoHost .study-play-button, .study-main-tutorial .study-play-button').first().click({timeout:15000});
   const iframe=page.locator('.study-content iframe[src*="youtube-nocookie.com/embed/"]');
   await iframe.waitFor({state:'visible',timeout:20000});
   stage='embedded player';
   const frame=page.frameLocator('.study-content iframe[src*="youtube-nocookie.com/embed/"]');
   const video=frame.locator('video').first();
   // YouTube renders different controls on touch devices and on desktop.
   // Wait for either autoplay or a visible Play control before measuring time.
   const play=frame.getByRole('button',{name:/^(play|play video|play \(k\))$/i}).filter({visible:true}).first();
   const timeout=15000;
   const ready=await Promise.any([
    video.evaluate(v=>new Promise(resolve=>{
     if(!v.paused)return resolve();
     v.addEventListener('playing',resolve,{once:true});
    }),undefined,{timeout}).then(()=>'playing'),
    play.waitFor({state:'visible',timeout}).then(()=>'control')
   ]);
   if(ready==='control'&&await video.evaluate(v=>v.paused,undefined,{timeout:500}).catch(()=>true)){
    await play.click({timeout});
   }
   stage='actual video progression';
   const progressed=await video.evaluate(async v=>{
    const start=v.currentTime;
    for(let n=0;n<40;n++){
     if(v.error)return false;
     if(!v.paused&&!v.seeking&&v.currentTime-start>=0.75)return true;
     await new Promise(resolve=>setTimeout(resolve,500));
    }
    return false;
   });
   if(!progressed)throw Error();
   console.log(label+': PASS (verified student, paid access denied, demo video progressed)');
  }catch{
   failed=true;console.log(label+': FAIL ('+stage+')');
  }finally{
   if(signedIn)await page.evaluate(()=>fetch('/api/auth/logout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'})).catch(()=>{});
   await context.close();
  }
 }
}finally{await browser.close()}
if(failed)process.exitCode=1;
