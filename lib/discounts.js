import crypto from 'node:crypto';
const validCode=s=>typeof s==='string'&&/^[A-Z0-9_-]{3,40}$/.test(s);
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const normalize=s=>typeof s==='string'?s.trim().toUpperCase():'';
export function discountedItems(rows,coupon){
 let targets=[];
 try{targets=JSON.parse(coupon.product_keys||'[]')}catch{throw Error('Invalid promo configuration')}
 if(!Array.isArray(targets))throw Error('Invalid promo configuration');
 const eligible=rows.filter(r=>(coupon.scope==='all'||r.kind===coupon.scope)&&(!targets.length||targets.includes(r.kind+':'+r.id))&&r.amount>1);
 if((coupon.minimum_amount||0)>rows.reduce((sum,r)=>sum+r.amount,0))throw Error('Minimum order value not reached');
 if(!eligible.length)throw Error('No eligible items for this promo code');
 return rows.map(r=>{
  const d=eligible.includes(r)?Math.min(r.amount-1,coupon.kind==='percent'?Math.floor(r.amount*coupon.value/100):coupon.value):0;
  return {...r,discount:d,amount:r.amount-d};
 });
}
export function initDiscounts(db){
 db.exec("CREATE TABLE IF NOT EXISTS promo_codes(id INTEGER PRIMARY KEY,code TEXT NOT NULL UNIQUE,kind TEXT NOT NULL CHECK(kind IN ('percent','fixed')),value INTEGER NOT NULL,scope TEXT NOT NULL CHECK(scope IN ('all','course','lesson','bundle')),enabled INTEGER NOT NULL DEFAULT 0,expires_at INTEGER NOT NULL,max_uses INTEGER NOT NULL,per_user INTEGER NOT NULL DEFAULT 1,created_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS promo_order_uses(order_id INTEGER PRIMARY KEY REFERENCES orders(id),promo_id INTEGER NOT NULL REFERENCES promo_codes(id),user_id INTEGER NOT NULL REFERENCES users(id),redemption TEXT NOT NULL,original_amount INTEGER NOT NULL,discount INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS promo_usage_idx ON promo_order_uses(promo_id,user_id,redemption)");
 if(!db.pragma('table_info(promo_codes)').some(c=>c.name==='assigned_user_id'))db.exec('ALTER TABLE promo_codes ADD COLUMN assigned_user_id INTEGER REFERENCES users(id)');
 for(const [name,definition] of [['starts_at','INTEGER NOT NULL DEFAULT 0'],['minimum_amount','INTEGER NOT NULL DEFAULT 0'],['product_keys',"TEXT NOT NULL DEFAULT '[]'"],['revision','INTEGER NOT NULL DEFAULT 1']])if(!db.pragma('table_info(promo_codes)').some(c=>c.name===name))db.exec('ALTER TABLE promo_codes ADD COLUMN '+name+' '+definition);
}
function usage(db,id,uid=null){
 const sql="SELECT COUNT(DISTINCT p.redemption) n FROM promo_order_uses p JOIN orders o ON o.id=p.order_id WHERE p.promo_id=? AND o.status IN ('pending','approved')"+(uid===null?'':' AND p.user_id=?');
 return db.prepare(sql).get(...(uid===null?[id]:[id,uid])).n;
}
export function quoteDiscount(db,uid,code,rows){
 const key=normalize(code);
 if(!validCode(key))throw Error('Invalid or unavailable promo code');
 const promo=db.prepare('SELECT * FROM promo_codes WHERE code=?').get(key);
 if(!promo||(promo.assigned_user_id!==null&&promo.assigned_user_id!==undefined&&promo.assigned_user_id!==uid)||promo.enabled!==1||(promo.expires_at>0&&promo.expires_at<=Date.now())||promo.starts_at>Date.now()||(promo.max_uses>0&&usage(db,promo.id)>=promo.max_uses)||usage(db,promo.id,uid)>=promo.per_user)throw Error('Invalid or unavailable promo code');
 const items=discountedItems(rows,promo);
 const discount=items.reduce((s,r)=>s+r.discount,0);
 if(discount<1)throw Error('No discount applies to these items');
 return {promo_id:promo.id,code:key,items,discount,total:items.reduce((s,r)=>s+r.amount,0)};
}
export function reserveDiscount(db,quote,uid,orders){
 const redemption=crypto.randomUUID(),insert=db.prepare('INSERT INTO promo_order_uses(order_id,promo_id,user_id,redemption,original_amount,discount) VALUES(?,?,?,?,?,?)');
 for(let i=0;i<orders.length;i++){const r=quote.items[i];if(r.discount)insert.run(orders[i].id,quote.promo_id,uid,redemption,r.amount+r.discount,r.discount)}
}
export function registerDiscountRoutes(app,db,{auth,admin,mail}){
 const privateResponse=res=>res.setHeader('Cache-Control','private, no-store');
 const usageSQL="(SELECT COUNT(DISTINCT pu.redemption) FROM promo_order_uses pu JOIN orders o ON o.id=pu.order_id WHERE pu.promo_id=p.id AND o.status IN ('pending','approved'))";
 const productKeys=(keys,scope)=>{
  if(!Array.isArray(keys)||keys.length>100||new Set(keys).size!==keys.length)return null;
  for(const key of keys){const m=typeof key==='string'&&/^(course|lesson|bundle):([1-9]\d{0,11})$/.exec(key);if(!m||scope!=='all'&&scope!==m[1])return null;const table={course:'courses',lesson:'lessons',bundle:'bundles'}[m[1]];if(!db.prepare('SELECT 1 FROM '+table+' WHERE id=?').get(Number(m[2])))return null}
  return keys;
 };
 const settings=(b)=>{
  const now=Date.now(),code=normalize(b.code),expires=b.expires_at,starts=b.starts_at??0,minimum=b.minimum_amount??0,keys=productKeys(b.product_keys??[],b.scope);
  if(!validCode(code)||!['percent','fixed'].includes(b.kind)||!int(b.value,1,b.kind==='percent'?90:1000000)||!['all','course','lesson','bundle'].includes(b.scope)||!(expires===0||int(expires,now+60000,now+366*86400000))||!int(starts,0,expires===0?now+366*86400000:expires-1)||!int(minimum,0,100000000)||keys===null||!int(b.max_uses,0,100000)||!int(b.per_user,1,b.max_uses||100000))return null;
  return [code,b.kind,b.value,b.scope,expires,b.max_uses,b.per_user,starts,minimum,JSON.stringify(keys)];
 };
 app.get('/api/admin/promos',auth,admin,(req,res)=>{
  privateResponse(res);const q=normalize(req.query.q||''),offset=Number(req.query.offset??0),status=String(req.query.status||'all'),kind=String(req.query.kind||'all'),sort=String(req.query.sort||'newest');
  const orders={newest:'id DESC',code:'code ASC,id DESC',expiration:'expires_at=0,expires_at ASC,id DESC',uses:'used DESC,id DESC'};
  if(q.length>40||!int(offset,0,1000000)||!['all','active','scheduled','expired','disabled','exhausted'].includes(status)||!['all','percent','fixed'].includes(kind)||!Object.hasOwn(orders,sort))return res.status(400).json({error:'Invalid promo search'});
  const now=Date.now(),base="WITH records AS (SELECT p.*,"+usageSQL+" AS used FROM promo_codes p), labeled AS (SELECT *,CASE WHEN expires_at>0 AND expires_at<=? THEN 'expired' WHEN enabled=0 THEN 'disabled' WHEN max_uses>0 AND used>=max_uses THEN 'exhausted' WHEN starts_at>? THEN 'scheduled' ELSE 'active' END AS status FROM records)";
  const where=" WHERE (instr(code,?)>0 OR ?='') AND (?='all' OR status=?) AND (?='all' OR kind=?)";
  const args=[now,now,q,q,status,status,kind,kind];
  const total=db.prepare(base+' SELECT COUNT(*) n FROM labeled'+where).get(...args).n;
  const promos=db.prepare(base+' SELECT * FROM labeled'+where+' ORDER BY '+orders[sort]+' LIMIT 50 OFFSET ?').all(...args,offset).map(p=>({...p,product_keys:JSON.parse(p.product_keys||'[]'),can_edit:!p.assigned_user_id&&!p.enabled&&!db.prepare('SELECT 1 FROM promo_order_uses WHERE promo_id=? LIMIT 1').get(p.id)}));
  const metrics=db.prepare(base+" SELECT COUNT(*) total,COALESCE(SUM(status='active'),0) active FROM labeled").get(now,now);
  const usageMetrics=db.prepare("SELECT COUNT(DISTINCT pu.redemption) redemptions,COALESCE(SUM(o.amount),0) generated_sales FROM promo_order_uses pu JOIN orders o ON o.id=pu.order_id WHERE o.status='approved'").get();
  res.json({promos,total,offset,has_more:offset+promos.length<total,metrics:{...metrics,...usageMetrics,currency:'USD',period:'all_time',sales_basis:'approved_order_value'}});
 });
 app.post('/api/admin/promos',auth,admin,(req,res)=>{
  privateResponse(res);const values=settings(req.body||{});if(!values)return res.status(400).json({error:'Invalid promo settings'});
  try{const result=db.prepare('INSERT INTO promo_codes(code,kind,value,scope,expires_at,max_uses,per_user,starts_at,minimum_amount,product_keys,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(...values,Date.now());res.status(201).json({id:Number(result.lastInsertRowid),enabled:false});}
  catch{return res.status(409).json({error:'Promo code already exists'})}
 });
 app.patch('/api/admin/promos/:id',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),enabled=req.body?.enabled;
  if(!int(id,1,Number.MAX_SAFE_INTEGER)||typeof enabled!=='boolean')return res.status(400).json({error:'Invalid promo update'});
  const row=db.prepare('SELECT * FROM promo_codes WHERE id=?').get(id);
  if(!row)return res.status(404).json({error:'Promo code not found'});
  if(enabled&&((row.expires_at>0&&row.expires_at<=Date.now())||(row.max_uses>0&&usage(db,id)>=row.max_uses)))return res.status(409).json({error:'Promo code is expired or exhausted'});
  db.prepare('UPDATE promo_codes SET enabled=?,revision=revision+1 WHERE id=?').run(enabled?1:0,id);res.json({ok:true});
 });
 app.put('/api/admin/promos/:id',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),b=req.body||{},values=settings(b);
  if(!int(id,1,Number.MAX_SAFE_INTEGER)||!int(b.expected_revision,1,Number.MAX_SAFE_INTEGER)||!values)return res.status(400).json({error:'Invalid promo settings'});
  try{
   const changed=db.transaction(()=>{
    const row=db.prepare('SELECT * FROM promo_codes WHERE id=?').get(id);
    if(!row||row.revision!==b.expected_revision||row.enabled||row.assigned_user_id||db.prepare('SELECT 1 FROM promo_order_uses WHERE promo_id=? LIMIT 1').get(id))return false;
    return db.prepare('UPDATE promo_codes SET code=?,kind=?,value=?,scope=?,expires_at=?,max_uses=?,per_user=?,starts_at=?,minimum_amount=?,product_keys=?,revision=revision+1 WHERE id=?').run(...values,id).changes===1;
   })();
   if(!changed)return res.status(409).json({error:'Only unused, disabled codes can be edited. Duplicate this code instead.'});
   res.json({ok:true});
  }catch{return res.status(409).json({error:'Promo code already exists'})}
 });
 app.post('/api/admin/promos/:id/delete',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id);
  if(!int(id,1,Number.MAX_SAFE_INTEGER)||req.body?.confirm!==true)return res.status(400).json({error:'Confirm promo deletion'});
  const changed=db.prepare('DELETE FROM promo_codes WHERE id=? AND enabled=0 AND assigned_user_id IS NULL AND NOT EXISTS(SELECT 1 FROM promo_order_uses WHERE promo_id=?)').run(id,id).changes;
  if(!changed)return res.status(409).json({error:'Only unused, disabled codes can be deleted'});
  res.json({ok:true});
 });
 app.post('/api/discounts/quote',auth,mail.requireVerified,(req,res)=>{
  privateResponse(res);const rows=req.body?.items;
  if(!Array.isArray(rows)||rows.length<1||rows.length>30||rows.some(r=>!r||!['course','lesson','bundle'].includes(r.kind)||!int(r.id,1,Number.MAX_SAFE_INTEGER)||r.kind==='course'&&!['self','guru'].includes(r.plan))||new Set(rows.map(r=>r.kind+':'+r.id)).size!==rows.length)return res.status(400).json({error:'Invalid quote items'});
  try{
   const prices=rows.map(r=>{
    const item=r.kind==='course'?db.prepare('SELECT price,guru_price FROM courses WHERE id=? AND active=1').get(r.id):r.kind==='lesson'?db.prepare('SELECT l.price FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=? AND l.free=0 AND l.published=1 AND l.sale_paused=0 AND c.active=1').get(r.id):db.prepare('SELECT b.price FROM bundles b WHERE b.id=? AND b.active=1 AND NOT EXISTS (SELECT 1 FROM bundle_lessons bl JOIN lessons l ON l.id=bl.lesson_id JOIN courses c ON c.id=l.course_id WHERE bl.bundle_id=b.id AND (l.published<>1 OR l.sale_paused<>0 OR c.active<>1))').get(r.id);
    if(!item)throw Error('Item unavailable');
    return {kind:r.kind,id:r.id,amount:r.kind==='course'&&r.plan==='guru'?item.guru_price:item.price};
   });
   const quote=quoteDiscount(db,req.user.id,req.body.code,prices);
   res.json({code:quote.code,discount:quote.discount,total:quote.total,items:quote.items});
  }catch(e){res.status(409).json({error:e.message})}
 });
}
