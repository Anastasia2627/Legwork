import test from 'node:test';
import assert from 'node:assert/strict';
import {launchReport,probeSchool} from '../scripts/production-health.mjs';

const records={
 '/health':{ok:true},
 '/api/courses':{courses:[{id:1,title:'Legwork Lab'}]},
 '/api/lessons':{lessons:[{id:1,free:true},{id:2,free:false}]},
 '/api/bundles':{bundles:[]},
 '/api/content':{pages:{home:{en:{headlineTop:'Svitlana'}}}},
 '/api/media':{assets:{}},
 '/api/email/config':{enabled:true,provider:'gmail',registration_open:true,verification_required:true},
 '/api/payments/config':{enabled:false,provider:null,currency:'UAH'}
};
const json=(body,status=200)=>({
 status,ok:status>=200&&status<300,
 headers:{get:(name)=>name==='content-type'?'application/json':name==='cache-control'?'private, no-store':null},
 text:async()=>JSON.stringify(body)
});
const html=()=>({
 status:200,ok:true,headers:{get:(name)=>name==='content-type'?'text/html':null},
 text:async()=>'<title>LEGWORK Online School</title>'
});
function fakeFetch({overrides={},seen=[]}={}){
 return async(url,options)=>{
  const path=new URL(url).pathname; seen.push({path,options});
  if(overrides[path])return overrides[path];
  if(path==='/')return html();
  if(path==='/api/dashboard'||path.startsWith('/api/admin/')||path.startsWith('/api/account/')||path==='/api/payments/mine'||path==='/api/lessons/2/watch')
   return json({error:'Sign in first'},401);
  if(records[path])return json(records[path]);
  return json({error:'Not found'},404);
 };
}

test('Read-only availability checks database, catalog, static HTML and access controls',async()=>{
 const seen=[];
 const result=await probeSchool('https://legwork.example/',{fetchImpl:fakeFetch({seen}),timeoutMs:500,delayMs:0});
 assert.equal(result.ok,true);
 assert.equal(result.checks.length,21);
 assert.deepEqual(result.checks.find(x=>x.path==='/api/email/config').summary,records['/api/email/config']);
 assert.deepEqual(result.checks.find(x=>x.path==='/api/payments/config').summary,records['/api/payments/config']);
 assert.deepEqual(seen.map(x=>x.path),[
  '/health','/','/api/courses','/api/lessons','/api/bundles','/api/content','/api/media','/api/email/config','/api/payments/config',
  '/api/dashboard','/api/admin/overview','/api/admin/email-outbox','/api/admin/payments/readiness','/api/admin/mfa/status','/api/account/email-status','/api/account/sessions','/api/payments/mine','/api/admin/security-audit','/api/admin/backup','/api/admin/recovery','/api/lessons/2/watch'
 ]);
 assert.ok(seen.every(x=>x.options.method==='GET'&&x.options.redirect==='error'));
 assert.ok(seen.every(x=>!x.options.headers.Authorization&&!x.options.headers.Cookie));
 assert.ok(result.checks.every(x=>!('data' in x)),'No public data should be printed in monitor results');
});

test('Health failure is visible but never prints server details or secrets',async()=>{
 const fetchImpl=fakeFetch({overrides:{'/health':json({error:'LEGWORK initialization failed',secret:'must-not-appear'},503)}});
 const result=await probeSchool('https://legwork.example/',{fetchImpl,timeoutMs:50,delayMs:0});
 assert.equal(result.ok,false);
 assert.equal(result.checks[0].status,'failed');
 assert.match(result.checks[0].reason,/503/);
 assert.ok(!JSON.stringify(result).includes('must-not-appear'));
 assert.equal(result.checks.find(x=>x.path==='/').status,'ok');
});

