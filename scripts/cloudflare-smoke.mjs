/**
 * No credentials or customer data. Launches a disposable local Worker and
 * checks the public/private route contract before anyone deploys to Cloudflare.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';

const root = path.resolve(import.meta.dirname, '..');
const varsFile = path.join(root, '.dev.vars');
const origin = 'http://127.0.0.1:8787';
const vars = {
  SESSION_SECRET: randomBytes(32).toString('hex'),
  ADMIN_PASSWORD: 'LocalTest-' + randomBytes(16).toString('hex'),
  SITE_ORIGIN: origin,
};
let server;
let persistence;
let log = '';
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

try {
  await fs.writeFile(varsFile, Object.entries(vars).map(([k,v]) => k+'='+v).join('\n')+'\n',{mode:0o600,flag:'wx'});
  persistence = await fs.mkdtemp(path.join(tmpdir(),'legwork-worker-smoke-'));
  server = spawn('npx', ['wrangler','dev','--ip','127.0.0.1','--port','8787','--persist-to',persistence], {
    cwd: root, env: process.env, stdio: ['ignore','pipe','pipe'],
    // A separate POSIX process group ensures npx, wrangler and workerd all stop.
    detached: process.platform !== 'win32',
  });
  for (const stream of [server.stdout,server.stderr]) {
    stream.on('data', part => { log = (log + String(part)).slice(-25_000); });
  }
  let healthy = false;
  for (let attempt = 0; attempt < 35; attempt++) {
    if (server.exitCode != null) break;
    try {
      const response = await fetch(origin+'/health');
      if (response.ok && (await response.json()).ok === true) { healthy=true; break; }
    } catch {}
    await pause(1000);
  }
  assert(healthy, 'Cloudflare /health not ready. Recent Wrangler output:\n'+log);

  const courses = await fetch(origin+'/api/courses');
  const courseBody = await courses.json();
  assert(courses.ok && courseBody.courses?.length, 'Cloudflare lost public courses');

  const lessons = await fetch(origin+'/api/lessons');
  const lessonBody = await lessons.json();
  assert(lessons.ok && lessonBody.lessons?.length, 'Cloudflare lost lesson catalog');
  assert(!JSON.stringify(lessonBody).includes('video_url'), 'Public catalog exposes private video URL');

  const seo=await fetch(origin+'/api/public-seo?path=%2F');
  assert(seo.ok&&(await seo.json()).path==='/', 'Public SEO route is missing or shadowed by API fallback: HTTP '+seo.status);
  const missing=await fetch(origin+'/course/unknown-smoke-test-course');
  assert(missing.status===404,'Unknown course should remain HTTP 404');
  const home = await fetch(origin+'/',{redirect:'manual'});
  const html=await home.text();
  assert(home.ok && html.includes('/css/premium.css') && html.includes('/app.js?v='), 'Static homepage shell missing; HTTP '+home.status+'; content type '+home.headers.get('content-type')+'; redirect '+(home.headers.get('location')||'none')+'; body length '+html.length);
  assert(home.headers.get('X-Legwork-Public-Shell')==='route-v2','Unexpected public shell version');
  const tracked=await fetch(origin+'/?utm_source=release-smoke',{redirect:'manual'});
  assert(tracked.ok&&(await tracked.text()).includes('/app.js?v='),'Tracking query must not break the public homepage');
  const head=await fetch(origin+'/',{method:'HEAD',redirect:'manual'});
  assert(head.ok&&(await head.text())==='', 'Public homepage HEAD request failed');
  const internal=await fetch(origin+'/internal/public-seo?path=%2F');
  assert(internal.status===404,'Internal metadata route must not be externally reachable');
  const css=await fetch(origin+'/css/reference-2026.css');
  assert(css.ok && (css.headers.get('content-type')||'').includes('text/css') && (await css.text()).includes('.home-hero'), 'Public stylesheet asset unavailable');
  for(const route of ['/course','/shop','/mentorship','/es','/about','/es/about']){
    const page=await fetch(origin+route,{redirect:'manual'});
    const markup=await page.text();
    if(route.endsWith('/about'))assert(markup.includes('"@type":"ProfilePage"')&&markup.includes('href="'+origin+route+'"'),'Teacher profile metadata missing');
    assert(page.ok&&markup.includes('/app.js?v='),'Public HTML route '+route+' failed: HTTP '+page.status);
  }

  const privatePage = await fetch(origin+'/api/dashboard');
  assert(privatePage.status === 401, 'Private dashboard accessible without authentication');

  const paidLesson = lessonBody.lessons.find(row => !row.free);
  assert(paidLesson, 'No paid lesson to check');
  const denied = await fetch(origin+'/api/lessons/'+paidLesson.id+'/watch');
  assert(denied.status === 401, 'Paid lesson video exposed without authentication');

  const payments = await fetch(origin+'/api/payments/config');
  assert(payments.ok && (await payments.json()).enabled === false, 'Default local Worker payments should be disabled');
  const browserReturn = await fetch(origin+'/api/payments/wayforpay/return/1', {
    method:'POST',headers:{Origin:'https://secure.wayforpay.com'},
    body:new URLSearchParams({transactionStatus:'Approved'}),redirect:'manual'
  });
  assert(browserReturn.status === 303 && browserReturn.headers.get('location') === '/#/payment/1',
    'WayForPay return must navigate with GET to the private payment UI, even after a cross-site form POST');

  const email = await fetch(origin+'/api/email/config');
  assert(email.ok && (await email.json()).enabled === false, 'Unconfigured mail should be disabled');

  // Local smoke runs with an HTTP loopback origin and NODE_ENV=development.
  // Unlike production, development intentionally allows account creation without SMTP.
  const register = await fetch(origin+'/api/auth/register', {
    method:'POST',headers:{'Origin':origin,'Content-Type':'application/json'},
    body:JSON.stringify({name:'Test',email:'test@example.com',password:'NeverUseThisPassword123!'}),
  });
  const registration = await register.json().catch(()=>({}));
  assert(register.ok && registration.user?.email === 'test@example.com',
    'Local development registration failed: '+register.status+' '+JSON.stringify(registration));
  const session = register.headers.get('set-cookie')?.split(';')[0];
  assert(session?.startsWith('legwork_session='), 'Signed-in session cookie not returned');
  const studentDash = await fetch(origin+'/api/dashboard',{headers:{Cookie:session}});
  assert(studentDash.ok, 'Registered student dashboard failed: '+studentDash.status);
  const protectedAdmin = await fetch(origin+'/api/admin/overview',{headers:{Cookie:session}});
  assert(protectedAdmin.status === 403, 'Student accessed protected admin API');
  const unpaidVideo = await fetch(origin+'/api/lessons/'+paidLesson.id+'/watch',{headers:{Cookie:session}});
  assert(unpaidVideo.status === 403, 'Signed-in student accessed unpaid YouTube lesson');
  console.log('Cloudflare local smoke passed: health, catalog, public privacy, account session, student/admin gate, paid video gate and static assets.');
} finally {
  if (server) {
    const killGroup = (signal) => {
      try {
        if (process.platform === 'win32') server.kill(signal);
        else process.kill(-server.pid, signal);
      } catch (error) {
        if (error.code !== 'ESRCH') throw error;
      }
    };
    killGroup('SIGTERM');
    await pause(650);
    killGroup('SIGKILL');
    server.stdout?.destroy();
    server.stderr?.destroy();
    server.unref();
  }
  await fs.rm(varsFile,{force:true});
  if(persistence)await fs.rm(persistence,{recursive:true,force:true});
}
