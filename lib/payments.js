import {lessonVideoReadiness} from './learning.js';
import {publicSiteDocuments} from './site-documents.js';
import {canResumePayment,resumeDeadline} from '../public/commerce.js';
import crypto from 'node:crypto';
import {grantMentorshipPayment,mentorshipOrderUnavailable} from './mentorship-commerce.js';
import {grantGuruTerms} from './guru-terms.js';
import {stripeReadiness,stripeConfiguration,verifyStripeEvent,createStripeSession,fetchStripeSession,stripeSessionMatches,stripePurchaseVerified,stripePaymentResult} from './stripe-checkout.js';

const PAY_URL='https://secure.wayforpay.com/pay';
const callbackFields=['merchantAccount','orderReference','amount','currency','authCode','cardPan','transactionStatus','reasonCode'];
const sign=(parts,secret)=>crypto.createHmac('md5',secret).update(parts.map(value=>String(value??'')).join(';'),'utf8').digest('hex');
const equalHex=(left,right)=>{if(!/^[a-f0-9]{32}$/i.test(String(right||'')))return false;const a=Buffer.from(left,'hex'),b=Buffer.from(right,'hex');return a.length===b.length&&crypto.timingSafeEqual(a,b)};
const moneyFromMinor=n=>(n/100).toFixed(2);
const positiveId=n=>Number.isSafeInteger(n)&&n>0;
const readRate=text=>{if(!/^(?:[1-9]\d{0,3})(?:\.\d{1,2})?$/.test(String(text||'')))return null;const [whole,part='']=String(text).split('.');return Number(whole)*100+Number(part.padEnd(2,'0'))};
const roundKop=(usdCents,rate)=>Number((BigInt(usdCents)*BigInt(rate)+50n)/100n);
const parseMinor=value=>{const s=String(value??'');if(!/^\d{1,12}(?:\.\d{1,2})?$/.test(s))return null;const [a,b='']=s.split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));return Number.isSafeInteger(n)?n:null};
// Report only booleans and fixed issue codes; never expose credentials.
export function paymentReadiness(env=process.env){
 if(env.PAYMENT_PROVIDER==='stripe')return stripeReadiness(env);
 const checks={provider_selected:env.PAYMENT_PROVIDER==='wayforpay',merchant_account:typeof env.WAYFORPAY_MERCHANT_ACCOUNT==='string'&&!!env.WAYFORPAY_MERCHANT_ACCOUNT.trim()&&env.WAYFORPAY_MERCHANT_ACCOUNT===env.WAYFORPAY_MERCHANT_ACCOUNT.trim(),secret_key:typeof env.WAYFORPAY_SECRET_KEY==='string'&&env.WAYFORPAY_SECRET_KEY.length>=12,conversion_rate:!!readRate(env.WAYFORPAY_UAH_PER_USD),site_origin:false,merchant_domain:false};
 // WayForPay publishes test merchant credentials; possession of them does not establish merchant identity.
 const publicTestKeyDigest='cc102385b1b32c8d50968d4f7409a00f7ec260782477d1771a41e72cf05dbdfe';
 const keyDigest=crypto.createHash('sha256').update(String(env.WAYFORPAY_SECRET_KEY||'')).digest('hex');
 checks.production_merchant=env.NODE_ENV==='test'||(!/^(?:test_merch|p2p_credit$)/i.test(String(env.WAYFORPAY_MERCHANT_ACCOUNT||''))&&keyDigest!==publicTestKeyDigest);
 let origin;
 try{
  origin=new URL(env.SITE_ORIGIN||'');
  checks.site_origin=(origin.protocol==='https:'||(env.NODE_ENV==='test'&&origin.protocol==='http:'))&&!origin.username&&!origin.password&&!origin.search&&!origin.hash&&origin.pathname==='/';
 }catch{}
 const domain=env.WAYFORPAY_DOMAIN||origin?.hostname||'';
 checks.merchant_domain=/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(domain)||(env.NODE_ENV==='test'&&domain==='localhost');
 const configured=Object.entries(checks).every(([name,value])=>name==='provider_selected'||value);
 // A missing pause setting cannot open customer checkout. Test fixtures retain their explicit isolated mode.
 const pauseValue=env.WAYFORPAY_CHECKOUT_PAUSED||(env.NODE_ENV==='test'?'false':'true');
 const paused=pauseValue!=='false';
 return {checks,configured,checkout_paused:paused,enabled:configured&&checks.provider_selected&&!paused,callbacks_enabled:configured&&checks.provider_selected,issues:Object.keys(checks).filter(name=>!checks[name])};
}
function configuration(){
 const readiness=paymentReadiness({...process.env,PAYMENT_PROVIDER:process.env.PAYMENT_PROVIDER==='wayforpay'?'wayforpay':'disabled'});
 if(!readiness.callbacks_enabled)return {enabled:false,callbacksEnabled:false,reason:'WayForPay requires valid non-test merchant credentials, public HTTPS origin, approved domain and explicit UAH conversion rate'};
 const origin=new URL(process.env.SITE_ORIGIN);
 return {enabled:readiness.enabled,callbacksEnabled:true,site:origin.origin,domain:process.env.WAYFORPAY_DOMAIN||origin.hostname,merchant:process.env.WAYFORPAY_MERCHANT_ACCOUNT,secret:process.env.WAYFORPAY_SECRET_KEY,rate:readRate(process.env.WAYFORPAY_UAH_PER_USD)};
}
export function initPayments(db){
 if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='enrollments'").get())for(const [column,definition] of [['granted_at','INTEGER'],['manual_grant','INTEGER NOT NULL DEFAULT 0']])if(!db.pragma('table_info(enrollments)').some(c=>c.name===column))db.exec('ALTER TABLE enrollments ADD COLUMN '+column+' '+definition);
 db.exec([
  "CREATE TABLE IF NOT EXISTS payment_attempts(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),provider TEXT NOT NULL,reference TEXT NOT NULL UNIQUE,usd_cents INTEGER NOT NULL,uah_kopecks INTEGER NOT NULL,rate_x100 INTEGER NOT NULL,currency TEXT NOT NULL DEFAULT 'UAH',status TEXT NOT NULL DEFAULT 'pending',order_epoch INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  'CREATE TABLE IF NOT EXISTS payment_attempt_orders(attempt_id INTEGER NOT NULL REFERENCES payment_attempts(id),order_id INTEGER NOT NULL REFERENCES orders(id),amount_usd_cents INTEGER NOT NULL,PRIMARY KEY(attempt_id,order_id))',
  'CREATE TABLE IF NOT EXISTS payment_events(id INTEGER PRIMARY KEY,attempt_id INTEGER NOT NULL REFERENCES payment_attempts(id),event_hash TEXT NOT NULL UNIQUE,status TEXT NOT NULL,received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)'
 ].join(';')+';');
 if(!db.pragma('table_info(payment_attempts)').some(column=>column.name==='order_epoch'))db.exec('ALTER TABLE payment_attempts ADD COLUMN order_epoch INTEGER NOT NULL DEFAULT 0');
 for(const name of ['stripe_session_id','stripe_intent_id'])if(!db.pragma('table_info(payment_attempts)').some(column=>column.name===name))db.exec('ALTER TABLE payment_attempts ADD COLUMN '+name+' TEXT');
 db.exec('CREATE UNIQUE INDEX IF NOT EXISTS payment_stripe_session_idx ON payment_attempts(stripe_session_id); CREATE UNIQUE INDEX IF NOT EXISTS payment_stripe_intent_idx ON payment_attempts(stripe_intent_id);');
}
// Compare what invoices actually unlock, not just their order IDs.
function orderScope(db,order){
 if(order.kind==='course')return {course:order.item_id,lessons:[]};
 if(order.kind==='lesson')return {course:null,lessons:db.prepare('SELECT id,course_id FROM lessons WHERE id=?').all(order.item_id)};
 if(order.kind==='bundle')return {course:null,lessons:db.prepare('SELECT l.id,l.course_id FROM bundle_lessons bl JOIN lessons l ON l.id=bl.lesson_id WHERE bl.bundle_id=?').all(order.item_id)};
 return {course:null,lessons:[],mentorship:order.kind==='mentorship'?order.item_id:null};
}
function scopesOverlap(a,b){
 return !!((a.course&&b.course&&a.course===b.course)||(a.course&&b.lessons.some(l=>l.course_id===a.course))||(b.course&&a.lessons.some(l=>l.course_id===b.course))||a.lessons.some(l=>b.lessons.some(other=>other.id===l.id))||(a.mentorship&&a.mentorship===b.mentorship));
}
function overlappingOrders(db,orders){
 const scopes=orders.map(o=>orderScope(db,o));
 return scopes.some((a,i)=>scopes.slice(i+1).some(b=>scopesOverlap(a,b)));
}
export function conflictingPaymentAttempts(db,orders,excludeAttempt=null){
 if(!orders.length)return [];
 const active=db.prepare("SELECT DISTINCT pa.id AS attempt_id,o.* FROM payment_attempts pa JOIN payment_attempt_orders po ON po.attempt_id=pa.id JOIN orders o ON o.id=po.order_id WHERE pa.user_id=? AND pa.status IN ('pending','review_required')").all(orders[0].user_id);
 const scopes=orders.map(o=>orderScope(db,o));
 return [...new Set(active.filter(o=>o.attempt_id!==excludeAttempt&&scopes.some(scope=>scopesOverlap(scope,orderScope(db,o)))).map(o=>o.attempt_id))];
}
function grant(db,order){
 if(order.kind==='course'){
  grantGuruTerms(db,order.user_id,order.item_id,order.plan,order.id);
  db.prepare("INSERT INTO enrollments(user_id,course_id,tier,granted_at,manual_grant) VALUES(?,?,?,?,0) ON CONFLICT(user_id,course_id) DO UPDATE SET tier=CASE WHEN excluded.tier='guru' THEN 'guru' ELSE enrollments.tier END,manual_grant=0").run(order.user_id,order.item_id,order.plan==='guru'?'guru':'self',Date.now());
 }else if(order.kind==='lesson'){
  db.prepare('INSERT OR IGNORE INTO lesson_access(user_id,lesson_id) VALUES(?,?)').run(order.user_id,order.item_id);
 }else if(order.kind==='mentorship'){
  grantMentorshipPayment(db,order);
 }else if(order.kind==='bundle'){
  const contents=db.prepare('SELECT lesson_id FROM bundle_lessons WHERE bundle_id=?').all(order.item_id);
  if(contents.length<2)throw Error('Bundle contents missing');
  const add=db.prepare('INSERT OR IGNORE INTO lesson_access(user_id,lesson_id) VALUES(?,?)');
  for(const item of contents)add.run(order.user_id,item.lesson_id);
 }else throw Error('Unknown order type');
}
export function registerPaymentWebhook(app,db,getMail=()=>null){
 app.post('/api/payments/wayforpay/webhook',(req,res)=>{
  const cfg=configuration();
  if(!cfg.callbacksEnabled)return res.status(503).json({error:'Payment provider disabled'});
  const payload=req.body;
  if(!payload||typeof payload!=='object'||Array.isArray(payload))return res.status(400).json({error:'Invalid callback'});
  if(payload.merchantAccount!==cfg.merchant||typeof payload.orderReference!=='string'||!/^LGW-[a-f0-9-]{16,60}$/.test(payload.orderReference))return res.status(403).json({error:'Unknown merchant or reference'});
  // Signed fields are scalar provider values; reject ambiguous delimiters and coercions.
  if(callbackFields.some(key=>{
   const value=payload[key];
   return value!=null&&((typeof value!=='string'&&typeof value!=='number')||String(value).length>256||String(value).includes(';'));
  }))return res.status(400).json({error:'Invalid callback fields'});
  if(typeof payload.merchantSignature!=='string')return res.status(403).json({error:'Invalid callback signature'});
  const actualSignature=sign(callbackFields.map(key=>payload[key]),cfg.secret);
  if(!equalHex(actualSignature,payload.merchantSignature))return res.status(403).json({error:'Invalid callback signature'});
  const attempt=db.prepare('SELECT * FROM payment_attempts WHERE reference=? AND provider=?').get(payload.orderReference,'wayforpay');
  if(!attempt)return res.status(404).json({error:'Payment attempt not found'});
  const amount=parseMinor(payload.amount);
  if(amount!==attempt.uah_kopecks||payload.currency!=='UAH')return res.status(409).json({error:'Payment amount or currency mismatch'});
  const status=String(payload.transactionStatus||'');
  if(!['Approved','Declined','Expired','Refunded','Voided','RefundInProcessing','Pending'].includes(status))return res.status(400).json({error:'Unexpected payment status'});
  const eventHash=crypto.createHash('sha256').update(attempt.reference+';'+status+';'+actualSignature).digest('hex');
  try{
   db.transaction(()=>{
    db.prepare('INSERT OR IGNORE INTO payment_events(attempt_id,event_hash,status) VALUES(?,?,?)').run(attempt.id,eventHash,status);
    const now=db.prepare('SELECT status FROM payment_attempts WHERE id=?').get(attempt.id).status;
    if(now==='approved'){
     if(['Refunded','Voided','RefundInProcessing'].includes(status))db.prepare("UPDATE payment_attempts SET status='review_required',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(attempt.id);
     return;
    }
    if(now==='review_required')return;
    if(status==='Approved'){
     const orderRows=db.prepare('SELECT o.*,po.amount_usd_cents AS snapshot_amount FROM payment_attempt_orders po JOIN orders o ON o.id=po.order_id WHERE po.attempt_id=?').all(attempt.id);
     // A verified charge may arrive after local cancellation, manual approval,
     // or an inconsistent order snapshot. Retain the signed event and hold the
     // payment for review instead of losing evidence in a rolled-back transaction.
     const inconsistent=!orderRows.length||orderRows.reduce((sum,o)=>sum+o.snapshot_amount,0)!==attempt.usd_cents||
      orderRows.some(o=>o.user_id!==attempt.user_id||o.amount!==o.snapshot_amount||o.status!=='pending');
     const ownedRows=orderRows.filter(o=>o.user_id===attempt.user_id);
     const conflicts=conflictingPaymentAttempts(db,ownedRows,attempt.id);
     if(inconsistent){
      db.prepare("UPDATE payment_attempts SET status='review_required',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(attempt.id);
      for(const id of conflicts)db.prepare("UPDATE payment_attempts SET status='review_required',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").run(id);
      return;
     }
     // A verified late approval may race a newer invoice. Hold the newer invoice
     // for reconciliation rather than allowing the buyer to submit it again.
     for(const order of orderRows){
      grant(db,order);
      db.prepare("UPDATE orders SET status='approved' WHERE id=? AND status='pending'").run(order.id);
     }
     db.prepare("UPDATE payment_attempts SET status='approved',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(attempt.id);
     for(const id of conflicts)db.prepare("UPDATE payment_attempts SET status='review_required',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").run(id);
    }else if(['Declined','Expired'].includes(status)){
     db.prepare("UPDATE payment_attempts SET status='declined',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").run(attempt.id);
    }else if(['Refunded','Voided','RefundInProcessing'].includes(status)){
     db.prepare("UPDATE payment_attempts SET status='review_required',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(attempt.id);
    }
   })();
  }catch(error){console.error('Payment callback failed:',error.message);return res.status(409).json({error:'Payment reconciliation required'})}
  if(status==='Approved'&&db.prepare('SELECT status FROM payment_attempts WHERE id=?').get(attempt.id)?.status==='approved'){
   const mail=getMail();
   const buyer=db.prepare('SELECT email FROM users WHERE id=?').get(attempt.user_id);
   if(mail&&buyer){
    const orders=db.prepare('SELECT order_id FROM payment_attempt_orders WHERE attempt_id=?').all(attempt.id);
    for(const entry of orders){
     const order=db.prepare('SELECT kind,item_id FROM orders WHERE id=?').get(entry.order_id);
     if(order?.kind==='mentorship'){
      mail.notify(buyer.email,'order:approved:'+entry.order_id,
       'Legwork · Mentorship payment confirmed',
       'Your mentorship payment for request #'+order.item_id+' was verified by WayForPay. Your request is now awaiting the teacher. You can follow progress in your account.');
     }else{
      mail.notify(buyer.email,'order:approved:'+entry.order_id,
       'Legwork · Your course access is ready',
       'Payment confirmed for order #'+entry.order_id+'. Your courses and classes are available in your Legwork account.');
     }
    }
   }
  }
  const time=Math.floor(Date.now()/1000);
  res.json({orderReference:attempt.reference,status:'accept',time,signature:sign([attempt.reference,'accept',time],cfg.secret)});
 });
}

/** Called only after authenticated Stripe event and verification of the current
 * provider object. All local entitlement changes stay in one transaction. */
function applyStripeState(db,attempt,event,status,session){
 return db.transaction(()=>{
  const row=db.prepare('SELECT * FROM payment_attempts WHERE id=? AND provider=?').get(attempt.id,'stripe');
  if(!row||row.reference!==attempt.reference)throw Error('Payment attempt missing');
  if(session&&!stripeSessionMatches(session,row,stripeConfiguration()))throw Error('Stripe session mismatch');
  if(db.prepare('SELECT 1 FROM payment_events WHERE event_hash=?').get(event.id))return false;
  db.prepare('INSERT INTO payment_events(attempt_id,event_hash,status) VALUES(?,?,?)').run(row.id,event.id,status);
  if(session){
   const intent=typeof session.payment_intent==='object'?session.payment_intent?.id:session.payment_intent;
   db.prepare('UPDATE payment_attempts SET stripe_session_id=?,stripe_intent_id=COALESCE(?,stripe_intent_id) WHERE id=?').run(session.id,intent||null,row.id);
  }
  if(row.status==='review_required')return false;
  if(status==='review_required'){db.prepare("UPDATE payment_attempts SET status='review_required',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(row.id);return false}
  if(row.status==='approved')return false;
  if(status==='declined'){db.prepare("UPDATE payment_attempts SET status='declined',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").run(row.id);return false}
  if(status!=='approved')return false;
  const orders=db.prepare('SELECT o.*,po.amount_usd_cents AS snapshot_amount FROM payment_attempt_orders po JOIN orders o ON o.id=po.order_id WHERE po.attempt_id=?').all(row.id);
  const conflicts=conflictingPaymentAttempts(db,orders.filter(o=>o.user_id===row.user_id),row.id);
  const inconsistent=row.status!=='pending'||!orders.length||orders.reduce((sum,o)=>sum+o.snapshot_amount,0)!==row.usd_cents||orders.some(o=>o.user_id!==row.user_id||o.amount!==o.snapshot_amount||o.status!=='pending');
  if(inconsistent){db.prepare("UPDATE payment_attempts SET status='review_required',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(row.id)}else{
   for(const order of orders){grant(db,order);db.prepare("UPDATE orders SET status='approved' WHERE id=? AND status='pending'").run(order.id)}
   db.prepare("UPDATE payment_attempts SET status='approved',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(row.id);
  }
  for(const id of conflicts)db.prepare("UPDATE payment_attempts SET status='review_required',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").run(id);
  return !inconsistent;
 })();
}
function notifyStripePayment(db,attempt,mail){
 const buyer=db.prepare('SELECT email FROM users WHERE id=?').get(attempt.user_id);
 if(!mail||!buyer)return;
 const orders=db.prepare('SELECT o.* FROM payment_attempt_orders po JOIN orders o ON po.order_id=o.id WHERE po.attempt_id=?').all(attempt.id);
 for(const order of orders){
  const mentoring=order.kind==='mentorship';
  mail.notify(buyer.email,'order:approved:'+order.id,mentoring?'Legwork · Mentorship payment confirmed':'Legwork · Your course access is ready',mentoring?'Your mentorship payment was verified by Stripe. Your request is now awaiting the teacher.':'Payment confirmed. Your purchased classes are available in your Legwork account.');
 }
}
export function registerStripeWebhook(app,db,getMail=()=>null){
 app.post('/api/payments/stripe/webhook',async(req,res)=>{
  const cfg=stripeConfiguration();if(!cfg.callbacksEnabled)return res.status(503).json({error:'Payment provider disabled'});
  let event;try{event=verifyStripeEvent(req.body,req.get('stripe-signature'),cfg.webhookSecret)}catch{return res.status(400).json({error:'Invalid Stripe event'})}
  if(event.livemode!==cfg.live)return res.status(400).json({error:'Invalid Stripe environment'});
  const object=event.data.object;
  try{
   if(['checkout.session.completed','checkout.session.expired'].includes(event.type)){
    const ref=object.metadata?.legwork_reference;if(typeof ref!=='string'||!/^LGW-[a-f0-9-]{16,60}$/.test(ref))return res.json({received:true});
    const attempt=db.prepare('SELECT * FROM payment_attempts WHERE reference=? AND provider=?').get(ref,'stripe');
    if(!attempt)return res.json({received:true});
    const session=await fetchStripeSession(cfg,object.id);
    if(!stripeSessionMatches(session,attempt,cfg))return res.status(409).json({error:'Payment amount or reference mismatch'});
    const verified=stripePurchaseVerified(session,attempt,cfg);
    // A completed/expired event should refer to a terminal provider state.
    // Retry rather than recording a non-terminal event as consumed.
    if(!['complete','expired'].includes(session.status))return res.status(503).json({error:'Stripe state not yet reconciled'});
    const status=verified?'approved':session.status==='expired'&&session.payment_status==='unpaid'?'declined':'review_required';
    const granted=applyStripeState(db,attempt,event,status,session);
    if(granted||db.prepare('SELECT status FROM payment_attempts WHERE id=?').get(attempt.id)?.status==='approved')notifyStripePayment(db,attempt,getMail());
   }else if(['charge.refunded','charge.dispute.created'].includes(event.type)){
    const intent=object.payment_intent;
    if(typeof intent!=='string'||!/^pi_[A-Za-z0-9_]+$/.test(intent))return res.json({received:true});
    let attempt=db.prepare('SELECT * FROM payment_attempts WHERE stripe_intent_id=? AND provider=?').get(intent,'stripe');
    // Stripe copies PaymentIntent metadata to its Charge. Refunds can arrive
    // before completion; the fulfillment lookup separately checks charge state.
    if(!attempt&&event.type==='charge.refunded'&&/^LGW-[a-f0-9-]{16,60}$/.test(object.metadata?.legwork_reference||''))attempt=db.prepare('SELECT * FROM payment_attempts WHERE reference=? AND provider=?').get(object.metadata.legwork_reference,'stripe');
    if(attempt)applyStripeState(db,attempt,event,'review_required',null);
   }
   return res.json({received:true});
  }catch{return res.status(503).json({error:'Payment reconciliation required'})}
 });
}
async function stripeSessionForAttempt(db,cfg,attempt,email){
 const session=attempt.stripe_session_id?await fetchStripeSession(cfg,attempt.stripe_session_id):await createStripeSession(cfg,attempt,email);
 if(!stripeSessionMatches(session,attempt,cfg))throw Error('Stripe session mismatch');
 const current=db.prepare('SELECT * FROM payment_attempts WHERE id=?').get(attempt.id);
 if(!current||current.status!=='pending'||!stripeSessionMatches(session,current,cfg))throw Error('Stripe invoice is no longer pending');
 db.prepare('UPDATE payment_attempts SET stripe_session_id=? WHERE id=?').run(session.id,attempt.id);
 return stripePaymentResult(session,attempt);
}

function paymentForm(db,attempt,cfg,email,lang){
 const orderDate=attempt.order_epoch||Math.floor(Date.parse(attempt.created_at.replace(' ','T')+'Z')/1000);
 const amount=moneyFromMinor(attempt.uah_kopecks);
 const mentorOrder=db.prepare("SELECT 1 FROM payment_attempt_orders po JOIN orders o ON o.id=po.order_id WHERE po.attempt_id=? AND o.kind='mentorship' LIMIT 1").get(attempt.id);
 const productName=[(mentorOrder?'Legwork mentorship and classes':'Legwork courses and classes')+' — '+attempt.reference],productCount=['1'],productPrice=[amount];
 const signature=sign([cfg.merchant,cfg.domain,attempt.reference,orderDate,amount,'UAH',...productName,...productCount,...productPrice],cfg.secret);
 return {
  attempt_id:attempt.id,provider:'WayForPay',url:PAY_URL,
  fields:{
   merchantAccount:cfg.merchant,merchantDomainName:cfg.domain,merchantSignature:signature,merchantAuthType:'SimpleSignature',
   orderReference:attempt.reference,orderDate:String(orderDate),amount,currency:'UAH',apiVersion:'1',orderTimeout:'86400',
   merchantTransactionType:'SALE',merchantTransactionSecureType:'AUTO',language:lang==='es'?'ES':'EN',
   returnUrl:cfg.site+'/api/payments/wayforpay/return/'+attempt.id,serviceUrl:cfg.site+'/api/payments/wayforpay/webhook',
   'productName[]':productName,'productCount[]':productCount,'productPrice[]':productPrice,clientEmail:email
  },
  price:{usd_cents:attempt.usd_cents,uah_kopecks:attempt.uah_kopecks,currency:'UAH',rate_uah_per_usd:(attempt.rate_x100/100).toFixed(2)},
  message:'Payment is pending. Access is granted only after a signed provider callback.'
 };
}
/**
 * Before creating a NEW provider invoice, recheck whether the order still
 * represents content the buyer does not already own. Paid callbacks must be
 * reconciled separately; never reject a legitimate charged callback here.
 */
export function unavailablePendingOrder(db,order){
 if(order.kind==='course'){
  const course=db.prepare('SELECT id,active FROM courses WHERE id=?').get(order.item_id);
  if(!course||course.active!==1)return true;
  const enrollment=db.prepare('SELECT tier FROM enrollments WHERE user_id=? AND course_id=?').get(order.user_id,order.item_id);
  return !!enrollment&&(order.plan!=='guru'||enrollment.tier==='guru');
 }
 if(order.kind==='lesson'){
  const lesson=db.prepare('SELECT l.id,l.course_id,l.free,l.published,l.sale_paused,c.active FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=?').get(order.item_id);
  if(!lesson||lesson.free===1||lesson.active!==1||lesson.published!==1||lesson.sale_paused===1)return true;
  return !!(db.prepare('SELECT 1 FROM lesson_access WHERE user_id=? AND lesson_id=?').get(order.user_id,lesson.id)
   ||db.prepare('SELECT 1 FROM enrollments WHERE user_id=? AND course_id=?').get(order.user_id,lesson.course_id));
 }
 if(order.kind==='mentorship')return mentorshipOrderUnavailable(db,order);
 if(order.kind==='bundle'){
  const bundle=db.prepare('SELECT active FROM bundles WHERE id=?').get(order.item_id);
  if(!bundle||bundle.active!==1)return true;
  const lessons=db.prepare('SELECT l.id,l.course_id,l.published,c.active FROM bundle_lessons bl JOIN lessons l ON l.id=bl.lesson_id JOIN courses c ON c.id=l.course_id WHERE bl.bundle_id=?').all(order.item_id);
  if(lessons.length<2||lessons.some(l=>l.published!==1||l.active!==1))return true;
  return lessons.every(l=>!!(db.prepare('SELECT 1 FROM lesson_access WHERE user_id=? AND lesson_id=?').get(order.user_id,l.id)
   ||db.prepare('SELECT 1 FROM enrollments WHERE user_id=? AND course_id=?').get(order.user_id,l.course_id)||db.prepare('SELECT 1 FROM lessons WHERE id=? AND free=1').get(l.id)));
 }
 return true;
}
// Validate what a new Stripe session would unlock, even when the browser
// still has an older catalog. A bundle can include a lesson paused for solo sale.
export function checkoutContentReady(db,orders){
 const sources={
  course:'l.course_id=? AND l.published=1',
  lesson:'l.id=? AND l.published=1',
  bundle:'l.id IN (SELECT lesson_id FROM bundle_lessons WHERE bundle_id=?)'
 };
 return orders.every(order=>{
  if(order.kind==='mentorship')return true;
  if(!Object.hasOwn(sources,order.kind))return false;
  const rows=db.prepare('SELECT l.video_url,l.free,lc.content_json FROM lessons l LEFT JOIN lesson_content lc ON lc.lesson_id=l.id WHERE '+sources[order.kind]).all(order.item_id);
  if(!rows.length||order.kind==='course'&&!rows.some(row=>!row.free))return false;
  // Free previews are optional for a course. Every paid lesson and every
  // explicitly listed bundle member must still have working media.
  const required=order.kind==='course'?rows.filter(row=>!row.free):rows;
  return required.every(row=>lessonVideoReadiness(row.video_url,row.content_json).ready);
 });
}

// Check the published snapshot on each request, including direct course
// purchases and resumed payments. Draft edits must not invalidate a sale.
// Webhook reconciliation of already charged orders stays independent.
export function stripeStorefront(db,env=process.env){
 const cfg=stripeConfiguration(env);
 if(env.NODE_ENV!=='production'||env.PAYMENT_PROVIDER!=='stripe')return cfg;
 const terms=publicSiteDocuments(db).terms;
 return {...cfg,termsPublished:!!terms?.en,enabled:cfg.enabled&&!!terms?.en};
}

export function registerPaymentRoutes(app,db,{auth,admin,mail}){
 app.get('/api/payments/config',(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  const stripe=stripeStorefront(db);
  if(process.env.PAYMENT_PROVIDER==='stripe')return res.json({enabled:stripe.enabled,provider:stripe.enabled?'Stripe':null,currency:'USD',rate_uah_per_usd:null,note:stripe.enabled?'Secure checkout in USD.':'Online payments are not configured; pending requests require manual verification.'});
  const cfg=configuration();
  res.json({enabled:cfg.enabled,provider:cfg.enabled?'WayForPay':null,currency:'UAH',rate_uah_per_usd:cfg.enabled?(cfg.rate/100).toFixed(2):null,note:cfg.enabled?'Prices are shown in USD; checkout uses the fixed store conversion rate shown here.':'Online payments are not configured; pending requests require manual verification.'});
 });
 app.post('/api/payments/checkout',auth,mail.requireVerified,async(req,res)=>{
  const stripe=process.env.PAYMENT_PROVIDER==='stripe',cfg=stripe?stripeStorefront(db):configuration();if(!cfg.enabled)return res.status(503).json({error:'Online payments are not configured'});
  const ids=req.body?.order_ids;
  if(!Array.isArray(ids)||ids.length<1||ids.length>30||ids.some(id=>!positiveId(id))||new Set(ids).size!==ids.length)return res.status(400).json({error:'Choose 1–30 distinct pending orders'});
  const getOrder=db.prepare('SELECT * FROM orders WHERE id=? AND user_id=?');
  const busy=db.prepare("SELECT pa.id FROM payment_attempt_orders ao JOIN payment_attempts pa ON pa.id=ao.attempt_id WHERE ao.order_id=? AND pa.status IN ('pending','review_required') LIMIT 1");
  const orders=ids.map(id=>getOrder.get(id,req.user.id));
  if(orders.some(o=>!o||o.status!=='pending'||!Number.isSafeInteger(o.amount)||o.amount<1||busy.get(o.id)||unavailablePendingOrder(db,o)))return res.status(409).json({error:'Orders must be unpaid, currently available and not already owned or awaiting payment'});
  if(stripe&&!checkoutContentReady(db,orders))return res.status(409).json({error:'Lesson content is currently unavailable. Contact the school before paying.'});
  if(overlappingOrders(db,orders)||conflictingPaymentAttempts(db,orders).length)return res.status(409).json({error:'Selected purchases overlap or a related payment needs reconciliation'});
  const total=orders.reduce((s,o)=>s+o.amount,0);if(!Number.isSafeInteger(total))return res.status(400).json({error:'Total is too large'});
  const kop=stripe?0:roundKop(total,cfg.rate);if(stripe?(total<50||total>99999999):(!Number.isSafeInteger(kop)||kop<100||kop>1000000000))return res.status(400).json({error:'Converted amount out of range'});
  let attempt;
  const orderEpoch=Math.floor(Date.now()/1000);
  try{
   attempt=db.transaction(()=>{
    const current=ids.map(id=>getOrder.get(id,req.user.id));
    if(current.some((o,i)=>!o||o.status!=='pending'||o.amount!==orders[i].amount||busy.get(o.id)||unavailablePendingOrder(db,o))||overlappingOrders(db,current)||conflictingPaymentAttempts(db,current).length)throw Error('Unavailable or already awaiting payment');
    const reference='LGW-'+crypto.randomUUID();
    const row=db.prepare('INSERT INTO payment_attempts(user_id,provider,reference,usd_cents,uah_kopecks,rate_x100,order_epoch,currency) VALUES(?,?,?,?,?,?,?,?)').run(req.user.id,stripe?'stripe':'wayforpay',reference,total,kop,stripe?0:cfg.rate,orderEpoch,stripe?'USD':'UAH');
    const attemptId=Number(row.lastInsertRowid);
    const add=db.prepare('INSERT INTO payment_attempt_orders(attempt_id,order_id,amount_usd_cents) VALUES(?,?,?)');
    for(const o of orders)add.run(attemptId,o.id,o.amount);
    return {id:attemptId,reference,usd_cents:total,uah_kopecks:kop,rate_x100:cfg.rate,order_epoch:orderEpoch};
   })();
  }catch{return res.status(409).json({error:'A payment is already being processed for these orders'})}
  res.setHeader('Cache-Control','no-store');
  if(stripe){try{return res.status(201).json(await stripeSessionForAttempt(db,cfg,attempt,req.user.email))}catch{return res.status(503).json({error:'Payment could not start. Continue the existing pending payment from your account.'})}}
  res.status(201).json(paymentForm(db,attempt,cfg,req.user.email,req.body?.language));
 });
 app.get('/api/payments/mine',auth,(req,res)=>{
  const rows=db.prepare('SELECT id,reference,provider,currency,usd_cents,uah_kopecks,status,order_epoch,created_at FROM payment_attempts WHERE user_id=? ORDER BY id DESC LIMIT 50').all(req.user.id);
  const ids=new Map(rows.map(p=>[p.id,[]]));
  if(rows.length){
   const entries=db.prepare('SELECT attempt_id,order_id FROM payment_attempt_orders WHERE attempt_id IN ('+rows.map(()=>'?').join(',')+') ORDER BY attempt_id,order_id').all(...rows.map(p=>p.id));
   for(const entry of entries)ids.get(entry.attempt_id)?.push(entry.order_id);
  }
  for(const row of rows){
   row.order_ids=ids.get(row.id);
   row.resume_until=resumeDeadline(row);
  }
  res.setHeader('Cache-Control','private, no-store');res.json({payments:rows});
 });
 app.post('/api/payments/continue',auth,mail.requireVerified,async(req,res)=>{
  const stripe=process.env.PAYMENT_PROVIDER==='stripe',cfg=stripe?stripeStorefront(db):configuration();if(!cfg.enabled)return res.status(503).json({error:'Online payments are not configured'});
  const id=Number(req.body?.attempt_id);if(!positiveId(id))return res.status(400).json({error:'Invalid payment'});
  const attempt=db.prepare('SELECT * FROM payment_attempts WHERE id=? AND user_id=? AND provider=?').get(id,req.user.id,stripe?'stripe':'wayforpay');
  if(!attempt)return res.status(404).json({error:'Payment not found'});
  if(attempt.status!=='pending')return res.status(409).json({error:'This payment is no longer awaiting confirmation'});
  if(!canResumePayment(attempt))return res.status(409).json({error:'This payment page has expired. Contact support to reconcile the original transaction.'});
  const orders=db.prepare('SELECT o.* FROM payment_attempt_orders po JOIN orders o ON o.id=po.order_id WHERE po.attempt_id=?').all(attempt.id);
  if(!orders.length||orders.some(o=>o.user_id!==attempt.user_id||o.status!=='pending'||unavailablePendingOrder(db,o))||overlappingOrders(db,orders)||conflictingPaymentAttempts(db,orders,attempt.id).length)return res.status(409).json({error:'This payment requires reconciliation. Contact the school before paying again.'});
  if(stripe&&!checkoutContentReady(db,orders))return res.status(409).json({error:'Lesson content is currently unavailable. Contact the school before paying.'});
  const snapshot=db.prepare('SELECT po.amount_usd_cents,o.amount FROM payment_attempt_orders po JOIN orders o ON o.id=po.order_id WHERE po.attempt_id=?').all(attempt.id);
  if(snapshot.some(o=>o.amount!==o.amount_usd_cents)||snapshot.reduce((sum,o)=>sum+o.amount_usd_cents,0)!==attempt.usd_cents)return res.status(409).json({error:'Payment amount requires reconciliation. Contact the school before paying again.'});
  res.setHeader('Cache-Control','no-store');
  if(stripe){try{return res.json(await stripeSessionForAttempt(db,cfg,attempt,req.user.email))}catch{return res.status(503).json({error:'Payment could not continue. Contact the school before paying again.'})}}
  res.json(paymentForm(db,attempt,cfg,req.user.email,req.body?.language));
 });
 app.get('/api/payments/status/:id',auth,(req,res)=>{
  const attempt=db.prepare('SELECT id,user_id,reference,provider,currency,usd_cents,uah_kopecks,status,created_at,updated_at FROM payment_attempts WHERE id=?').get(req.params.id);
  if(!attempt)return res.status(404).json({error:'Payment not found'});
  if(attempt.user_id!==req.user.id&&req.user.role!=='admin')return res.status(403).json({error:'Forbidden'});
  const mentorship=!!db.prepare("SELECT 1 FROM payment_attempt_orders po JOIN orders o ON o.id=po.order_id WHERE po.attempt_id=? AND o.kind='mentorship' LIMIT 1").get(attempt.id);
  res.setHeader('Cache-Control','private, no-store');res.json({payment:{id:attempt.id,reference:attempt.reference,provider:attempt.provider,usd_cents:attempt.usd_cents,uah_kopecks:attempt.uah_kopecks,currency:attempt.currency,status:attempt.status,includes_mentorship:mentorship,created_at:attempt.created_at,updated_at:attempt.updated_at}});
 });
 app.get('/api/admin/payments/readiness',auth,admin,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  const readiness=paymentReadiness();
  if(process.env.PAYMENT_PROVIDER==='stripe'){
   const storefront=stripeStorefront(db);
   readiness.enabled=storefront.enabled;
   if(storefront.termsPublished===false)readiness.issues.push('published_terms_en');
  }
  res.json({...readiness,note:'Local configuration checks only; merchant activation, provider connectivity and actual transactions are not verified.'});
 });
 app.get('/api/admin/payments',auth,admin,(req,res)=>{
  const rows=db.prepare('SELECT p.id,p.reference,p.user_id,u.email,p.usd_cents,p.uah_kopecks,p.currency,p.provider,p.status,p.created_at,p.updated_at FROM payment_attempts p JOIN users u ON u.id=p.user_id ORDER BY p.id DESC LIMIT 100').all();
  res.json({payments:rows});
 });
}