test('Anonymous access and leaks of lesson video URLs fail closed',async()=>{
 const unsafe=fakeFetch({overrides:{
  '/api/dashboard':json({progress:[],account:{private:true}},200),
  '/api/lessons':json({lessons:[{id:2,free:false,video_url:'private-youtube-link'}]})
 }});
 const result=await probeSchool('https://legwork.example/',{fetchImpl:unsafe,timeoutMs:50,delayMs:0});
 assert.equal(result.ok,false);
 assert.match(result.checks.find(x=>x.path==='/api/dashboard').reason,/access unexpectedly allowed/);
 assert.match(result.checks.find(x=>x.path==='/api/lessons').reason,/private video field/);
 assert.ok(!JSON.stringify(result).includes('private-youtube-link'));
});

test('Missing catalog or malformed API response is a failure, invalid origins rejected',async()=>{
 const result=await probeSchool('https://legwork.example/',{fetchImpl:fakeFetch({
  overrides:{'/api/courses':json({courses:[]}),'/api/media':html()}
 }),timeoutMs:50,delayMs:0});
 assert.equal(result.ok,false);
 assert.match(result.checks.find(x=>x.path==='/api/courses').reason,/catalog empty/);
 assert.match(result.checks.find(x=>x.path==='/api/media').reason,/Expected JSON/);
 await assert.rejects(probeSchool('http://legwork.example',{}),/HTTPS/);
});

test('Read-only monitor rejects bypassed verification and unauthenticated operational APIs without exposing arbitrary fields',async()=>{
 const result=await probeSchool('https://legwork.example/',{fetchImpl:fakeFetch({overrides:{
  '/api/email/config':json({...records['/api/email/config'],verification_required:false,secret:'not-for-logs'}),
  '/api/admin/email-outbox':json({private:'not-for-logs'},200),
  '/api/payments/config':json({...records['/api/payments/config'],secret:'not-for-logs'})
 }}),delayMs:0});
 assert.equal(result.ok,false);assert.equal(result.checks.find(x=>x.path==='/api/email/config').status,'failed');assert.equal(result.checks.find(x=>x.path==='/api/admin/email-outbox').status,'failed');
 assert.ok(!JSON.stringify(result).includes('not-for-logs'));
});

test('Pre-launch expectations and private cache headers are enforced without writes',async()=>{
 const result=await probeSchool('https://legwork.example/',{delayMs:0,requirePaymentsDisabled:true,requireMailConfigured:true,fetchImpl:fakeFetch({overrides:{
 '/api/email/config':json({...records['/api/email/config'],enabled:false,provider:'disabled'}),
 '/api/payments/config':json({enabled:true,provider:'WayForPay',currency:'UAH'}),
 '/api/account/sessions':{...json({},401),headers:{get:()=>null}}
 }})});
 assert.equal(result.ok,false);assert.match(result.checks.find(x=>x.path==='/api/email/config').reason,/configuration is missing/);assert.match(result.checks.find(x=>x.path==='/api/payments/config').reason,/before approved launch/);assert.match(result.checks.find(x=>x.path==='/api/account/sessions').reason,/no-store/);
});


test('Prelaunch probe validates the designated free demo, registration and anonymous classroom boundaries',async()=>{
 const seen=[];
 const demo={id:24,slug:'legwork-lab',free:1,duration:11,public_preview_url:'https://media.example.org/demo.mp4'};
 const overrides={
  '/api/lessons':json({lessons:[demo,{id:2,free:false}]}),
  '/course':html(),'/shop':html(),'/mentorship':html(),'/courses':html(),'/es/shop':{...html(),text:async()=>'<html lang="es"><title>Legwork</title>'},'/es/courses':{...html(),text:async()=>'<html lang="es"><title>Legwork</title>'},'/api/me':json({user:null}),
  '/api/learning/24':json({},401),'/api/learning/24/materials':json({},401),
  '/api/learning/2':json({},401),'/api/learning/2/materials':json({},401)
 };
 const result=await probeSchool('https://legwork.example/',{fetchImpl:fakeFetch({overrides,seen}),delayMs:0,requireDemoReady:true});
 assert.equal(result.ok,true);
 assert.deepEqual(result.checks.find(x=>x.path==='demo-lesson-24-metadata').summary,{duration_minutes:11,public_preview_configured:true});
 assert.ok(!JSON.stringify(result).includes('media.example.org'));
 assert.ok(seen.every(x=>x.options.method==='GET'));
 const broken=await probeSchool('https://legwork.example/',{delayMs:0,requireDemoReady:true,fetchImpl:fakeFetch({overrides:{
  ...overrides,'/api/lessons':json({lessons:[{...demo,duration:0},{id:2,free:false}]}),
  '/api/email/config':json({...records['/api/email/config'],registration_open:false}),
  '/api/learning/2':json({lesson:{private:true}},200)
 }})});
 assert.equal(broken.ok,false);
 assert.match(broken.checks.find(x=>x.path==='demo-lesson-24-metadata').reason,/missing or zero/);
 assert.match(broken.checks.find(x=>x.path==='/api/email/config').reason,/registration is closed/);
 assert.match(broken.checks.find(x=>x.path==='/api/learning/2').reason,/access unexpectedly allowed/);
});

