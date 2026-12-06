const keys=new Set(['faq-home','faq-course','faq-shop','faq-mentorship','privacy','terms','refunds']);
const locales=new Set(['en','es']);
const valid=(key,lang)=>keys.has(key)&&locales.has(lang);
export function documentValue(key,input){
 const clean=(v,max)=>{if(typeof v!=='string'||v.length>max||/[<>\u0000]/.test(v)||!v.trim())throw Error('Use non-empty plain text within the field limit');return v.trim()};
 if(key.startsWith('faq-')){
  if(!Array.isArray(input)||input.length<1||input.length>15||input.some(row=>!Array.isArray(row)||row.length!==2))throw Error('Add 1–15 question and answer pairs');
  return input.map(([q,a])=>[clean(q,180),clean(a,1600)]);
 }
 return clean(input,20000);
}
export function initSiteDocuments(db){
 db.exec("CREATE TABLE IF NOT EXISTS site_documents(key TEXT NOT NULL,lang TEXT NOT NULL,content_json TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1,published INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_by INTEGER NOT NULL REFERENCES users(id),PRIMARY KEY(key,lang))");
}
export function publicSiteDocuments(db){
 const result={};
 for(const r of db.prepare('SELECT key,lang,content_json FROM site_documents WHERE published=1').all()){
  if(!valid(r.key,r.lang))continue;
  try{(result[r.key]??={})[r.lang]=documentValue(r.key,JSON.parse(r.content_json))}catch{}
 }
 return result;
}
export function registerSiteDocumentRoutes(app,db,{auth,admin}){
 initSiteDocuments(db);
 const privateResponse=res=>res.setHeader('Cache-Control','private, no-store');
 app.get('/api/admin/site-documents',auth,admin,(req,res)=>{
  privateResponse(res);
  res.json({documents:db.prepare('SELECT key,lang,content_json,revision,published,updated_at FROM site_documents').all().map(({content_json,...r})=>({...r,content:JSON.parse(content_json)}))});
 });
 app.put('/api/admin/site-documents/:key/:lang',auth,admin,(req,res)=>{
  privateResponse(res);const {key,lang}=req.params,b=req.body||{};
  if(!valid(key,lang))return res.status(404).json({error:'Unknown page or language'});
  if(!Number.isSafeInteger(b.expected_revision)||b.expected_revision<0||typeof b.published!=='boolean'||b.published&&b.confirm_publish!==true)return res.status(400).json({error:'Invalid revision or publication confirmation'});
  let content;
  try{content=documentValue(key,b.content)}catch(e){return res.status(400).json({error:e.message})}
  const revision=db.transaction(()=>{
   const prior=db.prepare('SELECT revision FROM site_documents WHERE key=? AND lang=?').get(key,lang)?.revision||0;
   if(prior!==b.expected_revision)return null;
   db.prepare("INSERT INTO site_documents(key,lang,content_json,revision,published,updated_by) VALUES(?,?,?,1,?,?) ON CONFLICT(key,lang) DO UPDATE SET content_json=excluded.content_json,revision=site_documents.revision+1,published=excluded.published,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP").run(key,lang,JSON.stringify(content),b.published?1:0,req.user.id);
   return prior+1;
  })();
  if(revision===null)return res.status(409).json({error:'Page changed elsewhere. Reload before saving.'});
  res.json({ok:true,revision});
 });
}
