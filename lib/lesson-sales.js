// Pausing sales must not change published curriculum, entitlements or paid records.
export function initLessonSales(db){
 if(!db.pragma('table_info(lessons)').some(c=>c.name==='sale_paused'))
  db.exec('ALTER TABLE lessons ADD COLUMN sale_paused INTEGER NOT NULL DEFAULT 0 CHECK(sale_paused IN (0,1))');
}
export function registerLessonSales(app,db,{auth,admin}){
 const lesson=db.prepare('SELECT l.published,l.free,l.sale_paused,c.active FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=?');
 const pending=db.prepare(`SELECT COUNT(*) n FROM orders o
 WHERE (o.status='pending' OR EXISTS (
  SELECT 1 FROM payment_attempt_orders po JOIN payment_attempts pa ON pa.id=po.attempt_id
  WHERE po.order_id=o.id AND pa.status IN ('pending','review_required')
 )) AND ((o.kind='lesson' AND o.item_id=?) OR (o.kind='bundle' AND EXISTS(
  SELECT 1 FROM bundle_lessons bl WHERE bl.bundle_id=o.item_id AND bl.lesson_id=?
 )))`);
 const change=db.prepare('UPDATE lessons SET sale_paused=? WHERE id=?');
 const apply=db.transaction((id,paused)=>{
  const row=lesson.get(id);
  if(!row)return {status:404,error:'Lesson not found'};
  if(row.published!==1)return {status:409,error:'Publish the lesson before changing sales'};
  if(paused&&row.free===1)return {status:409,error:'Free previews are managed separately'};
  if(row.sale_paused===paused)return {status:200,sale_paused:paused};
  if(paused){
   const count=pending.get(id,id).n;
   if(count)return {status:409,error:'Resolve pending orders and payment reviews before pausing lesson sales.',pending_orders:Number(count)};
  }
  change.run(paused,id);
  return {status:200,sale_paused:paused};
 });
 for(const [suffix,paused] of [['pause-sale',1],['restore-sale',0]]){
  app.post('/api/admin/lessons/:id/'+suffix,auth,admin,(req,res)=>{
   const id=Number(req.params.id);
   if(!Number.isSafeInteger(id)||id<1||req.body?.confirm!==true)
    return res.status(400).json({error:'Valid lesson and explicit confirmation required'});
   const {status,...body}=apply(id,paused);
   res.status(status).json(body);
  });
 }
}
