/**
 * Prospective Guru terms. Orders snapshot their offer; grandfather existing
 * enrollments and pending orders. Expiry limits new homework, not video access
 * or review of already submitted assignments.
 */
export function initGuruTerms(db){
 db.exec("CREATE TABLE IF NOT EXISTS guru_course_terms(course_id INTEGER PRIMARY KEY REFERENCES courses(id),days INTEGER NOT NULL,revision INTEGER NOT NULL DEFAULT 1); CREATE TABLE IF NOT EXISTS guru_order_terms(order_id INTEGER PRIMARY KEY REFERENCES orders(id),days INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS guru_access_terms(user_id INTEGER NOT NULL REFERENCES users(id),course_id INTEGER NOT NULL REFERENCES courses(id),started_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,PRIMARY KEY(user_id,course_id))");
}
export function currentGuruDays(db,cid){return db.prepare('SELECT days FROM guru_course_terms WHERE course_id=?').get(cid)?.days||0}
export function snapshotGuruOrder(db,id,cid){db.prepare('INSERT INTO guru_order_terms(order_id,days) VALUES(?,?)').run(id,currentGuruDays(db,cid))}
export function grantGuruTerms(db,uid,cid,plan,orderId=null,now=Date.now()){
 if(plan!=='guru'||db.prepare("SELECT 1 FROM enrollments WHERE user_id=? AND course_id=? AND tier='guru'").get(uid,cid))return;
 const days=orderId===null?currentGuruDays(db,cid):(db.prepare('SELECT days FROM guru_order_terms WHERE order_id=?').get(orderId)?.days||0);
 if(days>0)db.prepare('INSERT OR IGNORE INTO guru_access_terms(user_id,course_id,started_at,expires_at) VALUES(?,?,?,?)').run(uid,cid,now,now+days*86400000);
}
export function guruExpiry(db,uid,cid){return db.prepare('SELECT expires_at FROM guru_access_terms WHERE user_id=? AND course_id=?').get(uid,cid)?.expires_at??null}
export function guruExpired(db,uid,cid,now=Date.now()){const expiry=guruExpiry(db,uid,cid);return expiry!==null&&expiry<=now}
export function registerGuruTermsRoutes(app,db,{auth,admin}){
 app.get('/api/admin/guru-terms',auth,admin,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  res.json({courses:db.prepare("SELECT c.id,c.title,COALESCE(t.days,0) days,COALESCE(t.revision,0) revision,(SELECT COUNT(*) FROM enrollments e WHERE e.course_id=c.id AND e.tier='guru') guru_students FROM courses c LEFT JOIN guru_course_terms t ON t.course_id=c.id ORDER BY c.id").all()});
 });
 app.put('/api/admin/guru-terms/:id',auth,admin,(req,res)=>{
  const cid=Number(req.params.id),b=req.body||{};
  if(!Number.isSafeInteger(cid)||cid<1||!Number.isSafeInteger(b.days)||b.days<0||b.days>1095||!Number.isSafeInteger(b.expected_revision)||b.expected_revision<0||b.confirm!==true)return res.status(400).json({error:'Invalid terms or missing confirmation'});
  if(!db.prepare('SELECT 1 FROM courses WHERE id=?').get(cid))return res.status(404).json({error:'Course not found'});
  const updated=db.transaction(()=>{const revision=db.prepare('SELECT revision FROM guru_course_terms WHERE course_id=?').get(cid)?.revision||0;if(revision!==b.expected_revision)return false;db.prepare('INSERT INTO guru_course_terms(course_id,days,revision) VALUES(?,?,1) ON CONFLICT(course_id) DO UPDATE SET days=excluded.days,revision=guru_course_terms.revision+1').run(cid,b.days);return true})();
  if(!updated)return res.status(409).json({error:'Terms changed. Reload before saving.'});res.json({ok:true});
 });
 app.post('/api/admin/guru-terms/extend',auth,admin,(req,res)=>{
  const b=req.body||{};
  if(!Number.isSafeInteger(b.user_id)||!Number.isSafeInteger(b.course_id)||!Number.isSafeInteger(b.days)||b.days<1||b.days>365||b.confirm!==true)return res.status(400).json({error:'Invalid extension'});
  const now=Date.now(),r=db.prepare('UPDATE guru_access_terms SET expires_at=MAX(expires_at,?)+? WHERE user_id=? AND course_id=?').run(now,b.days*86400000,b.user_id,b.course_id);
  if(!r.changes)return res.status(404).json({error:'No time-limited Guru enrollment found'});
  res.json({ok:true});
 });
}
