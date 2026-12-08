import {referralSettings,qualifyingOrder} from './referrals.js';
import {revenueBuckets} from './studio-sales.js';

const idOk=n=>Number.isSafeInteger(n)&&n>0;
const dates=[7,30,90,365];
const pageSize=25;
export function registerStudioMarketing(app,db,{auth,admin}){
 const noStore=res=>res.setHeader('Cache-Control','private, no-store');
 const parse=(req,res,sorts,statuses)=>{
  noStore(res);const q=String(req.query.q||'').trim().toLowerCase(),offset=Number(req.query.offset??0),sort=String(req.query.sort||'newest'),status=String(req.query.status||'all'),days=Number(req.query.days??30);
  if(q.length>160||!Number.isSafeInteger(offset)||offset<0||offset>1000000||!Object.hasOwn(sorts,sort)||!statuses.includes(status)||!dates.includes(days)){res.status(400).json({error:'Invalid directory filters'});return null}
  return {q,offset,sort:sorts[sort],status,days};
 };
 const since=days=>Date.parse(new Date(Date.now()-(days-1)*86400000).toISOString().slice(0,10)+'T00:00:00Z');
 const paged=(base,where,args,p)=>{const total=db.prepare(base+' SELECT COUNT(*) n FROM rows'+where).get(...args).n;const rows=db.prepare(base+' SELECT * FROM rows'+where+' ORDER BY '+p.sort+' LIMIT ? OFFSET ?').all(...args,pageSize,p.offset);return {rows,total,offset:p.offset,has_more:p.offset+rows.length<total}};
 const memberBase="WITH rows AS (SELECT u.id,u.name,u.email,SUM(r.points) balance,SUM(CASE WHEN r.points>0 THEN r.points ELSE 0 END) issued,SUM(CASE WHEN r.source='redemption' THEN -r.points ELSE 0 END) redeemed,MAX(r.created_at) last_operation FROM users u JOIN reward_ledger r ON r.user_id=u.id WHERE u.role='student' GROUP BY u.id)";
 const entryBase="WITH rows AS (SELECT r.id,r.user_id,u.name,u.email,r.points,r.source,r.reference,r.note,r.created_at FROM reward_ledger r JOIN users u ON u.id=r.user_id WHERE u.role='student')";
 const search=" WHERE (?='' OR instr(lower(name),?)>0 OR instr(lower(email),?)>0)";
 app.get('/api/admin/studio/loyalty',auth,admin,(req,res)=>{
  noStore(res);const days=Number(req.query.days??30);if(!dates.includes(days))return res.status(400).json({error:'Invalid period'});
  const cutoff=since(days);
  const metrics=db.prepare("SELECT COUNT(DISTINCT user_id) members,COALESCE(SUM(CASE WHEN points>0 THEN points ELSE 0 END),0) issued,COALESCE(SUM(CASE WHEN source='redemption' THEN -points ELSE 0 END),0) redeemed FROM reward_ledger").get();
  const rows=db.prepare("SELECT date(created_at/1000,'unixepoch') day,SUM(CASE WHEN points>0 THEN points ELSE 0 END) issued,SUM(CASE WHEN points<0 THEN -points ELSE 0 END) spent FROM reward_ledger WHERE created_at>=? GROUP BY day ORDER BY day").all(cutoff);
  const issued=revenueBuckets(rows.map(r=>({day:r.day,amount:r.issued})),days,'day'),spent=revenueBuckets(rows.map(r=>({day:r.day,amount:r.spent})),days,'day');
  const recent=db.prepare(entryBase+' SELECT * FROM rows ORDER BY id DESC LIMIT 10').all();
  res.json({metrics,series:issued.map((r,i)=>({date:r.date,issued:r.amount,spent:spent[i].amount})),recent,rules:{mode:'manual',award_sources:['purchase','homework','adjustment'],award_limit:100000,redemption_points_max:100000,discount_percent_min:1,discount_percent_max:50,valid_days_min:1,valid_days_max:365,minimum_balance:0,automatic_conversion:null,points_expiration:null}});
 });
 app.get('/api/admin/studio/loyalty/members',auth,admin,(req,res)=>{
  const p=parse(req,res,{newest:'last_operation DESC,id DESC',name:'name COLLATE NOCASE,id',balance:'balance DESC,id',issued:'issued DESC,id'},['all','positive','zero']);if(!p)return;
  const where=search+(p.status==='positive'?' AND balance>0':p.status==='zero'?' AND balance=0':'');
  res.json(paged(memberBase,where,[p.q,p.q,p.q],p));
 });
 app.get('/api/admin/studio/loyalty/transactions',auth,admin,(req,res)=>{
  const p=parse(req,res,{newest:'created_at DESC,id DESC',oldest:'created_at ASC,id',points:'points DESC,id'},['all','purchase','homework','redemption','adjustment']);if(!p)return;
  const where=search+(p.status==='all'?'':' AND source=?')+' AND created_at>=?';
  res.json(paged(entryBase,where,[p.q,p.q,p.q,...(p.status==='all'?[]:[p.status]),since(p.days)],p));
 });
 app.get('/api/admin/studio/loyalty/member/:id',auth,admin,(req,res)=>{
  noStore(res);const id=Number(req.params.id);if(!idOk(id))return res.status(400).json({error:'Invalid student'});
  const student=db.prepare("SELECT id,name,email FROM users WHERE id=? AND role='student'").get(id);if(!student)return res.status(404).json({error:'Student not found'});
  const member=db.prepare(memberBase+' SELECT * FROM rows WHERE id=?').get(id)||{...student,balance:0,issued:0,redeemed:0,last_operation:null};
  const entries=db.prepare(entryBase+' SELECT * FROM rows WHERE user_id=? ORDER BY id DESC LIMIT 100').all(id);res.json({member,entries});
 });
 const referralBase="WITH rows AS (SELECT r.*,a.name referrer_name,a.email referrer_email,b.name invited_name,b.email invited_email,p.code reward_code FROM referral_invites r JOIN users a ON a.id=r.referrer_id JOIN users b ON b.id=r.invited_id LEFT JOIN promo_codes p ON p.id=r.reward_promo_id)";
 const decorate=r=>({...r,qualifying_order:r.status==='pending'?qualifyingOrder(db,r):null});
 app.get('/api/admin/studio/referrals',auth,admin,(req,res)=>{
  const p=parse(req,res,{newest:'created_at DESC,invited_id DESC',oldest:'created_at ASC,invited_id',status:"CASE status WHEN 'pending' THEN 0 ELSE 1 END,created_at DESC"},['all','pending','rewarded','rejected']);if(!p)return;
  const where=" WHERE (?='' OR instr(lower(referrer_email),?)>0 OR instr(lower(invited_email),?)>0 OR instr(lower(referrer_name),?)>0 OR instr(lower(invited_name),?)>0)"+(p.status==='all'?'':' AND status=?');
  const data=paged(referralBase,where,[p.q,p.q,p.q,p.q,p.q,...(p.status==='all'?[]:[p.status])],p);
  // Attribution begins at registration: the system does not record sent invitations.
  const metrics=db.prepare("SELECT COUNT(*) registrations,COALESCE(SUM(status='rewarded'),0) rewarded FROM referral_invites").get();
  metrics.purchases=db.prepare("SELECT COUNT(*) n FROM referral_invites r WHERE EXISTS(SELECT 1 FROM orders o WHERE o.user_id=r.invited_id AND o.status='approved' AND o.kind IN ('course','lesson','bundle') AND NOT EXISTS(SELECT 1 FROM payment_attempt_orders po JOIN payment_attempts p ON p.id=po.attempt_id WHERE po.order_id=o.id AND p.status IN ('pending','review_required')))").get().n;
  metrics.revenue=db.prepare("SELECT COALESCE(SUM(po.amount_usd_cents),0) n FROM payment_attempt_orders po JOIN payment_attempts p ON p.id=po.attempt_id JOIN orders o ON o.id=po.order_id JOIN referral_invites r ON r.invited_id=o.user_id WHERE p.status='approved' AND o.status='approved' AND o.kind IN ('course','lesson','bundle')").get().n;
  res.json({...data,rows:data.rows.map(decorate),settings:referralSettings(db),metrics:{...metrics,invitations:null,currency:'USD',revenue_basis:'confirmed_online_order_value'}});
 });
 app.get('/api/admin/studio/referrals/:id',auth,admin,(req,res)=>{
  noStore(res);const id=Number(req.params.id),row=idOk(id)&&db.prepare(referralBase+' SELECT * FROM rows WHERE invited_id=?').get(id);if(!row)return res.status(404).json({error:'Referral not found'});res.json({referral:decorate(row)});
 });
 app.get('/api/admin/studio/bundles',auth,admin,(req,res)=>{
  noStore(res);
  const bundles=db.prepare("SELECT b.*,(SELECT COUNT(*) FROM bundle_lessons bl WHERE bl.bundle_id=b.id) lesson_count,(SELECT COUNT(*) FROM orders o WHERE o.kind='bundle' AND o.item_id=b.id AND o.status='approved') sales,(SELECT COALESCE(SUM(po.amount_usd_cents),0) FROM orders o JOIN payment_attempt_orders po ON po.order_id=o.id JOIN payment_attempts p ON p.id=po.attempt_id WHERE o.kind='bundle' AND o.item_id=b.id AND o.status='approved' AND p.status='approved') revenue,(SELECT COUNT(*) FROM orders o WHERE o.kind='bundle' AND o.item_id=b.id AND o.status IN ('pending','approved')) locked_orders FROM bundles b ORDER BY b.id DESC").all();
  const contents=db.prepare("SELECT bl.bundle_id,l.id,l.title,l.price,l.free,l.published,c.active AS course_active FROM bundle_lessons bl JOIN lessons l ON l.id=bl.lesson_id JOIN courses c ON c.id=l.course_id ORDER BY l.title").all();
  res.json({bundles:bundles.map(b=>({...b,contents:contents.filter(l=>l.bundle_id===b.id),savings:b.original_price-b.price,currency:'USD'}))});
 });
 app.get('/api/admin/studio/waitlist',auth,admin,(req,res)=>{
  const p=parse(req,res,{newest:'consent_at DESC,email,purpose',oldest:'consent_at ASC,email,purpose',email:'email COLLATE NOCASE,purpose'},['all','active','withdrawn','suppressed']);if(!p)return;
  const purpose=String(req.query.purpose||'all'),from=String(req.query.from||''),to=String(req.query.to||'');
  const dateOk=d=>!d||/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d));
  if(!['all','newsletter','free-lesson','book'].includes(purpose)||!dateOk(from)||!dateOk(to)||from&&to&&from>to)return res.status(400).json({error:'Invalid subscription filters'});
  const base="WITH rows AS (SELECT m.email,m.purpose,m.consent_at,m.unsubscribed_at,u.name,CASE WHEN m.unsubscribed_at IS NOT NULL THEN 'withdrawn' WHEN EXISTS(SELECT 1 FROM email_suppressions s WHERE s.email=m.email) THEN 'suppressed' ELSE 'active' END AS status FROM marketing_signups m LEFT JOIN users u ON u.email=m.email AND u.email_verified_at IS NOT NULL)";
  const where=" WHERE (?='' OR instr(lower(email),?)>0 OR instr(lower(COALESCE(name,'')),?)>0) AND (?='all' OR purpose=?) AND (?='all' OR status=?) AND (?='' OR substr(consent_at,1,10)>=?) AND (?='' OR substr(consent_at,1,10)<=?)";
  const data=paged(base,where,[p.q,p.q,p.q,purpose,purpose,p.status,p.status,from,from,to,to],p);
  const metrics=db.prepare(base+" SELECT COUNT(*) total,COALESCE(SUM(status='active'),0) active,COALESCE(SUM(status='withdrawn'),0) withdrawn,COALESCE(SUM(status='suppressed'),0) suppressed FROM rows").get();
  res.json({...data,metrics:{...metrics,notified:null,converted:null}});
 });
 // Consent withdrawal is explicit, purpose-specific and irreversible from the admin UI.
 app.post('/api/admin/studio/waitlist/withdraw',auth,admin,(req,res)=>{
  noStore(res);const {email,purpose,confirm}=req.body||{};
  if(typeof email!=='string'||email.length>254||!['newsletter','free-lesson','book'].includes(purpose)||confirm!==true)return res.status(400).json({error:'Confirm consent withdrawal'});
  const changed=db.prepare('UPDATE marketing_signups SET unsubscribed_at=CURRENT_TIMESTAMP WHERE email=? AND purpose=? AND unsubscribed_at IS NULL').run(email,purpose).changes;
  if(!changed)return res.status(409).json({error:'Subscription already withdrawn or missing'});res.json({ok:true});
 });
}
