import {servePrivateVideo} from './private-video.js';
import indexTemplate from '../public/index.html';
import { DurableObject } from 'cloudflare:workers';
import { connect as smtpConnect } from 'cloudflare:sockets';
import { handleAsNodeRequest } from 'cloudflare:node';
import { createDurableSqlite } from './sqlite-adapter.js';
import { secureCloudflareResponse } from './response-security.js';
import { createCloudflareApp } from './generated/app.js';
import { resolveSchoolEnvironment } from './environment.js';
import { importDeploymentLessons } from './deployment-lesson-import.js';
import { publishDeploymentDemoLesson } from './deployment-demo-lesson.js';

const API_PATHS = ['/api/', '/media/'];
import {canonicalOrigin,seoIndexAllowed,renderPublicSeo,sitemapXml,robotsText,publicSeoModel} from '../lib/public-seo.js';
const fixedPublicPages=new Set(['/','/courses','/course','/shop','/mentorship','/es','/es/course','/es/mentorship','/es/shop','/es/courses']);
const isPublicPage=path=>fixedPublicPages.has(path)||/^\/course\/[a-z0-9-]{2,80}$/.test(path);
const security=secureCloudflareResponse;

export class LegworkStore extends DurableObject {
  async fetch(request) {
    const deployment = resolveSchoolEnvironment(this.env, request.url);
    if (!this.server) {
      if (!this.env.SESSION_SECRET || this.env.SESSION_SECRET.length < 32 ||
          !this.env.ADMIN_PASSWORD || this.env.ADMIN_PASSWORD.length < 12) {
        return Response.json({ error: 'Server secrets must be configured before starting LEGWORK' }, { status: 503 });
      }
      const origin = this.env.SITE_ORIGIN || new URL(request.url).origin;
      if (!/^https:\/\//.test(origin) && !['localhost', '127.0.0.1', '::1'].includes(new URL(request.url).hostname)) {
        return Response.json({ error: 'Production requires an HTTPS SITE_ORIGIN' }, { status: 503 });
      }
      const values = {
        NODE_ENV: origin.startsWith('https:') ? 'production' : 'development',
        SITE_ORIGIN: origin,
        SESSION_SECRET: this.env.SESSION_SECRET,
        ADMIN_PASSWORD: this.env.ADMIN_PASSWORD,
        RESEND_API_KEY: this.env.RESEND_API_KEY || '',
        RESEND_WEBHOOK_SECRET: this.env.RESEND_WEBHOOK_SECRET || '',
        MAIL_FROM: this.env.MAIL_FROM || '',
        WAYFORPAY_MERCHANT_ACCOUNT: this.env.WAYFORPAY_MERCHANT_ACCOUNT || '',
        WAYFORPAY_SECRET_KEY: this.env.WAYFORPAY_SECRET_KEY || '',
        WAYFORPAY_UAH_PER_USD: this.env.WAYFORPAY_UAH_PER_USD || '',
        WAYFORPAY_DOMAIN: this.env.WAYFORPAY_DOMAIN || '',
        WAYFORPAY_CHECKOUT_PAUSED: this.env.WAYFORPAY_CHECKOUT_PAUSED || '',
        PAYMENT_PROVIDER: this.env.PAYMENT_PROVIDER || 'disabled',
        REGISTRATION_OPEN: this.env.REGISTRATION_OPEN || 'true',
        PUBLIC_INDEXING_ENABLED: deployment.stage==='production'&&this.env.PUBLIC_INDEXING_ENABLED==='true'?'true':'false',
        TRUST_PROXY_HOPS: '1',
        DEPLOYMENT_STAGE: deployment.stage,
      };
      for (const [key, value] of Object.entries(values)) process.env[key] = String(value);
      try {
        this.db = createDurableSqlite(this.ctx.storage);
        const built = createCloudflareApp(this.db, this.env, this.ctx, smtpConnect);
        // Failed opt-in imports never make the normal site unavailable or expose payloads in logs.
        try {
          const report=importDeploymentLessons(this.db,this.env,deployment.stage);
          if(report&&!report.alreadyApplied)console.info('LEGWORK private draft import:',JSON.stringify(report));
        } catch {
          console.error('LEGWORK private draft import rejected; no lesson changes committed.');
        }
        try {
          if(publishDeploymentDemoLesson(this.db,this.env,deployment.stage))console.info('LEGWORK selected free demo created.');
        } catch {
          console.error('LEGWORK selected free demo rejected; no lesson changes committed.');
        }
        this.mail = built.mail;
        this.server = built.app.listen(31731);
      } catch (error) {
        console.error('LEGWORK boot error:', error);
        return Response.json({ error: 'LEGWORK initialization failed' }, { status: 503 });
      }
    }
    // Read published metadata directly inside the DO, avoiding the Node HTTP bridge.
    // The outer Worker never forwards public /internal/ requests.
    const internalUrl=new URL(request.url);
    if(internalUrl.pathname==='/internal/public-seo'){
      if(request.method!=='GET')return new Response(null,{status:405});
      const page=internalUrl.searchParams.get('path');
      if(!page||page.length>120)return Response.json({error:'Invalid public path'},{status:400});
      try{
        const model=publicSeoModel(this.db,page);
        return model?Response.json(model):Response.json({error:'Public page not found'},{status:404});
      }catch{
        return Response.json({error:'Public metadata unavailable'},{status:503});
      }
    }
    // This server is private to the Durable Object, never reachable from the public internet.
    return handleAsNodeRequest(31731, request);
  }

