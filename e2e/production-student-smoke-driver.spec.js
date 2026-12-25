import {test,expect} from '@playwright/test';
import {verifyStudentDemo} from '../scripts/production-student-smoke.mjs';

for(const advancing of [true,false])for(const registrationOpen of [true,false]){
 test('Student demo smoke distinguishes '+(advancing?'an advancing player clock':'a static player')+' under a disposable fixture (registration '+registrationOpen+')',async({page,baseURL})=>{
  const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000};
  const free={id:24,course_id:1,title:'Lesson 8 (Free Demo)',free:true,kind:'Tutorial',duration:15,video_available:true,homework_url:'',completed:false,content:{}};
  const paid={...free,id:25,title:'Locked paid lesson',free:false,playback_ready:true,price:1500};
  let user=null,loginCalls=0,logoutCalls=0,paidChecks=0,signupCalls=0;
  await page.route('**/api/auth/register',r=>{signupCalls++;return r.fulfill({status:400,json:{error:'Fixture does not register accounts'}})});
  for(const [path,json] of Object.entries({'/api/email/config':{registration_open:registrationOpen,enabled:true,verification_required:true},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[free,paid]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/email-status':{verified:true},'/api/account/activity':{ok:true},'/api/learning/24/materials':{materials:[]}})){
   await page.route('**'+path,r=>r.fulfill({json}));
  }
  await page.route('**/api/me',r=>r.fulfill({json:{user}}));
  await page.route('**/api/auth/login',r=>{loginCalls++;user={id:11,role:'student',name:'Fixture Student'};return r.fulfill({json:{user}})});
  await page.route('**/api/auth/logout',r=>{logoutCalls++;user=null;return r.fulfill({json:{ok:true}})});
  await page.route('**/api/learning/24',r=>r.fulfill({json:{lesson:free,course:{...course,tier:'none'},syllabus:[{...free,accessible:true}]}}));
  await page.route('**/api/learning/25',r=>{paidChecks++;return r.fulfill({status:403,json:{error:'Lesson is locked'}})});
  await page.route('**/api/learning/24/playback',r=>r.fulfill({json:{provider:'youtube',ttl_ms:120000,lease_id:'a'.repeat(32),watermark:'LGW-'+'A'.repeat(20),video_id:'abcdefghijk'}}));
  await page.route('**/api/learning/playback/stop',r=>r.fulfill({json:{ok:true}}));
  await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Disposable playback fixture</title>'}));
  await page.addInitScript(advancing=>{
   window.YT={Player:class{
    constructor(_frame,{events}){this.since=null;queueMicrotask(()=>events.onReady({target:this}))}
    getAvailablePlaybackRates(){return [1]}
    getCurrentTime(){return advancing&&this.since!==null?(performance.now()-this.since)/1000:0}
    getDuration(){return 120}
    getPlayerState(){return this.since===null?2:1}
    playVideo(){this.since=performance.now()}
    pauseVideo(){this.since=null}
    getVolume(){return 100}
    isMuted(){return false}
    getPlaybackRate(){return 1}
    setPlaybackRate(){}
    destroy(){}
   }};
  },advancing);
  const result=await verifyStudentDemo(page,{base:baseURL,email:'fixture@example.test',password:'FixtureOnlyPassword!',observeAutoplay:300,playbackTimeout:advancing?5000:1600});
  expect(result).toEqual({ok:advancing,stage:'actual video progression'});
  expect({loginCalls,logoutCalls,paidChecks,signupCalls}).toEqual({loginCalls:1,logoutCalls:1,paidChecks:1,signupCalls:0});
 });
}
