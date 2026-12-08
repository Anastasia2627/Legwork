// Optional Turnstile; no secret is returned to the browser.
export function turnstileConfiguration(env=process.env){
 const sitekey=String(env.TURNSTILE_SITE_KEY||'').trim(),secret=String(env.TURNSTILE_SECRET_KEY||'').trim();
 return {enabled:!!(sitekey||secret),configured:!!(sitekey&&secret),sitekey:sitekey&&secret?sitekey:'',secret};
}
export async function verifyTurnstile({token,secret,hostname,action,fetcher=fetch}){
 if(typeof token!=='string'||!token||token.length>2048||!secret||!hostname)return false;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{
  const response=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({secret,response:token}),signal:controller.signal});
  if(!response.ok)return false;
  const value=await response.json();return value.success===true&&value.hostname===hostname&&value.action===action;
 }catch{return false}finally{clearTimeout(timer)}
}
export function registerTurnstile(app,{siteOrigin,env=process.env,fetcher=fetch}){
 const config=turnstileConfiguration(env);
 const hostname=siteOrigin?new URL(siteOrigin).hostname:'';
 app.get('/api/auth/challenge',(req,res)=>res.set('Cache-Control','private, no-store').json({enabled:config.enabled,configured:config.configured,sitekey:config.sitekey}));
 return action=>async(req,res,next)=>{
  if(!config.enabled)return next();
  if(!config.configured)return res.status(503).json({error:'Account verification is temporarily unavailable',code:'TURNSTILE_UNAVAILABLE'});
  const valid=await verifyTurnstile({token:req.body?.['cf-turnstile-response'],secret:config.secret,hostname,action,fetcher});
  if(!valid)return res.status(403).json({error:'Complete the security verification and try again',code:'TURNSTILE_REQUIRED'});
  next();
 };
}
