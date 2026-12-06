import crypto from 'node:crypto';
export function initStaff(db){
 db.exec("CREATE TABLE IF NOT EXISTS staff_assignments(user_id INTEGER PRIMARY KEY REFERENCES users(id),course_id INTEGER NOT NULL REFERENCES courses(id),role TEXT NOT NULL CHECK(role IN ('mentor','editor')),enabled INTEGER NOT NULL DEFAULT 1,updated_at INTEGER NOT NULL,updated_by INTEGER NOT NULL REFERENCES users(id))");
}
export function staffAssignment(db,uid){return db.prepare('SELECT course_id,role FROM staff_assignments WHERE user_id=? AND enabled=1').get(uid)||null}
export function staffMfaActive(db,uid){return !!db.prepare('SELECT 1 FROM admin_mfa WHERE user_id=?').get(uid)}
export function staffScope(db,uid,role,cid){const grant=staffAssignment(db,uid);return !!grant&&grant.role===role&&grant.course_id===cid&&staffMfaActive(db,uid)}
export function registerStaffRoutes(app,db,{auth,admin,verifyPassword,mail,cleanText}){
 const noStore=res=>res.setHeader('Cache-Control','private, no-store');
 const id=n=>Number.isSafeInteger(n)&&n>0;
 const ownerPassword=(req)=>typeof req.body?.password==='string'&&req.body.password.length<=128&&verifyPassword(req.body.password,db.prepare("SELECT password_hash FROM users WHERE id=? AND role='admin'").get(req.user.id)?.password_hash);
 const active=(req,res,next)=>{const assignment=staffAssignment(db,req.user.id);if(!assignment||req.user.role!=='student')return res.status(403).json({error:'No active staff assignment'});req.staff=assignment;next()};
 const secured=(req,res,next)=>staffMfaActive(db,req.user.id)?next():res.status(403).json({error:'Set up two-factor authentication before accessing staff work'});
 app.get('/api/admin/staff',auth,admin,(req,res)=>{
  noStore(res);res.json({assignments:db.prepare("SELECT s.user_id,u.name,u.email,s.role,s.course_id,c.title AS course,s.enabled,EXISTS(SELECT 1 FROM admin_mfa m WHERE m.user_id=s.user_id) AS mfa FROM staff_assignments s JOIN users u ON u.id=s.user_id JOIN courses c ON c.id=s.course_id ORDER BY s.updated_at DESC LIMIT 100").all(),courses:db.prepare('SELECT id,title FROM courses ORDER BY title').all()});
 });
 app.put('/api/admin/staff/:id',auth,admin,(req,res)=>{
  noStore(res);const uid=Number(req.params.id),b=req.body||{};
  if(!ownerPassword(req))return res.status(403).json({error:'Owner password required'});
  if(!id(uid)||!id(b.course_id)||!['mentor','editor'].includes(b.role)||typeof b.enabled!=='boolean'||b.confirm!==true)return res.status(400).json({error:'Invalid staff assignment'});
  const student=db.prepare("SELECT id,email_verified_at FROM users WHERE id=? AND role='student'").get(uid);
  if(!student||b.enabled&&!student.email_verified_at||!db.prepare('SELECT 1 FROM courses WHERE id=?').get(b.course_id))return res.status(409).json({error:'A verified student account and existing course are required'});
  db.transaction(()=>{
   db.prepare('INSERT INTO staff_assignments(user_id,course_id,role,enabled,updated_at,updated_by) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET course_id=excluded.course_id,role=excluded.role,enabled=excluded.enabled,updated_at=excluded.updated_at,updated_by=excluded.updated_by').run(uid,b.course_id,b.role,b.enabled?1:0,Date.now(),req.user.id);
   db.prepare('DELETE FROM sessions WHERE user_id=?').run(uid);
  })();
  res.json({ok:true});
 });
 app.get('/api/staff/work',auth,active,secured,(req,res)=>{
  noStore(res);const {course_id,role}=req.staff;
  const course=db.prepare('SELECT id,title FROM courses WHERE id=?').get(course_id);
  if(role==='editor')return res.json({role,course,lessons:db.prepare('SELECT id,title,category,kind,level,duration,sort_order FROM lessons WHERE course_id=? AND published=0 ORDER BY sort_order,id LIMIT 100').all(course_id)});
  const homework=db.prepare("SELECT p.user_id,p.lesson_id,u.name,l.title,p.homework_url,p.completed,r.feedback,r.reviewed_at,r.approved FROM progress p JOIN users u ON u.id=p.user_id JOIN lessons l ON l.id=p.lesson_id JOIN enrollments e ON e.user_id=p.user_id AND e.course_id=l.course_id AND e.tier='guru' LEFT JOIN homework_reviews r ON r.user_id=p.user_id AND r.lesson_id=p.lesson_id WHERE l.course_id=? AND l.published=1 AND p.completed=1 AND length(COALESCE(p.homework_url,''))>0 ORDER BY CASE WHEN r.feedback IS NULL THEN 0 ELSE 1 END,p.lesson_id,p.user_id LIMIT 100").all(course_id);
  res.json({role,course,homework:homework.map(r=>({...r,homework_url:r.homework_url.startsWith('/api/')?null:r.homework_url,private_attachment:r.homework_url.startsWith('/api/')}))});
 });
 app.put('/api/staff/lessons/:id',auth,active,secured,(req,res)=>{
  noStore(res);const lid=Number(req.params.id),b=req.body||{};
  if(req.staff.role!=='editor')return res.status(403).json({error:'Editor assignment required'});
  if(!id(lid)||typeof b.title!=='string'||!b.title.trim()||b.title.length>120||typeof b.expected_title!=='string'||!Number.isSafeInteger(b.duration)||b.duration<1||b.duration>600||!Number.isSafeInteger(b.expected_duration)||b.confirm!==true)return res.status(400).json({error:'Invalid draft edit'});
  const result=db.prepare('UPDATE lessons SET title=?,duration=? WHERE id=? AND course_id=? AND published=0 AND title=? AND duration=?').run(b.title.trim(),b.duration,lid,req.staff.course_id,b.expected_title,b.expected_duration);
  if(!result.changes)return res.status(409).json({error:'Draft changed, was published, or is outside your assignment'});res.json({ok:true});
 });
 app.post('/api/staff/homework/:uid/:lid/review',auth,active,secured,(req,res)=>{
  noStore(res);const uid=Number(req.params.uid),lid=Number(req.params.lid),b=req.body||{},feedback=cleanText(b.feedback,8000);
  if(req.staff.role!=='mentor')return res.status(403).json({error:'Mentor assignment required'});
  if(!id(uid)||!id(lid)||!feedback||b.confirm!==true)return res.status(400).json({error:'Feedback and confirmation required'});
  const eligible=db.prepare("SELECT u.email,p.homework_url FROM progress p JOIN users u ON u.id=p.user_id JOIN lessons l ON l.id=p.lesson_id JOIN enrollments e ON e.user_id=p.user_id AND e.course_id=l.course_id AND e.tier='guru' WHERE p.user_id=? AND p.lesson_id=? AND l.course_id=? AND l.published=1 AND p.completed=1 AND length(COALESCE(p.homework_url,''))>0").get(uid,lid,req.staff.course_id);
  if(!eligible||eligible.homework_url.startsWith('/api/'))return res.status(409).json({error:'Eligible linked homework not found; private attachments require owner review'});
  if(typeof b.expected_homework_url!=='string'||b.expected_homework_url!==eligible.homework_url)return res.status(409).json({error:'Homework changed. Reload before reviewing.'});
  const saved=db.prepare("INSERT OR IGNORE INTO homework_reviews(user_id,lesson_id,feedback) VALUES(?,?,?)").run(uid,lid,feedback);
  if(!saved.changes)return res.status(409).json({error:'Already reviewed; ask the owner to revise existing feedback'});
  mail.notify(eligible.email,'staff:feedback:'+uid+':'+lid+':'+crypto.createHash('sha256').update(feedback).digest('hex'),'Legwork · Your homework was reviewed','Open your account to read your teacher’s feedback.');
  res.json({ok:true});
 });
}
