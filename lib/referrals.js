import crypto from 'node:crypto';
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const defaults={enabled:false,percent:10,min_purchase:1000,valid_days:30,revision:0};
const makeCode=prefix=>prefix+crypto.randomBytes(12).toString('hex').toUpperCase();
export function initReferrals(db){
 db.exec("CREATE TABLE IF NOT EXISTS referral_settings(id INTEGER PRIMARY KEY CHECK(id=1),enabled INTEGER NOT NULL,percent INTEGER NOT NULL,min_purchase INTEGER NOT NULL,valid_days INTEGER NOT NULL,revision INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS referral_codes(user_id INTEGER PRIMARY KEY REFERENCES users(id),code TEXT NOT NULL UNIQUE); CREATE TABLE IF NOT EXISTS referral_invites(invited_id INTEGER PRIMARY KEY REFERENCES users(id),referrer_id INTEGER NOT NULL REFERENCES users(id),percent INTEGER NOT NULL,min_purchase INTEGER NOT NULL,valid_days INTEGER NOT NULL,created_at INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','rewarded','rejected')),reward_promo_id INTEGER UNIQUE REFERENCES promo_codes(id),qualifying_order_id INTEGER UNIQUE REFERENCES orders(id),reviewed_at INTEGER,reviewed_by INTEGER REFERENCES users(id),CHECK(invited_id<>referrer_id)); CREATE INDEX IF NOT EXISTS referral_referrer_idx ON referral_invites(referrer_id)");
}
export function referralSettings(db){
 const row=db.prepare('SELECT enabled,percent,min_purchase,valid_days,revision FROM referral_settings WHERE id=1').get();
 return row?{...row,enabled:row.enabled===1}:{...defaults};
}
export function referralSource(db,code){
 if(code===undefined||code===null||code==='')return null;
 if(typeof code!=='string'||!/^REF-[A-F0-9]{24}$/.test(code.trim().toUpperCase()))throw Error('Invalid or unavailable invitation code');
 const settings=referralSettings(db);
 if(!settings.enabled)throw Error('Invalid or unavailable invitation code');
 const row=db.prepare("SELECT r.user_id FROM referral_codes r JOIN users u ON u.id=r.user_id WHERE r.code=? AND u.role='student'").get(code.trim().toUpperCase());
 if(!row)throw Error('Invalid or unavailable invitation code');
 return {referrer_id:row.user_id,...settings};
}
export function recordReferral(db,uid,source){
 if(source)db.prepare('INSERT INTO referral_invites(invited_id,referrer_id,percent,min_purchase,valid_days,created_at) VALUES(?,?,?,?,?,?)').run(uid,source.referrer_id,source.percent,source.min_purchase,source.valid_days,Date.now());
}
// First approved order must itself meet the original invitation threshold.
// Manual review is required because approved order status alone does not prove net settlement.
export function qualifyingOrder(db,invite){
 const order=db.prepare("SELECT id,amount,kind FROM orders WHERE user_id=? AND status='approved' ORDER BY id ASC LIMIT 1").get(invite.invited_id);
 if(!order||!['course','lesson','bundle'].includes(order.kind)||order.amount<invite.min_purchase)return null;
 const disputed=db.prepare("SELECT 1 FROM payment_attempt_orders po JOIN payment_attempts p ON p.id=po.attempt_id WHERE po.order_id=? AND p.status IN ('pending','review_required')").get(order.id);
 return disputed?null:order;
}
export function registerReferralRoutes(app,db,{auth,admin,mail}){
 const privateResponse=res=>res.setHeader('Cache-Control','private, no-store');
 const student=(req,res,next)=>req.user.role==='student'?next():res.status(403).json({error:'Student account required'});
 app.get('/api/account/referrals',auth,student,(req,res)=>{
  privateResponse(res);const uid=req.user.id,settings=referralSettings(db);
  const code=db.prepare('SELECT code FROM referral_codes WHERE user_id=?').get(uid)?.code||null;
  const stats=db.prepare("SELECT COUNT(*) invited,COALESCE(SUM(CASE WHEN status='rewarded' THEN 1 ELSE 0 END),0) rewarded FROM referral_invites WHERE referrer_id=?").get(uid);
  const rewards=db.prepare("SELECT p.code,p.value,p.expires_at,p.enabled,EXISTS(SELECT 1 FROM promo_order_uses pu JOIN orders o ON o.id=pu.order_id WHERE pu.promo_id=p.id AND o.status IN ('pending','approved')) used FROM referral_invites r JOIN promo_codes p ON p.id=r.reward_promo_id WHERE r.referrer_id=? AND r.status='rewarded' ORDER BY r.reviewed_at DESC LIMIT 50").all(uid);
  res.json({enabled:settings.enabled,code,stats,rewards,percent:settings.percent,min_purchase:settings.min_purchase,valid_days:settings.valid_days});
 });
 app.post('/api/account/referrals/code',auth,student,mail.requireVerified,(req,res)=>{
  privateResponse(res);if(!referralSettings(db).enabled)return res.status(409).json({error:'Referral program is not open'});
  const code=db.transaction(()=>{const prior=db.prepare('SELECT code FROM referral_codes WHERE user_id=?').get(req.user.id);if(prior)return prior.code;const next=makeCode('REF-');db.prepare('INSERT INTO referral_codes(user_id,code) VALUES(?,?)').run(req.user.id,next);return next})();
  res.json({code});
 });
 app.get('/api/admin/referrals',auth,admin,(req,res)=>{
  privateResponse(res);const offset=Number(req.query.offset??0);if(!integer(offset,0,1000000))return res.status(400).json({error:'Invalid offset'});
  const rows=db.prepare("SELECT r.*,a.email referrer_email,b.email invited_email FROM referral_invites r JOIN users a ON a.id=r.referrer_id JOIN users b ON b.id=r.invited_id ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END,r.created_at DESC LIMIT 25 OFFSET ?").all(offset);
  const total=db.prepare('SELECT COUNT(*) n FROM referral_invites').get().n;
  res.json({settings:referralSettings(db),invites:rows.map(r=>({...r,qualifying_order:r.status==='pending'?qualifyingOrder(db,r):null})),total,has_more:offset+rows.length<total});
 });
 app.put('/api/admin/referrals/settings',auth,admin,(req,res)=>{
  privateResponse(res);const b=req.body||{};
  if(typeof b.enabled!=='boolean'||!integer(b.percent,1,50)||!integer(b.min_purchase,100,100000000)||!integer(b.valid_days,1,365)||!integer(b.expected_revision,0,Number.MAX_SAFE_INTEGER)||b.enabled&&b.confirm_enable!==true)return res.status(400).json({error:'Invalid settings or missing confirmation'});
  const updated=db.transaction(()=>{if(referralSettings(db).revision!==b.expected_revision)return false;db.prepare("INSERT INTO referral_settings(id,enabled,percent,min_purchase,valid_days,revision) VALUES(1,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled,percent=excluded.percent,min_purchase=excluded.min_purchase,valid_days=excluded.valid_days,revision=referral_settings.revision+1").run(b.enabled?1:0,b.percent,b.min_purchase,b.valid_days);return true})();
  if(!updated)return res.status(409).json({error:'Settings changed. Reload before saving.'});res.json({ok:true});
 });
 app.post('/api/admin/referrals/:id/review',auth,admin,(req,res)=>{
  privateResponse(res);const uid=Number(req.params.id),b=req.body||{};
  if(!integer(uid,1,Number.MAX_SAFE_INTEGER)||!['reward','reject'].includes(b.action)||b.confirm_review!==true)return res.status(400).json({error:'Explicit review confirmation required'});
  try{
   const result=db.transaction(()=>{
    const invite=db.prepare('SELECT * FROM referral_invites WHERE invited_id=?').get(uid);
    if(!invite||invite.status!=='pending')throw Error('Invitation already reviewed or missing');
    if(b.action==='reject'){db.prepare("UPDATE referral_invites SET status='rejected',reviewed_at=?,reviewed_by=? WHERE invited_id=?").run(Date.now(),req.user.id,uid);return {ok:true}}
    const order=qualifyingOrder(db,invite);if(!order||order.id!==b.order_id)throw Error('No eligible confirmed first order. Reconcile payment before rewarding.');
    const code=makeCode('REWARD-'),now=Date.now();
    const promo=Number(db.prepare("INSERT INTO promo_codes(code,kind,value,scope,enabled,expires_at,max_uses,per_user,created_at,assigned_user_id) VALUES(?,'percent',?,'all',1,?,1,1,?,?)").run(code,invite.percent,now+invite.valid_days*86400000,now,invite.referrer_id).lastInsertRowid);
    db.prepare("UPDATE referral_invites SET status='rewarded',reward_promo_id=?,qualifying_order_id=?,reviewed_at=?,reviewed_by=? WHERE invited_id=?").run(promo,order.id,now,req.user.id,uid);
    return {ok:true};
   })();res.json(result);
  }catch(e){res.status(409).json({error:e.message})}
 });
}
