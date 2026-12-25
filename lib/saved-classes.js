export function registerSavedClasses(app,db,auth){
 db.exec(`CREATE TABLE IF NOT EXISTS saved_classes(
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
 saved_at INTEGER NOT NULL,PRIMARY KEY(user_id,lesson_id))`);
 const list=db.prepare('SELECT lesson_id FROM saved_classes WHERE user_id=? ORDER BY saved_at DESC, rowid DESC');
 const add=db.prepare(`INSERT OR IGNORE INTO saved_classes(user_id,lesson_id,saved_at)
 SELECT ?,l.id,? FROM lessons l JOIN courses c ON c.id=l.course_id
 WHERE l.id=? AND l.published=1 AND c.active=1`);
 const remove=db.prepare('DELETE FROM saved_classes WHERE user_id=? AND lesson_id=?');
 const sync=db.transaction((uid,changes)=>{
  for(const [id,saved] of changes){
   if(saved)add.run(uid,Date.now(),id);
   else remove.run(uid,id);
  }
  return list.all(uid).map(r=>r.lesson_id);
 });
 app.post('/api/account/saved-classes',auth,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  const {owner,changes}=req.body||{};
  if(owner!==req.user.id)return res.status(403).json({error:'Account changed'});
  if(!Array.isArray(changes)||changes.length>200||changes.some(x=>!Array.isArray(x)||x.length!==2||!Number.isSafeInteger(x[0])||x[0]<1||typeof x[1]!=='boolean'))
   return res.status(400).json({error:'Invalid saved classes'});
  res.json({ids:sync(req.user.id,changes)});
 });
}
