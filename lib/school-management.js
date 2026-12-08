import {overviewRange,readStudioOverview} from './studio-overview.js';
/**
 * Read-only school directory and business metrics. No access revocation,
 * account deletion, invented cash revenue, or credential exposure.
 */
export function registerSchoolManagement(app,db,{auth,admin}){
 db.exec("CREATE TABLE IF NOT EXISTS student_staff_notes(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,note TEXT NOT NULL DEFAULT '',revision INTEGER NOT NULL DEFAULT 1,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_by INTEGER NOT NULL REFERENCES users(id))");
 db.exec("CREATE TABLE IF NOT EXISTS payment_review_cases(id INTEGER PRIMARY KEY,order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),reason TEXT NOT NULL CHECK(reason IN ('refund_request','dispute','payment_mismatch','other')),status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewing','closed')),note TEXT NOT NULL DEFAULT '',revision INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_by INTEGER NOT NULL REFERENCES users(id))");
 const isId=x=>Number.isSafeInteger(x)&&x>0;
 const student=db.prepare("SELECT id,name,email,instagram,email_verified_at FROM users WHERE id=? AND role='student'");
 const privateResponse=res=>res.setHeader('Cache-Control','private, no-store');
 app.get('/api/admin/attention',auth,admin,(req,res)=>{
  privateResponse(res);
  const count=(sql)=>Number(db.prepare(sql).get().n);
  const homework=" FROM progress p JOIN users u ON u.id=p.user_id JOIN lessons l ON l.id=p.lesson_id JOIN courses c ON c.id=l.course_id JOIN enrollments e ON e.user_id=p.user_id AND e.course_id=l.course_id AND e.tier='guru' LEFT JOIN homework_reviews r ON r.user_id=p.user_id AND r.lesson_id=p.lesson_id WHERE p.homework_url IS NOT NULL AND length(p.homework_url)>0";
  const items=[
   ['payment_review',count("SELECT COUNT(*) n FROM payment_attempts WHERE status='review_required'")],
   ['orders_pending',count("SELECT COUNT(*) n FROM orders WHERE status='pending' AND kind<>'mentorship'")],
   ['homework_pending',count('SELECT COUNT(*) n'+homework+' AND r.reviewed_at IS NULL')],
   ['homework_reviewed',count('SELECT COUNT(*) n'+homework+' AND r.reviewed_at IS NOT NULL AND COALESCE(r.approved,0)=0')],
   ['mentorship_paid',count("SELECT COUNT(*) n FROM mentorships WHERE status='paid'")],
   ['payment_cases',count("SELECT COUNT(*) n FROM payment_review_cases WHERE status IN ('open','reviewing')")],
   ['privacy_requests',count("SELECT COUNT(*) n FROM account_deletion_requests WHERE status IN ('pending','in_review')")],
   ['mail_failed',count("SELECT COUNT(*) n FROM mail_outbox WHERE status='failed'")]
  ].map(([code,count])=>({code,count}));
  res.json({checked_at:new Date().toISOString(),items});
 });
 app.get('/api/admin/search',auth,admin,(req,res)=>{
  privateResponse(res);
  const raw=req.query.q;
  if(typeof raw!=='string'||raw.trim().length<2||raw.trim().length>120)return res.status(400).json({error:'Enter 2–120 search characters'});
  const q=raw.trim().toLowerCase(),id=/^#?\d{1,12}$/.test(q)?Number(q.replace('#','')):0;
  const students=db.prepare("SELECT id,name,email FROM users WHERE role='student' AND (id=? OR instr(lower(name),?)>0 OR instr(lower(email),?)>0 OR instr(lower(COALESCE(instagram,'')),?)>0) ORDER BY CASE WHEN id=? THEN 0 ELSE 1 END,id DESC LIMIT 8").all(id,q,q,q,id);
  const courses=db.prepare("SELECT id,title,active FROM courses WHERE id=? OR instr(lower(title),?)>0 OR instr(lower(slug),?)>0 ORDER BY CASE WHEN id=? THEN 0 ELSE 1 END,id DESC LIMIT 8").all(id,q,q,id);
  const lessons=db.prepare("SELECT l.id,l.title,l.published,c.title AS course FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=? OR instr(lower(l.title),?)>0 OR instr(lower(l.category),?)>0 ORDER BY CASE WHEN l.id=? THEN 0 ELSE 1 END,l.id DESC LIMIT 8").all(id,q,q,id);
  const orders=db.prepare("SELECT o.id,o.user_id,o.kind,o.amount,o.status,u.email FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=? OR instr(lower(u.email),?)>0 OR instr(lower(o.kind),?)>0 ORDER BY CASE WHEN o.id=? THEN 0 ELSE 1 END,o.id DESC LIMIT 8").all(id,q,q,id);
  res.json({students,courses,lessons,orders});
 });
 app.get('/api/admin/students',auth,admin,(req,res)=>{
  privateResponse(res);
  const q=String(req.query.q||'').trim().toLowerCase(),offset=Number(req.query.offset??0);
  if(q.length>160||!Number.isSafeInteger(offset)||offset<0||offset>1000000)return res.status(400).json({error:'Invalid student search'});
  const where=" WHERE u.role='student' AND (instr(lower(u.name),?)>0 OR instr(lower(u.email),?)>0 OR instr(lower(COALESCE(u.instagram,'')),?)>0 OR ?='')";
  const students=db.prepare("SELECT u.id,u.name,u.email,u.instagram,u.email_verified_at,(SELECT COUNT(*) FROM enrollments e WHERE e.user_id=u.id) AS courses,(SELECT COUNT(*) FROM progress p WHERE p.user_id=u.id AND p.completed=1) AS completed,(SELECT MAX(day) FROM activity a WHERE a.user_id=u.id) AS last_activity,(SELECT COUNT(*) FROM lessons l WHERE l.published=1 AND (EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=u.id AND e.course_id=l.course_id) OR EXISTS(SELECT 1 FROM lesson_access a WHERE a.user_id=u.id AND a.lesson_id=l.id))) AS accessible_total,(SELECT COUNT(*) FROM lessons l JOIN progress p ON p.lesson_id=l.id AND p.user_id=u.id AND p.completed=1 WHERE l.published=1 AND (EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=u.id AND e.course_id=l.course_id) OR EXISTS(SELECT 1 FROM lesson_access a WHERE a.user_id=u.id AND a.lesson_id=l.id))) AS accessible_completed FROM users u"+where+" ORDER BY u.id DESC LIMIT 25 OFFSET ?").all(q,q,q,q,offset);
  const total=db.prepare("SELECT COUNT(*) n FROM users u"+where).get(q,q,q,q).n;
  res.json({students,total,offset,has_more:offset+students.length<total});
 });
 app.get('/api/admin/students/:id',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),profile=isId(id)&&student.get(id);
  if(!profile)return res.status(404).json({error:'Student not found'});
  const courses=db.prepare("SELECT c.id,c.title,c.active,e.tier,(SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.published=1) AS total,(SELECT COUNT(*) FROM progress p JOIN lessons l ON l.id=p.lesson_id WHERE p.user_id=e.user_id AND l.course_id=c.id AND l.published=1 AND p.completed=1) AS completed FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.user_id=? ORDER BY c.title").all(id);
  const lessons=db.prepare("SELECT l.id,l.title,c.title AS course,COALESCE(p.completed,0) AS completed FROM lesson_access a JOIN lessons l ON l.id=a.lesson_id JOIN courses c ON c.id=l.course_id LEFT JOIN progress p ON p.lesson_id=l.id AND p.user_id=a.user_id WHERE a.user_id=? ORDER BY l.id LIMIT 200").all(id);
  const orders=db.prepare("SELECT id,kind,item_id,plan,amount,status,created_at FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 50").all(id);
  const certificates=db.prepare("SELECT course_title,serial,issued_at,revoked_at FROM certificates WHERE user_id=? ORDER BY id DESC LIMIT 50").all(id);
  const note=db.prepare('SELECT note,revision,updated_at FROM student_staff_notes WHERE user_id=?').get(id)||{note:'',revision:0,updated_at:null};
  const sessions=db.prepare('SELECT COUNT(*) n FROM sessions WHERE user_id=? AND expires_at>?').get(id,Date.now()).n;
  res.json({profile,courses,lessons,orders,certificates,note,sessions});
 });
 app.put('/api/admin/students/:id/note',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),note=req.body?.note,revision=req.body?.expected_revision;
  if(!isId(id)||!student.get(id))return res.status(404).json({error:'Student not found'});
  if(typeof note!=='string'||note.length>3000||!Number.isSafeInteger(revision)||revision<0)return res.status(400).json({error:'Invalid staff note'});
  const updated=db.transaction(()=>{
   const previous=db.prepare('SELECT revision FROM student_staff_notes WHERE user_id=?').get(id)?.revision||0;
   if(previous!==revision)return false;
   db.prepare("INSERT INTO student_staff_notes(user_id,note,revision,updated_by) VALUES(?,?,1,?) ON CONFLICT(user_id) DO UPDATE SET note=excluded.note,revision=student_staff_notes.revision+1,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP").run(id,note.trim(),req.user.id);
   return true;
  })();
  if(!updated)return res.status(409).json({error:'Note changed elsewhere. Reload the student before saving.'});
  res.json({ok:true,revision:revision+1});
 });
 app.get('/api/admin/payment-cases',auth,admin,(req,res)=>{
  privateResponse(res);
  const offset=Number(req.query.offset??0),status=String(req.query.status||'open');
  if(!Number.isSafeInteger(offset)||offset<0||offset>1000000||!['all','open','reviewing','closed'].includes(status))return res.status(400).json({error:'Invalid case filter'});
  const where=status==='all'?'':' WHERE pc.status=?',args=status==='all'?[]:[status];
  const from=' FROM payment_review_cases pc JOIN orders o ON o.id=pc.order_id JOIN users u ON u.id=o.user_id';
  const cases=db.prepare('SELECT pc.*,o.amount,o.status AS order_status,u.email'+from+where+' ORDER BY pc.id DESC LIMIT 25 OFFSET ?').all(...args,offset);
  const count=db.prepare('SELECT COUNT(*) n'+from+where).get(...args).n;
  res.json({cases,count,has_more:offset+cases.length<count});
 });
 app.post('/api/admin/payment-cases',auth,admin,(req,res)=>{
  privateResponse(res);const b=req.body||{},id=b.order_id;
  if(!isId(id)||!['refund_request','dispute','payment_mismatch','other'].includes(b.reason)||typeof b.note!=='string'||b.note.length>3000)return res.status(400).json({error:'Invalid payment review case'});
  const order=db.prepare('SELECT id,status FROM orders WHERE id=?').get(id);
  if(!order)return res.status(404).json({error:'Order not found'});
  try{const r=db.prepare('INSERT INTO payment_review_cases(order_id,reason,note,updated_by) VALUES(?,?,?,?)').run(id,b.reason,b.note.trim(),req.user.id);res.status(201).json({id:Number(r.lastInsertRowid)})}catch{return res.status(409).json({error:'A review case already exists for this order. Update that case.'})}
 });
 app.put('/api/admin/payment-cases/:id',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),b=req.body||{};
  if(!isId(id)||!['open','reviewing','closed'].includes(b.status)||typeof b.note!=='string'||b.note.length>3000||!Number.isSafeInteger(b.expected_revision)||b.expected_revision<1||b.status==='closed'&&(!b.note.trim()||b.confirm_closed!==true))return res.status(400).json({error:'Invalid case update or closure confirmation'});
  const r=db.prepare("UPDATE payment_review_cases SET status=?,note=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP,updated_by=? WHERE id=? AND revision=?").run(b.status,b.note.trim(),req.user.id,id,b.expected_revision);
  if(!r.changes)return res.status(409).json({error:'Case changed or missing. Reload before saving.'});
  res.json({ok:true,revision:b.expected_revision+1});
 });
 app.get('/api/admin/studio-overview',auth,admin,(req,res)=>{
  privateResponse(res);let range;
  try{range=overviewRange(req.query.start,req.query.end)}catch(error){return res.status(400).json({error:error.message})}
  res.json(readStudioOverview(db,range));
 });
 app.get('/api/admin/business-metrics',auth,admin,(req,res)=>{
  privateResponse(res);const days=Number(req.query.days??30);
  if(![7,30,90,365].includes(days))return res.status(400).json({error:'Invalid reporting period'});
  const since=new Date(Date.now()-days*86400000).toISOString().slice(0,19).replace('T',' ');
  const totals=db.prepare("SELECT COUNT(*) orders,COALESCE(SUM(CASE WHEN status='approved' THEN amount ELSE 0 END),0) approved_order_value,COALESCE(SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END),0) approved_orders,COALESCE(SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END),0) pending_orders FROM orders WHERE created_at>=?").get(since);
  const online=db.prepare("SELECT COUNT(*) attempts,COALESCE(SUM(usd_cents),0) usd_cents,COALESCE(SUM(uah_kopecks),0) uah_kopecks FROM payment_attempts WHERE status='approved' AND updated_at>=?").get(since);
  const users=db.prepare("SELECT COUNT(*) n FROM users WHERE role='student'").get().n;
  const active=db.prepare("SELECT COUNT(DISTINCT a.user_id) n FROM activity a JOIN users u ON u.id=a.user_id WHERE a.day>=? AND u.role='student'").get(since.slice(0,10)).n;
  const products=db.prepare("SELECT o.kind,o.item_id,CASE o.kind WHEN 'course' THEN (SELECT title FROM courses WHERE id=o.item_id) WHEN 'lesson' THEN (SELECT title FROM lessons WHERE id=o.item_id) WHEN 'bundle' THEN (SELECT title FROM bundles WHERE id=o.item_id) WHEN 'mentorship' THEN (SELECT package FROM mentorships WHERE id=o.item_id) END AS title,COUNT(*) AS orders,SUM(o.amount) AS amount FROM orders o WHERE o.status='approved' AND o.created_at>=? GROUP BY o.kind,o.item_id ORDER BY orders DESC,amount DESC LIMIT 15").all(since);
  res.json({days,since,students:users,active_students:active,totals,online,products});
 });
}
