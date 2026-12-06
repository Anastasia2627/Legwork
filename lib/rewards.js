import crypto from 'node:crypto';
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function initRewards(db){
 db.exec("CREATE TABLE IF NOT EXISTS reward_ledger(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),points INTEGER NOT NULL,source TEXT NOT NULL CHECK(source IN ('purchase','homework','redemption','adjustment')),reference TEXT NOT NULL,note TEXT NOT NULL DEFAULT '',promo_id INTEGER REFERENCES promo_codes(id),created_at INTEGER NOT NULL,created_by INTEGER NOT NULL REFERENCES users(id),UNIQUE(user_id,source,reference)); CREATE INDEX IF NOT EXISTS reward_user_idx ON reward_ledger(user_id,id DESC)");
}
export function pointsBalance(db,uid){return db.prepare('SELECT COALESCE(SUM(points),0) n FROM reward_ledger WHERE user_id=?').get(uid).n}
export function rewardEligible(db,uid,source,reference){
 if(source==='purchase'){
  const row=db.prepare("SELECT id FROM orders WHERE id=? AND user_id=? AND status='approved' AND amount>0").get(reference,uid);
  return !!row&&!db.prepare("SELECT 1 FROM payment_attempt_orders po JOIN payment_attempts p ON p.id=po.attempt_id WHERE po.order_id=? AND p.status IN ('pending','review_required')").get(reference);
 }
 if(source==='homework')return !!db.prepare("SELECT 1 FROM homework_reviews r JOIN progress p ON p.user_id=r.user_id AND p.lesson_id=r.lesson_id WHERE r.user_id=? AND r.lesson_id=? AND r.approved=1 AND p.completed=1 AND length(COALESCE(p.homework_url,''))>0").get(uid,reference);
 return false;
}
export function registerRewardsRoutes(app,db,{auth,admin}){
 const noStore=res=>res.setHeader('Cache-Control','private, no-store');
 const isStudent=uid=>int(uid,1,Number.MAX_SAFE_INTEGER)&&!!db.prepare("SELECT 1 FROM users WHERE id=? AND role='student'").get(uid);
 const ledger=uid=>db.prepare("SELECT r.id,r.points,r.source,r.reference,r.note,r.created_at,p.code,p.value,p.enabled,p.expires_at,CASE WHEN p.id IS NOT NULL THEN EXISTS(SELECT 1 FROM promo_order_uses pu JOIN orders o ON o.id=pu.order_id WHERE pu.promo_id=p.id AND o.status IN ('pending','approved')) ELSE 0 END AS used FROM reward_ledger r LEFT JOIN promo_codes p ON p.id=r.promo_id WHERE r.user_id=? ORDER BY r.id DESC LIMIT 100").all(uid);
 app.get('/api/account/rewards',auth,(req,res)=>{noStore(res);res.json({balance:pointsBalance(db,req.user.id),entries:ledger(req.user.id).map(({note,...r})=>r)})});
 app.get('/api/admin/rewards/:id',auth,admin,(req,res)=>{noStore(res);const uid=Number(req.params.id);if(!isStudent(uid))return res.status(404).json({error:'Student not found'});res.json({balance:pointsBalance(db,uid),entries:ledger(uid)})});
 app.post('/api/admin/rewards/:id/award',auth,admin,(req,res)=>{
  noStore(res);const uid=Number(req.params.id),b=req.body||{};
  if(!isStudent(uid))return res.status(404).json({error:'Student not found'});
  if(!['purchase','homework','adjustment'].includes(b.source)||!int(b.points,b.source==='adjustment'?-100000:1,100000)||b.points===0||typeof b.note!=='string'||b.note.length>500||!b.note.trim()||b.confirm!==true||b.source!=='adjustment'&&!int(b.reference,1,Number.MAX_SAFE_INTEGER))return res.status(400).json({error:'Invalid award or adjustment'});
  try{
   db.transaction(()=>{
    if(b.source!=='adjustment'&&!rewardEligible(db,uid,b.source,b.reference))throw Error('No eligible approved purchase or homework');
    if(pointsBalance(db,uid)+b.points<0)throw Error('Insufficient points');
    // Unique purchase/homework reference prevents a repeated award. Adjustments are explicit.
    const reference=b.source==='adjustment'?crypto.randomUUID():String(b.reference);
    db.prepare('INSERT INTO reward_ledger(user_id,points,source,reference,note,created_at,created_by) VALUES(?,?,?,?,?,?,?)').run(uid,b.points,b.source,reference,b.note.trim(),Date.now(),req.user.id);
   })();res.status(201).json({balance:pointsBalance(db,uid)});
  }catch(e){res.status(409).json({error:/unique/i.test(String(e.message))?'Points already awarded for this activity':e.message})}
 });
 app.post('/api/admin/rewards/:id/redeem',auth,admin,(req,res)=>{
  noStore(res);const uid=Number(req.params.id),b=req.body||{};
  if(!isStudent(uid))return res.status(404).json({error:'Student not found'});
  if(!int(b.points,1,100000)||!int(b.percent,1,50)||!int(b.days,1,365)||b.confirm!==true)return res.status(400).json({error:'Invalid reward conversion'});
  try{
   const result=db.transaction(()=>{
    if(pointsBalance(db,uid)<b.points)throw Error('Insufficient points');
    const code='POINTS-'+crypto.randomBytes(12).toString('hex').toUpperCase(),now=Date.now();
    const promo=Number(db.prepare("INSERT INTO promo_codes(code,kind,value,scope,enabled,expires_at,max_uses,per_user,created_at,assigned_user_id) VALUES(?,'percent',?,'all',1,?,1,1,?,?)").run(code,b.percent,now+b.days*86400000,now,uid).lastInsertRowid);
    db.prepare("INSERT INTO reward_ledger(user_id,points,source,reference,note,promo_id,created_at,created_by) VALUES(?,?,'redemption',?,'Owner-approved discount',?,?,?)").run(uid,-b.points,String(promo),promo,now,req.user.id);
    return {code,balance:pointsBalance(db,uid)};
   })();res.status(201).json(result);
  }catch(e){res.status(409).json({error:e.message})}
 });
}
