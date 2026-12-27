// Store only lesson IDs. Publication and video readiness are rechecked on each read.
export function registerLessonLinks(app,db,{auth,admin,publicLessons}){
 db.exec(`
  CREATE TABLE IF NOT EXISTS lesson_prerequisites(
   lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
   position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 3),
   target_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
   PRIMARY KEY(lesson_id,position), UNIQUE(lesson_id,target_id),
   CHECK(lesson_id<>target_id)
  );
  CREATE TABLE IF NOT EXISTS school_demo(
   singleton INTEGER PRIMARY KEY CHECK(singleton=1),
   lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE
  );
 `);
 const demo=db.prepare('SELECT lesson_id FROM school_demo WHERE singleton=1');
 const links=db.prepare('SELECT lesson_id,target_id FROM lesson_prerequisites ORDER BY lesson_id,position');
 const eligible=row=>row.playback_ready===true&&row.sale_paused!==1;
 const available=()=>publicLessons().filter(eligible);
 function settings(id){
  const options=available();
  return {
   options:options.map(({id,title,free})=>({id,title,free})),
   demo_id:demo.get()?.lesson_id??null,
   prerequisite_ids:links.all().filter(link=>link.lesson_id===id).map(link=>link.target_id)
  };
 }
 const path='/api/admin/lessons/:id/links';
 function identify(req,res,next){
  const id=Number(req.params.id);
  if(!Number.isSafeInteger(id)||id<1||!db.prepare('SELECT 1 FROM lessons WHERE id=?').get(id)){
   return res.status(404).json({error:'Lesson not found'});
  }
  res.setHeader('Cache-Control','private, no-store');
  next();
 }
 app.get(path,auth,admin,identify,(req,res)=>res.json(settings(Number(req.params.id))));
 app.put(path,auth,admin,identify,(req,res)=>{
  const id=Number(req.params.id),{prerequisite_ids:ids,demo_id:featured,previous}=req.body||{};
  const current=settings(id);
  if(previous?.demo_id!==current.demo_id||JSON.stringify(previous?.prerequisite_ids)!==JSON.stringify(current.prerequisite_ids)){
   return res.status(409).json({error:'Lesson links changed. Reload before saving.'});
  }
  const choices=new Map(current.options.map(row=>[row.id,row]));
  if(!Array.isArray(ids)||ids.length>3||ids.includes(id)||new Set(ids).size!==ids.length||ids.some(target=>!choices.has(target))){
   return res.status(400).json({error:'Choose up to three different available lessons'});
  }
  if(featured!==null&&!choices.get(featured)?.free){
   return res.status(400).json({error:'Choose a published, playable free lesson'});
  }
  db.transaction(()=>{
   db.prepare('DELETE FROM lesson_prerequisites WHERE lesson_id=?').run(id);
   const add=db.prepare('INSERT INTO lesson_prerequisites(lesson_id,position,target_id) VALUES(?,?,?)');
   ids.forEach((target,index)=>add.run(id,index+1,target));
   if(featured!==current.demo_id){
    db.prepare('DELETE FROM school_demo WHERE singleton=1').run();
    if(featured!==null)db.prepare('INSERT INTO school_demo(singleton,lesson_id) VALUES(1,?)').run(featured);
   }
  })();
  res.json({ok:true,demo_id:featured,prerequisite_ids:ids});
 });

 return rows=>{
  const byId=new Map(rows.map(row=>[row.id,row]));
  const chosen=byId.get(demo.get()?.lesson_id);
  if(chosen?.free&&eligible(chosen))chosen.featured_demo=true;
  for(const {lesson_id,target_id} of links.all()){
   const row=byId.get(lesson_id),target=byId.get(target_id);
   if(row&&target&&eligible(target))(row.prerequisite_ids??=[]).push(target_id);
  }
  return rows;
 };
}