  async alarm() {
    // An alarm may run after eviction, before the first external HTTP request.
    // Recreate routes and the outbox service before attempting delivery.
    if (!this.mail && this.env.SITE_ORIGIN) {
      await this.fetch(new Request(new URL('/health', this.env.SITE_ORIGIN)));
    }
    if (this.mail?.dispatch) await this.mail.dispatch();
    if (this.db?.prepare("SELECT 1 FROM mail_outbox WHERE status='pending' AND attempts<8 AND (?=1 OR event_key NOT LIKE 'newsletter:%') LIMIT 1").get(this.mail?.campaignsEnabled?.()?1:0)) {
      await this.ctx.storage.setAlarm(Date.now() + 60_000);
    }
  }
}

export default {
  async fetch(request, env) {
    const deployment = resolveSchoolEnvironment(env, request.url);
    const url = new URL(request.url);
    const path = url.pathname;
    const isDynamic = API_PATHS.some(prefix => path.startsWith(prefix)) || path === '/health';
    if (isDynamic) {
      const headers = new Headers(request.headers);
      // Never trust caller-supplied forwarding headers; Cloudflare sets CF-Connecting-IP.
      headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '127.0.0.1');
      headers.delete('X-Legwork-Internal');
      const forwarded = new Request(request, { headers });
      const object = env.SCHOOL.get(env.SCHOOL.idFromName(deployment.objectName));
      if (/^\/api\/learning\/playback\/media\/[a-f0-9]{32}\/?$/i.test(path)) {
        // Only the internal authorization response is consumed here; the browser never receives its object key.
        const grantRequest = new Request(forwarded.url, {method:'GET',headers:forwarded.headers});
        return security(await servePrivateVideo(request,env.LEGWORK_PRIVATE_VIDEOS,()=>object.fetch(grantRequest)),{'Cache-Control':'private, no-store'});
      }
      const response = await object.fetch(forwarded);
      // Only successfully assigned public images may reuse a short browser cache.
      // No shared CDN caching of DO responses; all API, health and errors remain uncached.
      const image = path.startsWith('/media/') &&
        ((response.ok && response.headers.get('Content-Type') === 'image/webp') || response.status === 304) &&
        !response.headers.has('Set-Cookie');
      return security(response, { 'Cache-Control': path.startsWith('/api/') ? 'private, no-store' : image ? 'private, max-age=300' : 'no-store' });
    }

    const origin=canonicalOrigin(env.SITE_ORIGIN)||url.origin;
    const indexAllowed=seoIndexAllowed({enabled:env.PUBLIC_INDEXING_ENABLED==='true',stage:deployment.stage,origin:env.SITE_ORIGIN,requestOrigin:url.origin});
    if (path === '/robots.txt') {
      return security(new Response(robotsText(origin,indexAllowed),{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}}));
    }
    if (path === '/sitemap.xml'&&!indexAllowed)return security(new Response('Not available before publication',{status:404,headers:{'Cache-Control':'no-store'}}));
    if (isPublicPage(path)||path==='/sitemap.xml') {
      if(!['GET','HEAD'].includes(request.method))return security(new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}}));
      const target=new URL('/internal/public-seo',url.origin);
      target.searchParams.set('path',path==='/sitemap.xml'?'sitemap':path);
      let model=null,status=503,confirmedMissing=false;
      try{
       const object=env.SCHOOL.get(env.SCHOOL.idFromName(deployment.objectName));
       const response=await object.fetch(new Request(target,{headers:{'X-Forwarded-For':request.headers.get('CF-Connecting-IP')||'127.0.0.1'}}));
       status=response.status;
       if(response.ok)model=await response.json();
       else if(status===404)confirmedMissing=(await response.json().catch(()=>null))?.error==='Public page not found';
      }catch{}
      if(confirmedMissing&&!fixedPublicPages.has(path))return security(new Response('Page not found',{status:404,headers:{'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'}}));
      if(path==='/sitemap.xml'){
       if(!model||!Array.isArray(model.paths))return security(new Response('Sitemap temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'60'}}));
       return security(new Response(request.method==='HEAD'?null:sitemapXml(origin,model.paths),{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=300'}}));
      }
      if(model&&model.path!==path)return security(new Response(null,{status:301,headers:{Location:model.path,'Cache-Control':'no-store'}}));
      if(!model&&path.startsWith('/course/'))return security(new Response('Course temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'60','X-Robots-Tag':'noindex, nofollow'}}));
      // The public shell is bundled with this Worker version; fetching /index.html
      // via the asset router may trigger canonical HTML redirects.
      const template=indexTemplate;
      // Fixed public pages must remain accessible if metadata lookup fails. Never index a fallback.
      const html=model?renderPublicSeo(template,model,origin,indexAllowed):template.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>');
      return security(new Response(request.method==='HEAD'?null:html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Legwork-Public-Shell':'route-v2','X-Robots-Tag':model&&indexAllowed?'index, follow':'noindex, nofollow'}}),{'X-Robots-Tag':model&&indexAllowed?'index, follow':'noindex, nofollow'});
    }

    if (path.startsWith('/internal/')) return new Response('Not found', { status: 404 });
    const asset = await env.ASSETS.fetch(request);
    return security(asset);
  },
};
