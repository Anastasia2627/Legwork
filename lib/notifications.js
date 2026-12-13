import crypto from 'node:crypto';
// A bounded, account-scoped inbox projected from authoritative school records.
// Read receipts are durable; no email or payment side effects.
export function registerNotifications(app,db,{auth}){
 db.exec("CREATE TABLE IF NOT EXISTS notification_reads(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,event_key TEXT NOT NULL,read_at INTEGER NOT NULL,PRIMARY KEY(user_id,event_key))");
 const receipt=db.prepare('INSERT OR IGNORE INTO notification_reads(user_id,event_key,read_at) VALUES(?,?,?)');
 const reads=db.prepare('SELECT event_key FROM notification_reads WHERE user_id=?');
 const hash=value=>crypto.createHash('sha256').update(String(value??'')).digest('hex').slice(0,24);
 const time=v=>{if(typeof v==='number')return Number.isFinite(v)&&v>0?v:null;if(!v)return null;const x=Date.parse(String(v).replace(' ','T')+(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(String(v))?'Z':''));return Number.isFinite(x)?x:null};
 const events=user=>{
  const items=[];
  const add=(type,id,version,at,subject,target)=>items.push({key:type+':'+id+':'+hash(version),type,at:time(at),subject:String(subject||'').slice(0,180),target});
  if(user.role==='admin'){
   const p=db.prepare('SELECT orders,homework,mentorship FROM studio_attention_preferences WHERE user_id=?').get(user.id)||{orders:1,homework:1,mentorship:1};
   if(p.orders)for(const o of db.prepare("SELECT o.id,o.kind,o.created_at,u.name FROM orders o JOIN users u ON u.id=o.user_id WHERE o.status='pending' AND o.kind<>'mentorship' ORDER BY o.id DESC LIMIT 100").all())add('order_pending',o.id,'pending',o.created_at,o.name,'#/admin/business');
   if(p.homework)for(const h of db.prepare("SELECT p.user_id,p.lesson_id,p.homework_submitted_at,l.title,u.name,r.reviewed_at,r.approved FROM progress p JOIN lessons l ON l.id=p.lesson_id JOIN users u ON u.id=p.user_id JOIN enrollments e ON e.user_id=p.user_id AND e.course_id=l.course_id AND e.tier='guru' LEFT JOIN homework_reviews r ON r.user_id=p.user_id AND r.lesson_id=p.lesson_id WHERE length(p.homework_url)>0 AND COALESCE(r.approved,0)=0 ORDER BY p.homework_submitted_at DESC LIMIT 100").all())add(h.reviewed_at?'homework_approval':'homework_new',h.user_id+'-'+h.lesson_id,h.reviewed_at||h.homework_submitted_at||'legacy',h.reviewed_at||h.homework_submitted_at,h.name+' · '+h.title,'#/admin/homework');
   if(p.mentorship)for(const m of db.prepare("SELECT m.id,m.package,m.status,m.created_at,u.name FROM mentorships m JOIN users u ON u.id=m.user_id WHERE m.status IN ('awaiting_payment','paid') ORDER BY m.id DESC LIMIT 100").all())add(m.status==='paid'?'mentor_paid':'mentor_new',m.id,m.status,m.status==='paid'?null:m.created_at,m.name+' · '+m.package,'#/admin/mentorship');
   for(const a of db.prepare("SELECT id,updated_at FROM payment_attempts WHERE status='review_required' ORDER BY id DESC LIMIT 100").all())add('payment_review',a.id,a.updated_at,a.updated_at,'#'+a.id,'#/admin/payments');
  }else{
   const uid=user.id;
   for(const h of db.prepare("SELECT p.lesson_id,p.homework_submitted_at,l.title FROM progress p JOIN lessons l ON l.id=p.lesson_id WHERE p.user_id=? AND length(p.homework_url)>0 AND p.homework_submitted_at IS NOT NULL ORDER BY p.homework_submitted_at DESC LIMIT 100").all(uid))add('homework_sent',h.lesson_id,h.homework_submitted_at,h.homework_submitted_at,h.title,'#/study/'+h.lesson_id+'?tab=homework');
   for(const h of db.prepare("SELECT r.lesson_id,r.reviewed_at,r.approved,r.approved_at,l.title FROM homework_reviews r JOIN lessons l ON l.id=r.lesson_id WHERE r.user_id=? ORDER BY r.reviewed_at DESC LIMIT 100").all(uid))add(h.approved?'homework_approved':'homework_feedback',h.lesson_id,h.approved?h.approved_at||h.reviewed_at:h.reviewed_at,h.approved?h.approved_at||h.reviewed_at:h.reviewed_at,h.title,'#/study/'+h.lesson_id+'?tab=homework');
   for(const a of db.prepare("SELECT id,status,updated_at FROM payment_attempts WHERE user_id=? AND status IN ('approved','declined','review_required') ORDER BY id DESC LIMIT 100").all(uid))add('payment_'+a.status,a.id,a.status,a.updated_at,'#'+a.id,'#/payment/'+a.id);
   for(const m of db.prepare("SELECT id,package,status,feedback,created_at FROM mentorships WHERE user_id=? ORDER BY id DESC LIMIT 100").all(uid)){
    add('mentor_sent',m.id,'submitted',m.created_at,m.package,'#/account?tab=reviews');
    if(m.status==='answered'&&m.feedback)add('mentor_feedback',m.id,m.feedback,null,m.package,'#/account?tab=reviews');
   }
   for(const c of db.prepare("SELECT id,course_title,issued_at FROM certificates WHERE user_id=? AND revoked_at IS NULL ORDER BY id DESC LIMIT 100").all(uid))add('certificate',c.id,'issued',c.issued_at,c.course_title,'#/account?tab=achievements');
   for(const a of db.prepare("SELECT a.lesson_id,l.title,p.completed_at,p.homework_submitted_at FROM achievement_receipts a JOIN progress p ON p.user_id=a.user_id AND p.lesson_id=a.lesson_id JOIN lessons l ON l.id=a.lesson_id WHERE a.user_id=? AND p.completed=1 AND length(p.homework_url)>0 ORDER BY a.lesson_id DESC LIMIT 100").all(uid))add('achievement',a.lesson_id,'earned',null,a.title,'#/account?tab=achievements');
  }
  return items.sort((a,b)=>(b.at||0)-(a.at||0)||a.key.localeCompare(b.key)).slice(0,100);
 };
 app.get('/api/account/notifications',auth,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  const seen=new Set(reads.all(req.user.id).map(r=>r.event_key)),items=events(req.user).map(e=>({...e,read:seen.has(e.key)}));
  res.json({items,unread:items.filter(e=>!e.read).length});
 });
 app.post('/api/account/notifications/read',auth,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  const keys=req.body?.keys;if(!Array.isArray(keys)||keys.length<1||keys.length>100||keys.some(k=>typeof k!=='string'||k.length>120))return res.status(400).json({error:'Invalid notification selection'});
  const available=new Set(events(req.user).map(e=>e.key));const valid=[...new Set(keys)].filter(k=>available.has(k));
  db.transaction(()=>{for(const k of valid)receipt.run(req.user.id,k,Date.now())})();
  res.json({ok:true,read_keys:valid});
 });
}
