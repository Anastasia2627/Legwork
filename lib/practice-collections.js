// Account-owned collection metadata only; never grants learning access.
export function registerPracticeCollections(app,db,auth){
 db.exec(`CREATE TABLE IF NOT EXISTS practice_collections(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,revision INTEGER NOT NULL,body TEXT NOT NULL)`);
 const get=db.prepare('SELECT revision,body FROM practice_collections WHERE user_id=?');
 const put=db.prepare('INSERT INTO practice_collections(user_id,revision,body) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET revision=excluded.revision,body=excluded.body');
 const read=id=>{const row=get.get(id);return row?{revision:row.revision,collections:JSON.parse(row.body)}:{revision:0,collections:[]}};
 const valid=rows=>Array.isArray(rows)&&rows.length<=20&&new Set(rows.map(r=>r?.id)).size===rows.length&&rows.every(r=>Number.isSafeInteger(r?.id)&&r.id>0&&typeof r.name==='string'&&r.name.trim().length>0&&r.name.length<=60&&Array.isArray(r.lessons)&&r.lessons.length<=50&&new Set(r.lessons).size===r.lessons.length&&r.lessons.every(id=>Number.isSafeInteger(id)&&id>0));
 const write=db.transaction((id,revision,collections)=>{const previous=read(id);if(previous.revision!==revision)return {...previous,conflict:true};const next={revision:revision+1,collections:collections.map(r=>({id:r.id,name:r.name.trim(),lessons:r.lessons}))};put.run(id,next.revision,JSON.stringify(next.collections));return next});
 app.post('/api/account/practice-collections',auth,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  const {owner,revision,collections}=req.body||{};
  if(owner!==req.user.id)return res.status(403).json({error:'Account changed'});
  if(revision===undefined&&collections===undefined)return res.json(read(owner));
  if(!Number.isSafeInteger(revision)||revision<0||!valid(collections))return res.status(400).json({error:'Invalid collections'});
  res.json(write(owner,revision,collections));
 });
}
