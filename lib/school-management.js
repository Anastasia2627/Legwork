import {playbackRiskRows} from './playback-risk.js';
/**
 * Read-only school directory and business metrics. No access revocation,
 * account deletion, invented cash revenue, or credential exposure.
 */
import crypto from 'node:crypto';
export function registerSchoolManagement(app,db,{auth,admin,mail,hashPassword}){
 db.exec("CREATE TABLE IF NOT EXISTS student_staff_notes(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,note TEXT NOT NULL DEFAULT '',revision INTEGER NOT NULL DEFAULT 1,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_by INTEGER NOT NULL REFERENCES users(id))");
 db.exec("CREATE TABLE IF NOT EXISTS payment_review_cases(id INTEGER PRIMARY KEY,order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),reason TEXT NOT NULL CHECK(reason IN ('refund_request','dispute','payment_mismatch','other')),status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewing','closed')),note TEXT NOT NULL DEFAULT '',revision INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_by INTEGER NOT NULL REFERENCES users(id))");
 db.exec("CREATE TABLE IF NOT EXISTS student_private_notes(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,note TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
 db.exec("CREATE INDEX IF NOT EXISTS student_private_notes_user ON student_private_notes(user_id,id DESC)");
 if(!db.pragma('table_info(student_staff_notes)').some(c=>c.name==='created_at'))db.exec('ALTER TABLE student_staff_notes ADD COLUMN created_at TEXT');
 const isId=x=>Number.isSafeInteger(x)&&x>0;
 const student=db.prepare("SELECT id,name,email,instagram,email_verified_at,registered_at FROM users WHERE id=? AND role='student'");
 const privateResponse=res=>res.setHeader('Cache-Control','private, no-store');
 db.exec("CREATE TABLE IF NOT EXISTS studio_attention_preferences(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,orders INTEGER NOT NULL CHECK(orders IN (0,1)),homework INTEGER NOT NULL CHECK(homework IN (0,1)),mentorship INTEGER NOT NULL CHECK(mentorship IN (0,1)))");
 const preferenceKeys=['orders','homework','mentorship'];
 const preferenceFor=code=>({orders_pending:'orders',homework_pending:'homework',homework_reviewed:'homework',mentorship_new:'mentorship',mentorship_paid:'mentorship'})[code];
 const readAttention=db.prepare('SELECT orders,homework,mentorship FROM studio_attention_preferences WHERE user_id=?');
 const saveAttention=db.prepare('INSERT INTO studio_attention_preferences(user_id,orders,homework,mentorship) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET orders=excluded.orders,homework=excluded.homework,mentorship=excluded.mentorship');
 const attentionPreferences=user=>{
  const row=readAttention.get(user.id);
  return Object.fromEntries(preferenceKeys.map(key=>[key,row?Boolean(row[key]):true]));
 };
 app.get('/api/admin/attention/preferences',auth,admin,(req,res)=>{
  privateResponse(res);res.json({preferences:attentionPreferences(req.user)});
 });
 app.put('/api/admin/attention/preferences',auth,admin,(req,res)=>{
  privateResponse(res);const values=req.body;
  if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).length!==preferenceKeys.length||preferenceKeys.some(key=>typeof values[key]!=='boolean'))return res.status(400).json({error:'Choose a setting for each notification type'});
  saveAttention.run(req.user.id,...preferenceKeys.map(key=>Number(values[key])));
  res.json({preferences:attentionPreferences(req.user)});
 });
 app.get('/api/admin/attention',auth,admin,(req,res)=>{
  privateResponse(res);
  const count=(sql)=>Number(db.prepare(sql).get().n);
  const homework=" FROM progress p JOIN users u ON u.id=p.user_id JOIN lessons l ON l.id=p.lesson_id JOIN courses c ON c.id=l.course_id JOIN enrollments e ON e.user_id=p.user_id AND e.course_id=l.course_id AND e.tier='guru' LEFT JOIN homework_reviews r ON r.user_id=p.user_id AND r.lesson_id=p.lesson_id WHERE p.homework_url IS NOT NULL AND length(p.homework_url)>0";
  const preferences=attentionPreferences(req.user);
  const items=[
   ['payment_review',count("SELECT COUNT(*) n FROM payment_attempts WHERE status='review_required'")],
   ['orders_pending',count("SELECT COUNT(*) n FROM orders WHERE status='pending' AND kind<>'mentorship'")],
   ['homework_pending',count('SELECT COUNT(*) n'+homework+' AND r.reviewed_at IS NULL')],
   ['homework_reviewed',count('SELECT COUNT(*) n'+homework+' AND r.reviewed_at IS NOT NULL AND COALESCE(r.approved,0)=0')],
   ['mentorship_new',count("SELECT COUNT(*) n FROM mentorships WHERE status='awaiting_payment'")],
   ['mentorship_paid',count("SELECT COUNT(*) n FROM mentorships WHERE status='paid'")],
   ['payment_cases',count("SELECT COUNT(*) n FROM payment_review_cases WHERE status IN ('open','reviewing')")],
   ['privacy_requests',count("SELECT COUNT(*) n FROM account_deletion_requests WHERE status IN ('pending','in_review')")],
   ['mail_failed',count("SELECT COUNT(*) n FROM mail_outbox WHERE status='failed'")],
   ['playback_risk',playbackRiskRows(db).length]
  ].map(([code,count])=>({code,count,enabled:preferences[preferenceFor(code)]!==false}));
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
 const directoryBase="WITH directory AS (SELECT u.id,u.name,u.email,u.instagram,u.email_verified_at,u.registered_at,(SELECT COUNT(*) FROM enrollments e WHERE e.user_id=u.id) AS courses,(SELECT c.title FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.user_id=u.id ORDER BY c.title LIMIT 1) AS course_title,(SELECT COUNT(*) FROM progress p WHERE p.user_id=u.id AND p.completed=1) AS completed,(SELECT MAX(day) FROM activity a WHERE a.user_id=u.id) AS last_activity,NULLIF(MAX(COALESCE((SELECT MAX(occurred_at) FROM security_audit sa WHERE sa.actor_user_id=u.id AND sa.action='auth.login' AND sa.outcome='success'),0),COALESCE((SELECT CAST(strftime('%s',MAX(day)) AS INTEGER)*1000 FROM activity a WHERE a.user_id=u.id),0)),0) AS last_active,(SELECT COUNT(*) FROM lessons l WHERE l.published=1 AND (EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=u.id AND e.course_id=l.course_id) OR EXISTS(SELECT 1 FROM lesson_access a WHERE a.user_id=u.id AND a.lesson_id=l.id))) AS accessible_total,(SELECT COUNT(*) FROM lessons l JOIN progress p ON p.lesson_id=l.id AND p.user_id=u.id AND p.completed=1 WHERE l.published=1 AND (EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=u.id AND e.course_id=l.course_id) OR EXISTS(SELECT 1 FROM lesson_access a WHERE a.user_id=u.id AND a.lesson_id=l.id))) AS accessible_completed FROM users u WHERE u.role='student')";
 const directoryRows=directoryBase+", rows AS (SELECT *,CASE WHEN accessible_total>0 THEN 100.0*accessible_completed/accessible_total END AS progress FROM directory)";
 const cutoff=()=>Date.now()-30*86400000;
 const coursePaymentExists="EXISTS(SELECT 1 FROM orders o WHERE o.user_id=e.user_id AND o.kind='course' AND o.item_id=e.course_id AND o.status IN ('pending','approved','paid'))";
 app.get('/api/admin/students',auth,admin,(req,res)=>{
  privateResponse(res);
  const q=String(req.query.q||'').trim().toLowerCase(),offset=Number(req.query.offset??0),course=Number(req.query.course||0),status=String(req.query.status||'all'),verified=String(req.query.verified||'all'),sort=String(req.query.sort||'recent'),exporting=req.query.export==='1';
  const orders={recent:'id DESC',name:'name COLLATE NOCASE,id',progress:'progress IS NULL,progress DESC,id DESC',activity:'last_active DESC,id DESC',oldest:'id ASC'};
  if(q.length>160||!Number.isSafeInteger(offset)||offset<0||offset>1000000||!Number.isSafeInteger(course)||course<0||!['all','active','inactive'].includes(status)||!['all','yes','no'].includes(verified)||!Object.hasOwn(orders,sort))return res.status(400).json({error:'Invalid student search'});
  const since=cutoff(),where=" WHERE (instr(lower(name),?)>0 OR instr(lower(email),?)>0 OR instr(lower(COALESCE(instagram,'')),?)>0 OR ?='') AND (?=0 OR EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=rows.id AND e.course_id=?))"+(status==='active'?' AND last_active>=?':status==='inactive'?' AND COALESCE(last_active,0)<?':'')+(verified==='yes'?' AND email_verified_at IS NOT NULL':verified==='no'?' AND email_verified_at IS NULL':'');
  const args=[q,q,q,q,course,course,...(status==='all'?[]:[since])];
  const total=db.prepare(directoryRows+' SELECT COUNT(*) n FROM rows'+where).get(...args).n;
  if(exporting&&total>5000)return res.status(400).json({error:'Narrow the filters to export at most 5000 students'});
  const students=db.prepare(directoryRows+' SELECT * FROM rows'+where+' ORDER BY '+orders[sort]+' LIMIT ? OFFSET ?').all(...args,exporting?5000:25,exporting?0:offset).map(s=>({...s,active:!!s.last_active&&s.last_active>=since}));
  const today=new Date(),month=Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),1);
  const metrics=db.prepare(directoryRows+' SELECT COUNT(*) AS total_students,COALESCE(SUM(CASE WHEN last_active>=? THEN 1 ELSE 0 END),0) AS active_students,COALESCE(SUM(CASE WHEN registered_at>=? THEN 1 ELSE 0 END),0) AS new_this_month,COUNT(registered_at) AS known_registration_dates,AVG(progress) AS average_progress FROM rows').get(since,month);
  res.json({students,total,offset,has_more:!exporting&&offset+students.length<total,metrics});
 });
 app.post('/api/admin/students',auth,admin,(req,res)=>{
  privateResponse(res);const b=req.body||{},name=typeof b.name==='string'?b.name.trim():'',email=typeof b.email==='string'?b.email.trim().toLowerCase():'';
  if(!name||name.length>80||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Enter a name and valid email'});
  if(!mail?.enabled||!mail.registrationOpen)return res.status(503).json({error:'Account invitations are unavailable until email delivery and registration are enabled'});
  if(db.prepare('SELECT 1 FROM users WHERE email=?').get(email))return res.status(409).json({error:'Email already registered'});
  const courseId=b.course_id??null;
  if(courseId!==null&&(!isId(courseId)||!db.prepare('SELECT 1 FROM courses WHERE id=? AND active=1').get(courseId)))return res.status(400).json({error:'Choose a published course'});
  try{
   const id=db.transaction(()=>{
    const result=db.prepare('INSERT INTO users(email,name,password_hash,registered_at) VALUES(?,?,?,?)').run(email,name,hashPassword(crypto.randomBytes(48).toString('hex')),Date.now());
    const id=Number(result.lastInsertRowid);
    if(!mail.invite({id,email,role:'student'},b.language))throw Error('Invitation could not be queued');
    if(courseId)db.prepare("INSERT INTO enrollments(user_id,course_id,tier,granted_at,manual_grant) VALUES(?,?,'self',?,1)").run(id,courseId,Date.now());
    return id;
   })();
   res.status(201).json({id,invitation_queued:true});
  }catch(error){res.status(409).json({error:'Invitation could not be queued. Check the email address and try again.'})}
 });
 app.patch('/api/admin/students/:id',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),name=typeof req.body?.name==='string'?req.body.name.trim():'';
  if(!isId(id)||!student.get(id))return res.status(404).json({error:'Student not found'});
  if(!name||name.length>80)return res.status(400).json({error:'Enter a valid name'});
  db.prepare("UPDATE users SET name=? WHERE id=? AND role='student'").run(name,id);res.json({ok:true});
 });
 app.get('/api/admin/students/:id',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),profile=isId(id)&&student.get(id);
  if(!profile)return res.status(404).json({error:'Student not found'});
  const stats=db.prepare(directoryRows+' SELECT * FROM rows WHERE id=?').get(id);
  const courses=db.prepare("SELECT c.id,c.title,c.active,e.tier,e.granted_at,(SELECT expires_at FROM guru_access_terms g WHERE g.user_id=e.user_id AND g.course_id=e.course_id AND e.tier='guru') AS guru_expires_at,CASE WHEN e.manual_grant=1 AND e.tier='self' AND NOT "+coursePaymentExists+" THEN 1 ELSE 0 END AS can_revoke,(SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.published=1) AS total,(SELECT COUNT(*) FROM progress p JOIN lessons l ON l.id=p.lesson_id WHERE p.user_id=e.user_id AND l.course_id=c.id AND l.published=1 AND p.completed=1) AS completed FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.user_id=? ORDER BY c.title").all(id);
  const lessons=db.prepare("SELECT l.id,l.title,c.title AS course,COALESCE(p.completed,0) AS completed FROM lesson_access a JOIN lessons l ON l.id=a.lesson_id JOIN courses c ON c.id=l.course_id LEFT JOIN progress p ON p.lesson_id=l.id AND p.user_id=a.user_id WHERE a.user_id=? ORDER BY l.id LIMIT 200").all(id);
  const orders=db.prepare("SELECT o.id,o.kind,o.item_id,o.plan,o.amount,o.status,o.created_at,CASE o.kind WHEN 'course' THEN (SELECT title FROM courses WHERE id=o.item_id) WHEN 'lesson' THEN (SELECT title FROM lessons WHERE id=o.item_id) WHEN 'bundle' THEN (SELECT title FROM bundles WHERE id=o.item_id) WHEN 'mentorship' THEN (SELECT package FROM mentorships WHERE id=o.item_id) END AS title FROM orders o WHERE o.user_id=? ORDER BY o.id DESC LIMIT 50").all(id);
  const certificates=db.prepare("SELECT course_title,serial,issued_at,revoked_at FROM certificates WHERE user_id=? ORDER BY id DESC LIMIT 50").all(id);
  const note=db.prepare('SELECT note,revision,created_at,updated_at FROM student_staff_notes WHERE user_id=?').get(id)||{note:'',revision:0,created_at:null,updated_at:null};
  const notes=db.prepare('SELECT id,note,revision,created_at,updated_at FROM student_private_notes WHERE user_id=? ORDER BY id DESC LIMIT 100').all(id);
  const sessions=db.prepare('SELECT COUNT(*) n FROM sessions WHERE user_id=? AND expires_at>?').get(id,Date.now()).n;
  const paid=db.prepare("SELECT currency,SUM(CASE WHEN currency='USD' THEN usd_cents ELSE uah_kopecks END) AS amount FROM payment_attempts WHERE user_id=? AND status='approved' AND currency IN ('USD','UAH') GROUP BY currency").all(id);
  const payments=db.prepare("SELECT id,currency,CASE WHEN currency='USD' THEN usd_cents ELSE uah_kopecks END AS amount,status,updated_at FROM payment_attempts WHERE user_id=? ORDER BY id DESC LIMIT 50").all(id);
  const events=[];
  const add=(at,kind,title)=>{const date=typeof at==='number'?at:Date.parse(String(at||'').replace(' ','T')+(String(at||'').includes('T')||String(at||'').length===10?'':'Z'));if(at&&Number.isFinite(date))events.push({at:date,kind,title:title||''})};
  add(profile.registered_at,'registration');
  for(const x of db.prepare("SELECT occurred_at FROM security_audit WHERE actor_user_id=? AND action='auth.login' AND outcome='success' ORDER BY id DESC LIMIT 50").all(id))add(x.occurred_at,'login');
  for(const x of db.prepare('SELECT day FROM activity WHERE user_id=? ORDER BY day DESC LIMIT 50').all(id))add(x.day,'learning');
  for(const x of db.prepare('SELECT p.completed_at,l.title FROM progress p JOIN lessons l ON l.id=p.lesson_id WHERE p.user_id=? AND p.completed=1 AND p.completed_at IS NOT NULL ORDER BY p.completed_at DESC LIMIT 50').all(id))add(x.completed_at,'completed',x.title);
  for(const x of courses)add(x.granted_at,'access',x.title);
  for(const x of payments)if(x.status==='approved')add(x.updated_at,'payment');
  events.sort((a,b)=>b.at-a.at);
  res.json({profile:{...profile,last_active:stats.last_active,active:!!stats.last_active&&stats.last_active>=cutoff()},stats,courses,lessons,orders,certificates,note,notes,sessions,paid,payments,events:events.slice(0,100)});
 });
 app.post('/api/admin/students/:id/courses/:course/revoke',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),cid=Number(req.params.course);
  if(!isId(id)||!isId(cid)||req.body?.confirm!==true)return res.status(400).json({error:'Confirm access removal'});
  const result=db.transaction(()=>{
   const eligible=db.prepare("SELECT 1 FROM enrollments e JOIN users u ON u.id=e.user_id WHERE e.user_id=? AND e.course_id=? AND u.role='student' AND e.manual_grant=1 AND e.tier='self' AND NOT "+coursePaymentExists).get(id,cid);
   if(!eligible)return false;
   return db.prepare('DELETE FROM enrollments WHERE user_id=? AND course_id=?').run(id,cid).changes===1;
  })();
  if(!result)return res.status(409).json({error:'Only verified manual, unpaid self-study access can be removed'});
  res.json({ok:true});
 });
 app.post('/api/admin/students/:id/notes',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),note=req.body?.note;
  if(!isId(id)||!student.get(id))return res.status(404).json({error:'Student not found'});
  if(typeof note!=='string'||!note.trim()||note.length>3000)return res.status(400).json({error:'Enter a note of up to 3000 characters'});
  const count=db.prepare('SELECT COUNT(*) n FROM student_private_notes WHERE user_id=?').get(id).n;
  if(count>=100)return res.status(409).json({error:'Maximum 100 notes per student'});
  const result=db.prepare('INSERT INTO student_private_notes(user_id,note) VALUES(?,?)').run(id,note.trim());res.status(201).json({id:Number(result.lastInsertRowid)});
 });
 const changeNote=(remove)=>(req,res)=>{
  privateResponse(res);const uid=Number(req.params.id),id=Number(req.params.noteId),revision=req.body?.expected_revision,note=req.body?.note;
  if(!isId(uid)||!student.get(uid)||!isId(id))return res.status(404).json({error:'Student or note not found'});
  if(!isId(revision)||(remove?req.body?.confirm!==true:typeof note!=='string'||!note.trim()||note.length>3000))return res.status(400).json({error:'Invalid note change'});
  const result=remove?db.prepare('DELETE FROM student_private_notes WHERE id=? AND user_id=? AND revision=?').run(id,uid,revision):db.prepare('UPDATE student_private_notes SET note=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND revision=?').run(note.trim(),id,uid,revision);
  if(!result.changes)return res.status(409).json({error:'Note changed or no longer exists. Reload the student.'});
  res.json({ok:true});
 };
 app.patch('/api/admin/students/:id/notes/:noteId',auth,admin,changeNote(false));
 app.post('/api/admin/students/:id/notes/:noteId/delete',auth,admin,changeNote(true));
 app.put('/api/admin/students/:id/note',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),note=req.body?.note,revision=req.body?.expected_revision;
  if(!isId(id)||!student.get(id))return res.status(404).json({error:'Student not found'});
  if(typeof note!=='string'||note.length>3000||!Number.isSafeInteger(revision)||revision<0)return res.status(400).json({error:'Invalid staff note'});
  const updated=db.transaction(()=>{
   const previous=db.prepare('SELECT revision FROM student_staff_notes WHERE user_id=?').get(id)?.revision||0;
   if(previous!==revision)return false;
   db.prepare("INSERT INTO student_staff_notes(user_id,note,revision,updated_by,created_at) VALUES(?,?,1,?,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET note=excluded.note,revision=student_staff_notes.revision+1,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP").run(id,note.trim(),req.user.id);
   return true;
  })();
  if(!updated)return res.status(409).json({error:'Note changed elsewhere. Reload the student before saving.'});
  res.json({ok:true,revision:revision+1,...db.prepare('SELECT created_at,updated_at FROM student_staff_notes WHERE user_id=?').get(id)});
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
