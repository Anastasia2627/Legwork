import crypto from 'node:crypto';

// A live account must be explicitly configured and unpaused. Test keys cannot
// operate a production Worker; the isolated Node test/sandbox is separate.
export function stripeReadiness(env=process.env){
 const localTest=env.NODE_ENV==='test'||env.NODE_ENV==='development';
 const testMode=env.STRIPE_MODE==='test'&&localTest&&env.DEPLOYMENT_STAGE!=='production';
 const liveMode=env.STRIPE_MODE==='live'&&env.NODE_ENV==='production'&&env.DEPLOYMENT_STAGE!=='staging';
 let origin;try{origin=new URL(env.SITE_ORIGIN||'')}catch{}
 const validOrigin=!!origin&&!origin.username&&!origin.password&&!origin.search&&!origin.hash&&origin.pathname==='/'&&(origin.protocol==='https:'||(testMode&&origin.protocol==='http:'&&['127.0.0.1','localhost'].includes(origin.hostname)));
 const checks={provider_selected:env.PAYMENT_PROVIDER==='stripe',secret_key:(testMode?/^(?:sk|rk)_test_[A-Za-z0-9_]{10,}$/:/^(?:sk|rk)_live_[A-Za-z0-9_]{10,}$/).test(env.STRIPE_SECRET_KEY||''),webhook_secret:/^whsec_[A-Za-z0-9_]{10,}$/.test(env.STRIPE_WEBHOOK_SECRET||''),site_origin:validOrigin,mode:testMode||liveMode};
 const configured=Object.entries(checks).every(([key,value])=>key==='provider_selected'||value),paused=env.STRIPE_CHECKOUT_PAUSED!=='false';
 return {checks,configured,checkout_paused:paused,enabled:configured&&checks.provider_selected&&!paused,callbacks_enabled:configured&&checks.provider_selected,issues:Object.keys(checks).filter(k=>!checks[k])};
}
export function stripeConfiguration(env=process.env){
 const ready=stripeReadiness(env);
 return {enabled:ready.enabled,callbacksEnabled:ready.callbacks_enabled,site:ready.configured?new URL(env.SITE_ORIGIN).origin:null,secret:env.STRIPE_SECRET_KEY,webhookSecret:env.STRIPE_WEBHOOK_SECRET,live:env.STRIPE_MODE==='live'};
}
export function stripeHostedUrl(raw){
 try{const u=new URL(raw);return u.protocol==='https:'&&u.hostname==='checkout.stripe.com'&&u.port===''&&!u.username&&!u.password&&u.pathname.startsWith('/c/pay/')?u.href:null}catch{return null}
}
async function requestStripe(cfg,path,{method='GET',params,key}={}){
 if(!cfg.callbacksEnabled)throw Error('Stripe is not configured');
 const headers={Authorization:'Bearer '+cfg.secret};
 if(params)headers['Content-Type']='application/x-www-form-urlencoded';
 if(key)headers['Idempotency-Key']=key;
 const response=await fetch('https://api.stripe.com/v1/'+path,{method,headers,body:params?.toString(),signal:AbortSignal.timeout(15000)});
 const result=await response.json().catch(()=>null);
 // Never return provider diagnostics, credentials or request IDs to clients.
 if(!response.ok||!result||typeof result!=='object')throw Error('Stripe request failed');
 return result;
}
export function verifyStripeEvent(raw,header,secret,now=Math.floor(Date.now()/1000)){
 if(!Buffer.isBuffer(raw)||typeof header!=='string'||header.length>4096||!secret)throw Error('Invalid Stripe signature');
 const parts=header.split(',').map(s=>s.trim().split('='));
 const times=parts.filter(([k])=>k==='t').map(([,v])=>v);
 if(times.length!==1||!/^\d{1,12}$/.test(times[0])||Math.abs(now-Number(times[0]))>300)throw Error('Invalid Stripe timestamp');
 const expected=crypto.createHmac('sha256',secret).update(times[0]+'.').update(raw).digest();
 const valid=parts.some(([k,v])=>k==='v1'&&/^[a-f0-9]{64}$/i.test(v||'')&&crypto.timingSafeEqual(expected,Buffer.from(v,'hex')));
 if(!valid)throw Error('Invalid Stripe signature');
 const e=JSON.parse(raw.toString('utf8'));
 if(!e||typeof e!=='object'||!/^evt_[A-Za-z0-9_]+$/.test(e.id||'')||typeof e.type!=='string'||!e.data?.object)throw Error('Invalid Stripe event');
 return e;
}
export async function createStripeSession(cfg,attempt,email){
 if(!cfg.enabled||!Number.isSafeInteger(attempt.usd_cents)||attempt.usd_cents<50||attempt.usd_cents>99999999)throw Error('Stripe amount is invalid');
 // Stable across retries; provider idempotency and the DB attempt both lock the invoice.
 const p=new URLSearchParams({mode:'payment','payment_method_types[0]':'card',client_reference_id:attempt.reference,'metadata[legwork_reference]':attempt.reference,'payment_intent_data[metadata][legwork_reference]':attempt.reference,'line_items[0][price_data][currency]':'usd','line_items[0][price_data][product_data][name]':'LEGWORK course and class purchase','line_items[0][price_data][unit_amount]':String(attempt.usd_cents),'line_items[0][quantity]':'1',success_url:cfg.site+'/#/payment/'+attempt.id,cancel_url:cfg.site+'/#/payment/'+attempt.id,expires_at:String(attempt.order_epoch+23*3600),customer_email:email});
 return requestStripe(cfg,'checkout/sessions',{method:'POST',params:p,key:attempt.reference});
}
export async function fetchStripeSession(cfg,id){
 if(!/^cs_(?:test|live)_[A-Za-z0-9_]+$/.test(id||''))throw Error('Invalid Stripe session id');
 return requestStripe(cfg,'checkout/sessions/'+encodeURIComponent(id)+'?expand%5B%5D=payment_intent.latest_charge');
}
export function stripeSessionMatches(session,attempt,cfg){
 return !!session&&/^cs_(?:test|live)_[A-Za-z0-9_]+$/.test(session.id||'')&&session.livemode===cfg.live&&session.mode==='payment'&&session.currency==='usd'&&session.amount_total===attempt.usd_cents&&session.client_reference_id===attempt.reference&&session.metadata?.legwork_reference===attempt.reference&&(!attempt.stripe_session_id||attempt.stripe_session_id===session.id);
}
export function stripePurchaseVerified(session,attempt,cfg){
 const intent=session?.payment_intent,charge=intent?.latest_charge;
 return stripeSessionMatches(session,attempt,cfg)&&session.status==='complete'&&session.payment_status==='paid'&&!!intent&&typeof intent==='object'&&/^pi_[A-Za-z0-9_]+$/.test(intent.id||'')&&intent.status==='succeeded'&&intent.amount_received===attempt.usd_cents&&intent.currency==='usd'&&intent.metadata?.legwork_reference===attempt.reference&&!!charge&&typeof charge==='object'&&charge.paid===true&&charge.amount_refunded===0&&charge.disputed===false;
}
export function stripePaymentResult(session,attempt){
 const url=stripeHostedUrl(session.url);if(!url||session.status!=='open'||session.payment_status!=='unpaid')throw Error('Stripe checkout is unavailable');
 return {attempt_id:attempt.id,provider:'Stripe',url,price:{usd_cents:attempt.usd_cents,currency:'USD'},message:'Payment is pending. Access is granted only after verified Stripe confirmation.'};
}
