/**
 * Production-only Pages gateway. The existing Worker remains the sole owner
 * of the application and Durable Object. No database or secrets in Pages.
 */
const canonical='https://legwork.pages.dev';
const backend='https://legwork-school.vlasiuk-anastasiia15.workers.dev';
const safeMethods=new Set(['GET','HEAD','OPTIONS']);
const callbacks=new Set(['/api/payments/wayforpay/webhook','/api/email/resend/webhook']);
const reject=(status,message)=>new Response(message,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.origin!==canonical)return reject(404,'Not found');
  if(!env.SCHOOL||typeof env.SCHOOL.fetch!=='function')return reject(503,'School temporarily unavailable');
  if(url.pathname.startsWith('/internal/'))return reject(404,'Not found');
  const headers=new Headers(request.headers);
  // Do not accept forwarding or internal authorization hints from clients.
  for(const name of ['X-Forwarded-For','X-Forwarded-Host','X-Forwarded-Proto','Forwarded','X-Legwork-Internal','Host'])headers.delete(name);
  const origin=headers.get('Origin'),referer=headers.get('Referer');
  const webhook=request.method==='POST'&&callbacks.has(url.pathname);
  // The Worker validates writes against its current SITE_ORIGIN. Translate
  // only requests that first passed the same-origin check on this exact host.
  if(!safeMethods.has(request.method)&&!webhook){
   let source;
   try{source=origin!==null?new URL(origin).origin:referer?new URL(referer).origin:null}catch{return reject(403,'Invalid origin')}
   if(source!==canonical||headers.get('Sec-Fetch-Site')==='cross-site')return reject(403,'Invalid origin');
  }
  if(origin===canonical)headers.set('Origin',backend);
  if(referer){try{const ref=new URL(referer);if(ref.origin===canonical){const dest=new URL(backend);ref.protocol=dest.protocol;ref.host=dest.host;headers.set('Referer',ref.toString())}}catch{}}
  const target=new URL(backend);target.pathname=url.pathname;target.search=url.search;
  // Never follow redirects with credentials or signed webhook payloads.
  const upstream=new Request(new Request(target,request),{headers,redirect:'manual'});
  const response=await env.SCHOOL.fetch(upstream);
  const out=new Headers(response.headers);
  const location=out.get('Location');
  if(location){try{const dest=new URL(location,backend);if(dest.origin===backend){const publicUrl=new URL(canonical);publicUrl.pathname=dest.pathname;publicUrl.search=dest.search;publicUrl.hash=dest.hash;out.set('Location',publicUrl.toString())}}catch{}}
  // Keep all original cookie flags and response security headers. Do not cache
  // personalized content or allow a second indexable copy during transition.
  if(url.pathname.startsWith('/api/')||out.has('Set-Cookie'))out.set('Cache-Control','private, no-store');
  out.set('X-Robots-Tag','noindex, nofollow');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers:out});
 }
};
