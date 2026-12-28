#!/usr/bin/env node
/**
 * Read-only production availability + permission smoke.
 * Checks ONLY public data and rejected anonymous requests.
 * Never authenticates, mutates the school, or prints sensitive response bodies.
 */
const PUBLIC_ENDPOINTS=[
 {path:'/health',kind:'health'},
 {path:'/',kind:'homepage'},
 {path:'/api/courses',kind:'courses'},
 {path:'/api/lessons',kind:'lessons'},
 {path:'/api/bundles',kind:'bundles'},
 {path:'/api/content',kind:'content'},
 {path:'/api/media',kind:'media'},
 {path:'/api/email/config',kind:'email-config'},
 {path:'/api/payments/config',kind:'payment-config'},
];
const PRIVATE_ENDPOINTS=['/api/dashboard','/api/admin/overview','/api/admin/email-outbox','/api/admin/payments/readiness','/api/admin/mfa/status','/api/account/email-status','/api/account/sessions','/api/payments/mine','/api/admin/security-audit','/api/admin/backup','/api/admin/recovery'];
const MAX_PAYLOAD_BYTES=512_000;

function statusReason(status,kind) {
 if(status===503) return kind==='health'?'Backend unavailable (503; check Worker runtime secrets and initialization)':'Backend unavailable (503)';
 if(status===429)return 'Rate limited (429)';
 return 'HTTP '+status;
}

async function responseBody(response) {
 const type=response.headers?.get?.('content-type')||'';
 if(!type.toLowerCase().includes('json'))throw Error('Expected JSON response');
 const sizeHeader=Number(response.headers?.get?.('content-length')||0);
 if(sizeHeader>MAX_PAYLOAD_BYTES)throw Error('Unexpectedly large API response');
 const raw=await response.text();
 if(raw.length>MAX_PAYLOAD_BYTES)throw Error('Unexpectedly large API response');
 try {return JSON.parse(raw)} catch {throw Error('Invalid API JSON')}
}

function verifyPublic(kind,data) {
 if(kind==='health') {
  if(data?.ok!==true)throw Error('Database health check failed');
  return;
 }
 if(kind==='courses'||kind==='lessons'||kind==='bundles'){
  if(!Array.isArray(data?.[kind]))throw Error('Public '+kind+' array missing');
  if((kind==='courses'||kind==='lessons')&&data[kind].length===0)throw Error('Public '+kind+' catalog empty');
  if(kind==='lessons'&&JSON.stringify(data).includes('"video_url"'))throw Error('Public catalog exposes a private video field');
 } else if(kind==='email-config'){
  if(typeof data?.enabled!=='boolean'||!['disabled','gmail','brevo','resend','smtp'].includes(data?.provider)||typeof data?.registration_open!=='boolean'||data?.verification_required!==true)throw Error('Invalid mail configuration or production verification disabled');
  if(data.enabled&&data.provider==='disabled')throw Error('Inconsistent mail configuration');
 } else if(kind==='payment-config'){
  const expected={USD:'Stripe',UAH:'WayForPay'};
  if(typeof data?.enabled!=='boolean'||!Object.hasOwn(expected,data.currency)||data.provider!==(data.enabled?expected[data.currency]:null))throw Error('Invalid payment configuration');
 } else if(kind==='content') {
  if(!data?.pages?.home?.en)throw Error('Public editorial content missing');
 } else if(kind==='media') {
  if(!data?.assets||typeof data.assets!=='object'||Array.isArray(data.assets))throw Error('Public media registry missing');
 }
}

// Fail closed on launch, but keep prelaunch diagnostics usable on a
// deliberately non-indexable deployment. Never echo HTML or header values.
export function checkLaunchPage(response,html,canonical){
 const header=name=>response.headers.get(name)||'';
 if(!header('content-security-policy')||header('x-content-type-options')!=='nosniff'||
    header('x-frame-options')!=='DENY'||!header('strict-transport-security')){
  throw Error('Missing public page security headers');
 }
 if(!html.includes('property="og:url" content="'+canonical+'"')||
    !/<meta name="description" content="[^"]+"/.test(html)||
    !/<meta property="og:title" content="[^"]+"/.test(html))throw Error('Missing page or sharing metadata');
 const raw=html.match(/<script[^>]*id="publicSeoSchema"[^>]*>([^<]+)<\/script>/)?.[1];
 let schema;
 try{schema=JSON.parse(raw)}catch{throw Error('Invalid structured data')}
 if(schema?.url!==canonical||!schema['@type'])throw Error('Structured data does not match public page');
}

