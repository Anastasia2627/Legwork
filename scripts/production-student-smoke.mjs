#!/usr/bin/env node
// Manual live test, with an existing, dedicated student account.
// Never logs email, password, token, iframe URL, response body, screenshots or traces.
import {fileURLToPath} from 'node:url';
import {chromium,devices} from 'playwright';

const production='https://legwork-school.vlasiuk-anastasiia15.workers.dev';
const demoPath='/#/study/24';
const seekSelector='.study-content .lgw-player-seek:not(:disabled)';
const transportSelector='.study-content .lgw-player-play:not(:disabled)';

// The same driver is exercised against a disposable fixture in the browser suite.
// Only the CLI below selects production and reads the workflow's secrets.
export async function verifyStudentDemo(page,{base,email,password,observeAutoplay=2500,playbackTimeout=20000}){
 let stage='open demo',loginAttempted=false;
 try{
  await page.goto(base+demoPath,{waitUntil:'domcontentloaded',timeout:25000});
  const returnedToDemo=url=>url.origin===base&&url.hash==='#/study/24';
  stage='guest registration to existing student login';
  await page.waitForURL(url=>url.origin===base&&url.hash==='#/register',{timeout:25000});
  const registration=page.locator('#authForm');
  await registration.locator('input[name=name]').waitFor({state:'visible',timeout:15000});
  await registration.locator('a[href="#/login"]').click();
  await page.waitForURL(url=>url.origin===base&&url.hash==='#/login',{timeout:15000});
  const form=page.locator('#authForm').filter({hasNot:page.locator('input[name=name]')});
  await form.waitFor({state:'visible',timeout:25000});
  stage='student login';
  await form.locator('input[name=email]').fill(email);
  await form.locator('input[name=password]').fill(password);
  loginAttempted=true;
  await form.locator('button[type=submit]').click();
  // Require the actual classroom and the intended demo after existing-student login.
  await page.locator('.study-content .study-title').waitFor({state:'visible',timeout:25000});
  await page.waitForURL(returnedToDemo,{timeout:25000});
  stage='verified student and paid access boundary';
  const checks=await page.evaluate(async()=>{
   const options={credentials:'same-origin',cache:'no-store'};
   const me=await fetch('/api/me',options);
   const user=me.ok?(await me.json()).user:null;
   if(user?.role!=='student'||user.staff||user.staff_mfa)return false;
   const emailStatus=await fetch('/api/account/email-status',options);
   if(!emailStatus.ok||(await emailStatus.json()).verified!==true)return false;
   const catalog=await fetch('/api/lessons',options);
   if(!catalog.ok)return false;
   const {lessons}=await catalog.json();
   const paid=lessons.find(l=>!l.free&&l.playback_ready!==false&&Number.isSafeInteger(l.id));
   if(!paid)return false;
   const result=await fetch('/api/learning/'+paid.id,options);
   return result.status===403;
  });
  if(!checks)throw Error();
  stage='authorized playback';
  await page.locator('.study-content .study-primary-video .study-play-button').first().click({timeout:15000});
  stage='embedded player ready';
  await page.locator(seekSelector).waitFor({state:'visible',timeout:20000});
  const start=Number(await page.locator(seekSelector).inputValue());
  if(!Number.isFinite(start))throw Error();
  stage='actual video progression';
  // The first-party seek control reflects the official player's current time.
  // Read it only: no seek action and no interaction with provider internals.
  const waitForProgress=timeout=>page.waitForFunction(({seekSelector,transportSelector,start})=>{
   const seek=document.querySelector(seekSelector),play=document.querySelector(transportSelector);
   return seek&&play?.dataset.playerIcon==='pause'&&Number(seek.value)-start>=0.75;
  },{seekSelector,transportSelector,start},{timeout});
  if(!await waitForProgress(observeAutoplay).then(()=>true,()=>false)){
   const play=page.locator(transportSelector+'[data-player-icon="play"]');
   if(await play.count())await play.click({timeout:5000});
   await waitForProgress(playbackTimeout);
  }
  return {ok:true,stage};
 }catch{
  return {ok:false,stage};
 }finally{
  if(loginAttempted&&new URL(page.url()).origin===base)await page.evaluate(()=>fetch('/api/auth/logout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'})).catch(()=>{});
 }
}

async function cli(){
 const email=process.env.LEGWORK_SMOKE_EMAIL,password=process.env.LEGWORK_SMOKE_PASSWORD;
 if(!email||!password){console.error('Dedicated student smoke credentials are not configured');process.exitCode=2;return}
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  for(const [label,options] of [
   ['desktop Chromium',{viewport:{width:1280,height:800}}],
   ['mobile Chromium emulation',devices['Pixel 7']]
  ]){
   const context=await browser.newContext(options);
   try{
    const result=await verifyStudentDemo(await context.newPage(),{base:production,email,password});
    if(result.ok)console.log(label+': PASS (verified student, paid access denied, demo video progressed)');
    else{console.log(label+': FAIL ('+result.stage+')');process.exitCode=1}
   }finally{await context.close()}
  }
 }catch{
  console.error('Student smoke could not complete');
  process.exitCode=1;
 }finally{await browser?.close().catch(()=>{})}
}
if(process.argv[1]===fileURLToPath(import.meta.url))await cli();
