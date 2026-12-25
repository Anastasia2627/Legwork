import crypto from 'node:crypto';
import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';

const fonts={
 latin:path.join(process.cwd(),'node_modules/@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff'),
 cyrillic:path.join(process.cwd(),'node_modules/@fontsource/noto-sans/files/noto-sans-cyrillic-400-normal.woff')
};
const positive=x=>Number.isSafeInteger(Number(x))&&Number(x)>0;
const serialOk=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
const timestamp=()=>new Date().toISOString();
const clean=(value,max=120)=>String(value??'').replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').trim().slice(0,max);

function renderPdf(record,url){
 if(!fs.existsSync(fonts.latin)||!fs.existsSync(fonts.cyrillic))throw Error('Noto Sans font dependencies missing');
 return new Promise((resolve,reject)=>{
  const doc=new PDFDocument({size:'A4',layout:'landscape',margin:0,compress:true,info:{Title:'Legwork Certificate of Completion',Author:'Legwork Online School'}});
  const buffers=[];doc.on('data',b=>buffers.push(b));doc.on('end',()=>resolve(Buffer.concat(buffers)));doc.on('error',reject);
  const w=841.89,h=595.28,red='#CF003C',ink='#202124',muted='#62646B',border='#E5E5E8';
  doc.rect(0,0,w,h).fill('#FFFFFF');doc.rect(24,24,w-48,h-48).lineWidth(.9).stroke(ink);
  // Original SY vector logo (logo LW black.svg); no external asset fetch in PDF rendering.
  doc.save().translate(52,48).scale(0.29);
  doc.path("M59.6165 0.111229C76.0888 -0.244056 93.0665 0.398709 109.599 0.028879C112.437 3.82835 115.302 8.30245 117.946 12.2863C122.033 18.4252 126.05 24.6098 129.998 30.8396C129.771 30.833 129.543 30.8287 129.316 30.8272L82.0747 30.8204L68.3087 30.8103C61.2607 30.8092 56.5477 30.1598 50.9487 35.3843C42.7297 43.0534 46.9946 55.9151 57.0217 59.0934C61.2633 60.4378 69.564 59.8987 74.224 59.8953L104.33 59.9105C122.501 59.9129 139.248 57.9219 153.638 72.0894C176.816 94.9119 164.63 139.274 133.143 146.88C125.521 148.721 114.164 148.039 106.03 148.039L70.2735 148.043L0.0908052 148.021C0.0965805 138.096 -0.164801 127.176 0.174013 117.343C6.84699 117.481 13.9905 117.362 20.6894 117.365L62.1238 117.361L96.915 117.35C103.527 117.359 110.133 117.335 116.816 117.354C124.677 117.376 130.712 112.444 130.681 104.294C130.664 99.8403 126.637 94.2794 122.207 93.2362C117.356 92.0938 110.94 92.6012 105.813 92.6091L74.1226 92.5978C65.0514 92.6005 53.5022 93.2946 44.9961 91.149C38.1828 89.3591 31.9126 85.9244 26.7363 81.1461C17.4884 72.6753 12.024 60.8499 11.566 48.3174C10.6835 23.8903 30.0851 3.09703 53.8759 0.506514C55.8401 0.292616 57.6478 0.180104 59.6165 0.111229Z").fill("#0B0B0B");
  doc.path("M151.993 0.110779L154.244 0.0162354C156.608 3.60844 159.203 7.31957 161.667 10.8502C170.349 23.2843 178.547 36.4236 187.467 48.6472C188.962 47.0293 193.873 39.6445 195.443 37.3814L213.06 11.953C215.635 8.28019 218.675 3.42534 221.479 0.110779C235.919 0.182221 251.055 0.349061 265.456 0.127891L227.34 54.5012C223.025 60.6251 218.795 66.8085 214.651 73.05C212.57 76.2403 209.757 80.5334 208.149 83.9648C206.598 87.2755 205.387 92.8227 204.491 96.523C201.499 109.532 197.98 122.602 195.09 135.654C194.181 139.751 192.904 143.969 192.19 148.077C178.115 147.861 163.536 148.018 149.43 148.038C166.377 134.017 176.883 106.242 169.696 85.125C168.026 80.2124 164.097 74.3144 161.252 69.923L151.589 55.1675L115.103 0.185856L151.993 0.110779Z").fill("#CD012A");
  doc.restore();
  // Vector medallion shares the octagon and inner ring of the achievements system.
  doc.save().translate(w-120,86);
  doc.polygon([-13,-36],[13,-36],[36,-13],[36,13],[13,36],[-13,36],[-36,13],[-36,-13]).lineWidth(.8).fillAndStroke('#FCE9EF',red);
  doc.polygon([-11,-31],[11,-31],[31,-11],[31,11],[11,31],[-11,31],[-31,11],[-31,-11]).lineWidth(.5).stroke(red);
  doc.circle(0,0,24).lineWidth(.7).stroke(red);
  doc.moveTo(-11,-9).lineTo(11,-9).lineTo(11,2).quadraticCurveTo(0,23,-11,2).closePath().lineWidth(1.6).stroke(red);
  doc.moveTo(-11,-6).lineTo(-17,-6).quadraticCurveTo(-18,7,-10,7).moveTo(11,-6).lineTo(17,-6).quadraticCurveTo(18,7,10,7).moveTo(0,15).lineTo(0,20).moveTo(-7,20).lineTo(7,20).stroke(red);doc.restore();
  doc.font('Helvetica').fontSize(10).fillColor(red).text(record.tier==='self'?'LEGWORK  /  INDEPENDENT PROGRAM':'LEGWORK  /  GURU PROGRAM',58,132,{width:w-116,align:'center',characterSpacing:2});
  doc.font('Helvetica-Bold').fontSize(35).fillColor(ink).text('Certificate of Completion',58,157,{width:w-116,align:'center'});
  doc.font('Helvetica').fontSize(11).fillColor(muted).text('This confirms that',60,222,{width:w-120,align:'center'});
  function centeredUnicode(value,y,size){
   const chunks=[];for(const ch of [...clean(value,120)]){const script=/[\u0400-\u052f]/u.test(ch)?'cyrillic':'latin';const last=chunks[chunks.length-1];if(last&&last.script===script)last.text+=ch;else chunks.push({script,text:ch})}
   const width=()=>chunks.reduce((sum,chunk)=>{doc.font(fonts[chunk.script]).fontSize(size);return sum+doc.widthOfString(chunk.text)},0);
   while(size>8&&width()>690)size-=.5;
   let x=(w-width())/2;
   for(const chunk of chunks){doc.font(fonts[chunk.script]).fontSize(size).fillColor(ink).text(chunk.text,x,y,{lineBreak:false});x+=doc.widthOfString(chunk.text)}
  }
  centeredUnicode(record.student_name,251,36);
  doc.font('Helvetica').fontSize(11).fillColor(muted).text('has successfully completed the course',60,324,{width:w-120,align:'center'});
  centeredUnicode(record.course_title,350,23);
  doc.font('Helvetica').fontSize(11).fillColor(red).text(record.tier==='self'?'Independent program':'Guru program',60,392,{width:w-120,align:'center'});
  doc.moveTo(52,430).lineTo(w-52,430).strokeColor(border).lineWidth(1).stroke();
  doc.font('Helvetica-Bold').fontSize(9).fillColor(muted).text('ISSUED',52,448);
  doc.font('Helvetica').fontSize(11).fillColor(ink).text(record.issued_at.slice(0,10),52,465);
  doc.font('Helvetica-Bold').fontSize(9).fillColor(muted).text('INSTRUCTOR',216,448);
  doc.font('Helvetica').fontSize(11).fillColor(ink).text('Svitlana Yurchak',216,465);
  doc.font('Helvetica-Bold').fontSize(9).fillColor(muted).text('CERTIFICATE ID',480,448);
  doc.font('Helvetica').fontSize(10).fillColor(ink).text(record.serial,480,465);
  doc.font('Helvetica').fontSize(8).fillColor(muted).text('Issued by Legwork Online School. Course completion, not professional accreditation.',52,513,{width:w-104,align:'center'});
  doc.font('Helvetica').fontSize(8).fillColor(red).text(clean(url,220),52,534,{width:w-104,align:'center',link:url,underline:true});
  doc.end();
 });
}