export async function probeSchool(origin,{fetchImpl=fetch,timeoutMs=8000,delayMs=750,requirePaymentsDisabled=false,requireMailConfigured=false,requireDemoReady=false,checkProfiles=false,requireLaunch=false}={}) {
 const url=new URL(origin);
 if(url.username||url.password||url.protocol!=='https:'||url.pathname!=='/'||url.search||url.hash)
  throw Error('Monitor requires a public HTTPS origin');
 const results=[];
 const publicData={};
 if(requireLaunch){
  if(requirePaymentsDisabled)throw Error('Select either launch or prelaunch mode');
  requireMailConfigured=true;
  requireDemoReady=true;
 }
 const call=async(path,kind)=>{
  const started=performance.now();
  let last;
  for(let attempt=1;attempt<=2;attempt++){
   try {
    let response=await fetchImpl(url.origin+path,{
     method:'GET',redirect:['/courses','/es/courses'].includes(path)?'manual':'error',
     headers:{'Cache-Control':'no-cache','Accept':kind==='homepage'?'text/html':'application/json'},
     signal:AbortSignal.timeout(timeoutMs)
    });
    if(['/courses','/es/courses'].includes(path)&&response.status===302){
     const next=response.headers.get('location');
     if(!/^\/(?:es\/)?course(?:\/[a-z0-9-]{2,80})?$/.test(next))throw Error('Invalid directory redirect');
     response=await fetchImpl(url.origin+next,{method:'GET',redirect:'error',signal:AbortSignal.timeout(timeoutMs)});
    }
    if(kind==='private') {
     if(response.status!==401)throw Error(response.status===200?'Anonymous access unexpectedly allowed':statusReason(response.status,kind));
     if(!/(?:^|,\s*)no-store(?:\s*,|$)/i.test(response.headers?.get?.('cache-control')||''))throw Error('Private endpoint response lacks no-store');
    }else if(!response.ok){
     if(kind==='health'&&response.status===503){
      // Only classify known public error messages. Never print arbitrary bodies.
      const health=await responseBody(response).catch(()=>null);
      const known={
       'Server secrets must be configured before starting LEGWORK':'Required Worker secrets are missing or too short',
       'Production requires an HTTPS SITE_ORIGIN':'Worker SITE_ORIGIN is not HTTPS',
       'LEGWORK initialization failed':'Durable Object initialization failed; inspect Worker logs'
      };
      const reason=Object.hasOwn(known,health?.error)?known[health.error]:null;
      if(reason)throw Error('HTTP 503: '+reason);
     }
     throw Error(statusReason(response.status,kind));
    }
    else if(kind==='homepage'){
     const type=response.headers?.get?.('content-type')||'';
     if(!type.includes('html'))throw Error('Expected HTML response');
     const html=await response.text();
     if(!/SVITLANA|LEGWORK/i.test(html))throw Error('Homepage content missing');
     if(path.endsWith('/about')&&!html.includes('"@type":"ProfilePage"'))throw Error('Teacher profile metadata missing');
     if(path==='/')publicData.indexable=response.headers.get('x-robots-tag')==='index, follow'&&html.includes('content="index,follow"');
     if(requireLaunch){
      const target=new URL(response.url||url.origin+path);
      if(target.origin!==url.origin)throw Error('Unexpected page origin');
      checkLaunchPage(response,html,target.href);
      if(!html.includes('rel="canonical" href="'+target.href+'"')||!html.includes('id="publicSeoSchema"')||!html.includes('content="index,follow"')||/noindex/i.test(response.headers.get('x-robots-tag')||''))throw Error('Missing live canonical, schema or indexing permission');
     }
     if((path==='/es'||path.startsWith('/es/'))&&!/<html\s+lang="es"/i.test(html))throw Error('Spanish landing page language is incorrect');
    }else{
     const json=await responseBody(response);
     verifyPublic(kind,json);
     publicData[kind]=json;
     if(kind==='payment-config'&&requirePaymentsDisabled&&json.enabled)throw Error('Checkout enabled before approved launch');
     if(kind==='email-config'&&requireMailConfigured&&!json.enabled)throw Error('Expected transactional mail configuration is missing');
     if(kind==='email-config'&&requireDemoReady&&!json.registration_open)throw Error('Public registration is closed');
     if(kind==='guest'&&json?.user!==null)throw Error('Anonymous session is not isolated');
     if(kind==='lessons')return {path,status:'ok',attempt,data:json};
     if(kind==='email-config')return {path,status:'ok',attempt,summary:{enabled:json.enabled,provider:json.provider,registration_open:json.registration_open,verification_required:json.verification_required}};
     if(kind==='payment-config')return {path,status:'ok',attempt,summary:{enabled:json.enabled,provider:json.provider,currency:json.currency}};
    }
    return {path,status:'ok',attempt,elapsed_ms:Math.round(performance.now()-started)};
   } catch(error){
    last=error;
    if(attempt===1&&delayMs>0)await new Promise(ok=>setTimeout(ok,delayMs));
   }
  }
  return {path,status:'failed',reason:String(last?.message||'Unknown error').slice(0,130)};
 };
 let publicLessons=null;
 for(const endpoint of PUBLIC_ENDPOINTS) {
  const result=await call(endpoint.path,endpoint.kind);
  if(endpoint.kind==='lessons'&&result.status==='ok')publicLessons=result.data.lessons;
  delete result.data;
  results.push(result);
 }
 for(const path of PRIVATE_ENDPOINTS) results.push(await call(path,'private'));
 const paidLesson=publicLessons?.find(l=>!l.free&&Number.isSafeInteger(l.id)&&l.id>0);
 if(paidLesson) results.push(await call('/api/lessons/'+paidLesson.id+'/watch','private'));
 else results.push({path:'paid-lesson-access',status:'failed',reason:'Unable to verify paid lesson protection'});
 if(requireDemoReady){
  for(const path of ['/course','/shop','/mentorship','/courses','/es/shop','/es/courses'])results.push(await call(path,'homepage'));
  results.push(await call('/api/me','guest'));
  const demo=publicLessons?.find(l=>Number(l.id)===24&&l.slug==='legwork-lab'&&Boolean(l.free));
  const valid=demo&&demo.playback_ready!==false&&Number.isFinite(Number(demo.duration))&&Number(demo.duration)>0;
  results.push({path:'demo-lesson-24-metadata',status:valid?'ok':'failed',...(valid?{summary:{duration_minutes:Number(demo.duration),public_preview_configured:Boolean(demo.public_preview_url)}}:{reason:demo?.playback_ready===false?'Free lesson has no playable video':demo?'Demo duration is missing or zero':'Expected free demo lesson 24 is not published'})});
  if(demo){results.push(await call('/api/learning/24','private'));results.push(await call('/api/learning/24/materials','private'))}
  if(paidLesson){results.push(await call('/api/learning/'+paidLesson.id,'private'));results.push(await call('/api/learning/'+paidLesson.id+'/materials','private'))}
 }
 if(requireLaunch||checkProfiles){
  for(const path of ['/about','/es/about'])results.push(await call(path,'homepage'));
 }
 if(requireLaunch){
  for(const path of ['/es','/es/course','/es/mentorship'])results.push(await call(path,'homepage'));
  for(const path of ['/robots.txt','/sitemap.xml']){
   try{
    const response=await fetchImpl(url.origin+path,{redirect:'error',signal:AbortSignal.timeout(timeoutMs)});
    const text=await response.text();
    const valid=path==='/robots.txt'
     ?text.includes('Sitemap: '+url.origin+'/sitemap.xml')&&!/^Disallow:\s*\/\s*$/m.test(text)
     :['/','/course','/shop','/mentorship','/about','/es','/es/course','/es/shop','/es/mentorship','/es/about'].every(p=>text.includes('<loc>'+url.origin+p+'</loc>'));
    if(!response.ok||!valid)throw Error();
    results.push({path,status:'ok'});
   }catch{results.push({path,status:'failed',reason:'Missing or invalid search discovery file'})}
  }
 }
 const summary=launchReport(publicData);
 if(requireDemoReady)results.push({path:'commercial-readiness',status:requireLaunch&&summary.blockers.length?'failed':summary.blockers.length?'pending':'ok',summary});
 return {ok:results.every(r=>r.status==='ok'||r.status==='pending'&&!requireLaunch),checks:results};
}