test('Stripe in USD is recognized without silently allowing a premature launch',async()=>{
 const config={enabled:true,provider:'Stripe',currency:'USD'};
 const check=(payment,options={})=>probeSchool('https://legwork.example/',{delayMs:0,...options,fetchImpl:fakeFetch({overrides:{'/api/payments/config':json(payment)}})});
 assert.equal((await check(config)).ok,true);
 assert.equal((await check({...config,currency:'UAH'})).ok,false);
 assert.equal((await check(config,{requirePaymentsDisabled:true})).ok,false);
 assert.equal((await check({enabled:false,provider:null,currency:'USD'})).ok,true);
 await assert.rejects(check(config,{requireLaunch:true,requirePaymentsDisabled:true}),/either launch/);
});

test('Commercial report summarizes missing policies, payments and broken packages without logging private data',()=>{
 const documents=Object.fromEntries(['terms','privacy','refunds'].map(key=>[key,{en:'Not for logs',es:'No registrar'}]));
 const data={
  indexable:true,content:{documents},media:{assets:{school_contact:{url:'https://example.org'}}},
  'payment-config':{enabled:true,provider:'Stripe',currency:'USD'},
  'email-config':{enabled:true,registration_open:true,verification_required:true},
  courses:{courses:[{id:1,price:16000}]},
  lessons:{lessons:[{id:1,free:true,course_id:1,playback_ready:true},{id:2,free:false,course_id:1,playback_ready:true}]},
  bundles:{bundles:[{lesson_ids:[1,2]}]}
 };
 assert.deepEqual(launchReport(data).blockers,[]);
 delete documents.terms.en;
 data.lessons.lessons[1].playback_ready=false;
 data['payment-config'].enabled=false;
 const result=launchReport(data);
 assert.deepEqual(result.blockers,['stripe_usd','terms_en','lesson_media','bundle_content']);
 assert.ok(!JSON.stringify(result).includes('Not for logs'));
});

test('Launch checklist separates optional assets from unavailable or paused lessons',()=>{
 const base={playback_ready:true,course_id:1};
 const url='https://example.org/clip.mp4';
 const lessons=[
  {...base,id:24,free:1,thumbnail_available:1},
  {...base,id:25,cover_url:' ',public_preview_url:'',free_demo_id:24,additional_video_count:0},
  {...base,id:26,cover_url:url,public_preview_url:url,free_demo_id:24,additional_video_count:2},
  {...base,id:27,sale_paused:1},
  {...base,id:28,playback_ready:false},
  {...base,id:'invalid'}
 ];
 const report=()=>launchReport({lessons:{lessons}});
 const result=report();
 assert.deepEqual(result.missing_custom_cover_ids,[24,25]);
 assert.deepEqual(result.missing_public_preview_ids,[25]);
 assert.deepEqual(result.no_extra_video_ids,[25]);
 assert.deepEqual(result.extra_video_ids,[26]);
 assert.ok(!JSON.stringify(result).includes(url));
 assert.ok(!result.blockers.includes('free_demo'));
 lessons[0].sale_paused=1;
 assert.ok(report().blockers.includes('free_demo'));
});