export function registerCertificateRoutes(app,db,{auth,admin,mail}){
 const addColumn=(table,column,definition)=>{if(!db.pragma('table_info('+table+')').some(x=>x.name===column))db.exec('ALTER TABLE '+table+' ADD COLUMN '+column+' '+definition)};
 addColumn('homework_reviews','approved','INTEGER NOT NULL DEFAULT 0');
 addColumn('homework_reviews','approved_at','TEXT');
 addColumn('homework_reviews','approved_by','INTEGER REFERENCES users(id)');
 db.exec('CREATE TABLE IF NOT EXISTS certificates(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),course_id INTEGER NOT NULL REFERENCES courses(id),serial TEXT NOT NULL UNIQUE,student_name TEXT NOT NULL,course_title TEXT NOT NULL,issued_at TEXT NOT NULL,issued_by INTEGER NOT NULL REFERENCES users(id),revoked_at TEXT,revoked_by INTEGER REFERENCES users(id),revoke_reason TEXT,UNIQUE(user_id,course_id))');
 addColumn('certificates','tier',"TEXT NOT NULL DEFAULT 'guru'");
 const enroll=db.prepare("SELECT e.user_id,e.course_id,e.tier,u.name,c.title FROM enrollments e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id WHERE e.user_id=? AND e.course_id=? AND e.tier IN ('guru','self')");
 const reqs=db.prepare("SELECT l.id,l.title,CASE WHEN p.completed=1 THEN 1 ELSE 0 END completed,CASE WHEN LENGTH(COALESCE(p.homework_url,''))>0 THEN 1 ELSE 0 END submitted,CASE WHEN r.approved=1 AND LENGTH(COALESCE(r.feedback,''))>0 THEN 1 ELSE 0 END approved FROM lessons l LEFT JOIN progress p ON p.lesson_id=l.id AND p.user_id=? LEFT JOIN homework_reviews r ON r.lesson_id=l.id AND r.user_id=? WHERE l.course_id=? AND l.published=1 ORDER BY l.sort_order,l.id");
 const eligibility=(uid,cid)=>{
  const e=enroll.get(uid,cid);if(!e)return null;
  const rows=reqs.all(uid,uid,cid),total=rows.length,completed=rows.filter(x=>x.completed===1).length,
    submitted=rows.filter(x=>x.submitted===1).length,approved=rows.filter(x=>x.completed===1&&x.submitted===1&&x.approved===1).length;
  return {user_id:uid,course_id:cid,student_name:e.name,course_title:e.title,tier:e.tier,total,completed,submitted,approved,eligible:total>0&&completed===total&&(e.tier==='self'||(submitted===total&&approved===total))};
 };
 const current=db.prepare('SELECT id,user_id,course_id,serial,student_name,course_title,issued_at,revoked_at,tier FROM certificates WHERE user_id=? AND course_id=?');
 app.get('/api/account/certificates',auth,(req,res)=>{
  const c=db.prepare("SELECT course_id FROM enrollments WHERE user_id=? AND tier IN ('guru','self')").all(req.user.id);
  res.setHeader('Cache-Control','private, no-store');
  res.json({certificates:c.map(row=>({...eligibility(req.user.id,row.course_id),certificate:current.get(req.user.id,row.course_id)||null}))});
 });
 app.get('/api/admin/certificates',auth,admin,(req,res)=>{
  const c=db.prepare("SELECT user_id,course_id FROM enrollments WHERE tier IN ('guru','self') ORDER BY course_id,user_id LIMIT 300").all();
  const issued=db.prepare('SELECT id,user_id,course_id,serial,student_name,course_title,issued_at,revoked_at,tier FROM certificates ORDER BY id DESC LIMIT 300').all();
  const metrics=db.prepare("SELECT SUM(CASE WHEN revoked_at IS NULL THEN 1 ELSE 0 END) issued,SUM(CASE WHEN revoked_at IS NOT NULL THEN 1 ELSE 0 END) revoked FROM certificates").get();
  const ready=db.prepare("SELECT COUNT(*) n FROM enrollments e WHERE e.tier IN ('guru','self') AND NOT EXISTS(SELECT 1 FROM certificates c WHERE c.user_id=e.user_id AND c.course_id=e.course_id) AND EXISTS(SELECT 1 FROM lessons l WHERE l.course_id=e.course_id AND l.published=1) AND NOT EXISTS(SELECT 1 FROM lessons l LEFT JOIN progress p ON p.user_id=e.user_id AND p.lesson_id=l.id LEFT JOIN homework_reviews r ON r.user_id=e.user_id AND r.lesson_id=l.id WHERE l.course_id=e.course_id AND l.published=1 AND (COALESCE(p.completed,0)<>1 OR (e.tier='guru' AND (LENGTH(COALESCE(p.homework_url,''))=0 OR COALESCE(r.approved,0)<>1 OR LENGTH(COALESCE(r.feedback,''))=0))))").get().n;
  res.setHeader('Cache-Control','private, no-store');
  res.json({courses:c.map(row=>({...eligibility(row.user_id,row.course_id),certificate:current.get(row.user_id,row.course_id)||null})),issued,metrics:{issued:metrics.issued||0,revoked:metrics.revoked||0,ready},limited:c.length===300||issued.length===300});
 });
 app.get('/api/admin/certificates/requirements/:userId/:courseId',auth,admin,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');const uid=Number(req.params.userId),cid=Number(req.params.courseId);
  if(!positive(uid)||!positive(cid))return res.status(400).json({error:'Invalid student or course'});
  const status=eligibility(uid,cid);if(!status)return res.status(404).json({error:'Course enrollment not found'});
  res.json({status,requirements:reqs.all(uid,uid,cid),certificate:current.get(uid,cid)||null});
 });
 app.post('/api/admin/homework/:userId/:lessonId/approve',auth,admin,(req,res)=>{
  const uid=Number(req.params.userId),lid=Number(req.params.lessonId);
  if(!positive(uid)||!positive(lid)||typeof req.body?.approved!=='boolean')return res.status(400).json({error:'Invalid approval request'});
  const lesson=db.prepare('SELECT course_id FROM lessons WHERE id=? AND published=1').get(lid);
  if(!lesson||enroll.get(uid,lesson.course_id)?.tier!=='guru')return res.status(404).json({error:'Guru homework not found'});
  const work=db.prepare('SELECT p.completed,p.homework_url,r.feedback FROM progress p JOIN homework_reviews r ON r.user_id=p.user_id AND r.lesson_id=p.lesson_id WHERE p.user_id=? AND p.lesson_id=?').get(uid,lid);
  if(!work?.completed||!work.homework_url||!work.feedback)return res.status(409).json({error:'Homework must be completed, submitted and reviewed before approval'});
  db.prepare('UPDATE homework_reviews SET approved=?,approved_at=?,approved_by=? WHERE user_id=? AND lesson_id=?').run(req.body.approved?1:0,req.body.approved?timestamp():null,req.body.approved?req.user.id:null,uid,lid);
  res.json({ok:true,approved:req.body.approved});
 });
 app.post('/api/admin/certificates/issue',auth,admin,(req,res)=>{
  const uid=Number(req.body?.user_id),cid=Number(req.body?.course_id);
  if(!positive(uid)||!positive(cid))return res.status(400).json({error:'Invalid student or course'});
  let result;
  try{
   result=db.transaction(()=>{
    const status=eligibility(uid,cid);
    if(!status)return {code:404,error:'Course enrollment not found'};
    const previous=current.get(uid,cid);
    if(previous)return {code:409,error:previous.revoked_at?'Certificate revoked; contact support':'Certificate already issued'};
    if(!status.eligible)return {code:409,error:status.tier==='self'?'Complete every published lesson before issuance':'Requirements incomplete: '+status.approved+'/'+status.total+' lessons approved'};
    const serial=crypto.randomUUID(),issuedAt=timestamp();
    const inserted=db.prepare('INSERT INTO certificates(user_id,course_id,serial,student_name,course_title,issued_at,issued_by,tier) VALUES(?,?,?,?,?,?,?,?)').run(uid,cid,serial,clean(status.student_name,80),clean(status.course_title,120),issuedAt,req.user.id,status.tier);
    return {certificate:{id:Number(inserted.lastInsertRowid),serial,student_name:status.student_name,course_title:status.course_title,tier:status.tier,issued_at:issuedAt}};
   })();
  }catch{return res.status(409).json({error:'Certificate already issued or database conflict'})}
  if(result.code)return res.status(result.code).json({error:result.error});
  const email=db.prepare('SELECT email FROM users WHERE id=?').get(uid)?.email;
  if(email&&mail)mail.notify(email,'certificate:issued:'+result.certificate.serial,'Legwork · Your certificate is ready','Your course completion certificate is ready. Open Achievements in your account to download it.');
  res.status(201).json({certificate:result.certificate});
 });
 app.post('/api/admin/certificates/:serial/revoke',auth,admin,(req,res)=>{
  if(!serialOk(req.params.serial))return res.status(400).json({error:'Invalid certificate'});
  const reason=typeof req.body?.reason==='string'?clean(req.body.reason,250):'';
  if(reason.length<8)return res.status(400).json({error:'Provide a reason of at least 8 characters'});
  const r=db.prepare('UPDATE certificates SET revoked_at=?,revoked_by=?,revoke_reason=? WHERE serial=? AND revoked_at IS NULL').run(timestamp(),req.user.id,reason,req.params.serial);
  if(!r.changes)return res.status(409).json({error:'Certificate not found or already revoked'});
  res.json({ok:true});
 });
 app.get('/api/certificates/verify/:serial',(req,res)=>{
  if(!serialOk(req.params.serial))return res.status(400).json({error:'Invalid certificate'});
  const c=db.prepare('SELECT serial,student_name,course_title,issued_at,revoked_at,tier FROM certificates WHERE serial=?').get(req.params.serial);
  res.setHeader('Cache-Control','no-store');if(!c)return res.status(404).json({valid:false,error:'Certificate not found'});
  res.json({serial:c.serial,student_name:c.student_name,course_title:c.course_title,issued_at:c.issued_at,tier:c.tier,valid:!c.revoked_at});
 });
 app.get('/api/certificates/:serial/pdf',auth,async(req,res)=>{
  if(!serialOk(req.params.serial))return res.status(400).json({error:'Invalid certificate'});
  const c=db.prepare('SELECT * FROM certificates WHERE serial=?').get(req.params.serial);
  if(!c)return res.status(404).json({error:'Certificate not found'});
  if(c.user_id!==req.user.id&&req.user.role!=='admin')return res.status(403).json({error:'Forbidden'});
  if(c.revoked_at)return res.status(410).json({error:'Certificate was revoked'});
  let origin=process.env.SITE_ORIGIN||'http://localhost:3000';try{origin=new URL(origin).origin}catch{origin='http://localhost:3000'}
  try{
   const pdf=await renderPdf(c,origin+'/#/verify-certificate/'+encodeURIComponent(c.serial));
   res.setHeader('Content-Type','application/pdf');res.setHeader('Cache-Control','private, no-store');
   res.setHeader('X-Content-Type-Options','nosniff');
   res.setHeader('Content-Disposition',(req.query.preview==='1'?'inline':'attachment')+'; filename="legwork-certificate-'+c.serial+'.pdf"');
   res.send(pdf);
  }catch(e){console.error('Certificate render failed:',e.message);res.status(500).json({error:'Could not generate certificate'})}
 });
}