// Only aggregate public information. Never log source documents, links or buyer data.
export function launchReport(data){
 const lessons=data.lessons?.lessons||[],courses=data.courses?.courses||[];
 const payment=data['payment-config'],mail=data['email-config'];
 const documents=data.content?.documents,assets=data.media?.assets;
 const playable=new Set(lessons.filter(l=>l.playback_ready===true).map(l=>l.id));
 const visible=lessons.filter(l=>playable.has(l.id)&&Number.isSafeInteger(l.id)&&!Number(l.sale_paused));
 const hasAsset=value=>typeof value==='string'&&value.trim().length>0;
 const blockers=[];
 if(!data.indexable)blockers.push('indexing');
 if(!payment?.enabled||payment.provider!=='Stripe'||payment.currency!=='USD')blockers.push('stripe_usd');
 if(!mail?.enabled||!mail.registration_open||!mail.verification_required)blockers.push('registration_or_email');
 if(!assets?.school_contact?.url)blockers.push('contact');
 for(const lang of ['en','es'])for(const key of ['terms','privacy','refunds']){
  const text=documents?.[key]?.[lang];
  if(typeof text!=='string'||!text.trim())blockers.push(key+'_'+lang);
 }
 if(!visible.some(l=>l.free))blockers.push('free_demo');
 if(!courses.length||courses.some(c=>!Number.isSafeInteger(c.price)||c.price<50||!lessons.some(l=>l.course_id===c.id&&!l.free)))blockers.push('course_inventory');
 // A free placeholder is hidden from discovery and is not part of a
 // purchase. A paid lesson still belongs to its course if sold only there.
 const missing=lessons.filter(l=>!playable.has(l.id));
 if(missing.some(l=>!l.free))blockers.push('lesson_media');
 if(data.bundles?.bundles?.some(b=>!Array.isArray(b.lesson_ids)||new Set(b.lesson_ids).size<2||b.lesson_ids.some(id=>!playable.has(id))))blockers.push('bundle_content');
 return {courses:courses.length,lessons:lessons.length,playable:playable.size,
  unavailable_ids:lessons.filter(l=>!playable.has(l.id)&&Number.isSafeInteger(l.id)).map(l=>l.id),
  hidden_free_ids:missing.filter(l=>l.free&&Number.isSafeInteger(l.id)).map(l=>l.id),
  paid_missing_media_ids:missing.filter(l=>!l.free&&Number.isSafeInteger(l.id)).map(l=>l.id),
  missing_custom_cover_ids:visible.filter(l=>!hasAsset(l.cover_url)).map(l=>l.id),
  missing_public_preview_ids:visible.filter(l=>!l.free&&!hasAsset(l.public_preview_url)).map(l=>l.id),
  missing_duration_ids:lessons.filter(l=>playable.has(l.id)&&!(l.duration>0)&&Number.isSafeInteger(l.id)).map(l=>l.id),
  no_extra_video_ids:lessons.filter(l=>l.free_demo_id&&l.additional_video_count===0&&Number.isSafeInteger(l.id)).map(l=>l.id),
  extra_video_ids:lessons.filter(l=>l.free_demo_id&&l.additional_video_count>0&&Number.isSafeInteger(l.id)).map(l=>l.id),
  shared_demo_ids:lessons.filter(l=>l.free_demo_id&&Number.isSafeInteger(l.id)).map(l=>l.id),
  missing_duration:lessons.filter(l=>!(l.duration>0)).length,blockers};
}

if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const origin=process.argv.slice(2).find(value=>!value.startsWith('--'));
 if(!origin){console.error('Usage: node scripts/production-health.mjs https://your-production-worker');process.exitCode=2}
 else try{
  const result=await probeSchool(origin,{checkProfiles:process.argv.includes('--check-profiles'),requireLaunch:process.argv.includes('--require-launch'),requirePaymentsDisabled:process.argv.includes('--require-payments-disabled'),requireMailConfigured:process.argv.includes('--require-mail-configured'),requireDemoReady:process.argv.includes('--require-demo-ready')});
  for(const check of result.checks) console.log(check.path+': '+check.status+(check.reason?' ('+check.reason+')':'')+(check.summary?' '+JSON.stringify(check.summary):''));
  if(!result.ok)process.exitCode=1;
 }catch(error){console.error('Health monitor failed:',error.message);process.exitCode=1}
}
