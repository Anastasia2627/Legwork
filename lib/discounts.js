import crypto from 'node:crypto';
const validCode=s=>typeof s==='string'&&/^[A-Z0-9_-]{3,40}$/.test(s);
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const normalize=s=>typeof s==='string'?s.trim().toUpperCase():'';
export function discountedItems(rows,coupon){
 const eligible=rows.filter(r=>(coupon.scope==='all'||r.kind===coupon.scope)&&r.amount>1);
 if(!eligible.length)throw Error('No eligible items for this promo code');
 return rows.map(r=>{
  const d=eligible.includes(r)?Math.min(r.amount-1,coupon.kind==='percent'?Math.floor(r.amount*coupon.value/100):coupon.value):0;
  return {...r,discount:d,amount:r.amount-d};
 });
}
export function initDiscounts(db){
 db.exec("CREATE TABLE IF NOT EXISTS promo_codes(id INTEGER PRIMARY KEY,code TEXT NOT NULL UNIQUE,kind TEXT NOT NULL CHECK(kind IN ('percent','fixed')),value INTEGER NOT NULL,scope TEXT NOT NULL CHECK(scope IN ('all','course','lesson','bundle')),enabled INTEGER NOT NULL DEFAULT 0,expires_at INTEGER NOT NULL,max_uses INTEGER NOT NULL,per_user INTEGER NOT NULL DEFAULT 1,created_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS promo_order_uses(order_id INTEGER PRIMARY KEY REFERENCES orders(id),promo_id INTEGER NOT NULL REFERENCES promo_codes(id),user_id INTEGER NOT NULL REFERENCES users(id),redemption TEXT NOT NULL,original_amount INTEGER NOT NULL,discount INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS promo_usage_idx ON promo_order_uses(promo_id,user_id,redemption)");
 if(!db.pragma('table_info(promo_codes)').some(c=>c.name==='assigned_user_id'))db.exec('ALTER TABLE promo_codes ADD COLUMN assigned_user_id INTEGER REFERENCES users(id)');
}
function usage(db,id,uid=null){
 const sql="SELECT COUNT(DISTINCT p.redemption) n FROM promo_order_uses p JOIN orders o ON o.id=p.order_id WHERE p.promo_id=? AND o.status IN ('pending','approved')"+(uid===null?'':' AND p.user_id=?');
 return db.prepare(sql).get(...(uid===null?[id]:[id,uid])).n;
}
export function quoteDiscount(db,uid,code,rows){
 const key=normalize(code);
 if(!validCode(key))throw Error('Invalid or unavailable promo code');
 const promo=db.prepare('SELECT * FROM promo_codes WHERE code=?').get(key);
 if(!promo||(promo.assigned_user_id!==null&&promo.assigned_user_id!==undefined&&promo.assigned_user_id!==uid)||promo.enabled!==1||promo.expires_at<=Date.now()||usage(db,promo.id)>=promo.max_uses||usage(db,promo.id,uid)>=promo.per_user)throw Error('Invalid or unavailable promo code');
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
 app.get('/api/admin/promos',auth,admin,(req,res)=>{
  privateResponse(res);
  const q=normalize(req.query.q||''),offset=Number(req.query.offset??0);
  if(q.length>40||!int(offset,0,1000000))return res.status(400).json({error:'Invalid promo search'});
  const total=db.prepare('SELECT COUNT(*) n FROM promo_codes WHERE instr(code,?)>0 OR ?=\'\'').get(q,q).n;
  const promos=db.prepare('SELECT * FROM promo_codes WHERE instr(code,?)>0 OR ?=\'\' ORDER BY id DESC LIMIT 50 OFFSET ?').all(q,q,offset).map(p=>({...p,used:usage(db,p.id)}));
  res.json({promos,total,offset,has_more:offset+promos.length<total});
 });
 app.post('/api/admin/promos',auth,admin,(req,res)=>{
  privateResponse(res);const b=req.body||{},code=normalize(b.code),expires=Number(b.expires_at);
  if(!validCode(code)||!['percent','fixed'].includes(b.kind)||!int(b.value,1,b.kind==='percent'?90:1000000)||!['all','course','lesson','bundle'].includes(b.scope)||!int(expires,Date.now()+60000,Date.now()+366*86400000)||!int(b.max_uses,1,100000)||!int(b.per_user,1,b.max_uses))return res.status(400).json({error:'Invalid promo settings'});
  try{const result=db.prepare('INSERT INTO promo_codes(code,kind,value,scope,expires_at,max_uses,per_user,created_at) VALUES(?,?,?,?,?,?,?,?)').run(code,b.kind,b.value,b.scope,expires,b.max_uses,b.per_user,Date.now());res.status(201).json({id:Number(result.lastInsertRowid),enabled:false});}
  catch{return res.status(409).json({error:'Promo code already exists'})}
 });
 app.patch('/api/admin/promos/:id',auth,admin,(req,res)=>{
  privateResponse(res);const id=Number(req.params.id),enabled=req.body?.enabled;
  if(!int(id,1,Number.MAX_SAFE_INTEGER)||typeof enabled!=='boolean')return res.status(400).json({error:'Invalid promo update'});
  const row=db.prepare('SELECT * FROM promo_codes WHERE id=?').get(id);
  if(!row)return res.status(404).json({error:'Promo code not found'});
  if(enabled&&(row.expires_at<=Date.now()||usage(db,id)>=row.max_uses))return res.status(409).json({error:'Promo code is expired or exhausted'});
  db.prepare('UPDATE promo_codes SET enabled=? WHERE id=?').run(enabled?1:0,id);res.json({ok:true});
 });
 app.post('/api/discounts/quote',auth,mail.requireVerified,(req,res)=>{
  privateResponse(res);const rows=req.body?.items;
  if(!Array.isArray(rows)||rows.length<1||rows.length>30||rows.some(r=>!r||!['course','lesson','bundle'].includes(r.kind)||!int(r.id,1,Number.MAX_SAFE_INTEGER)||r.kind==='course'&&!['self','guru'].includes(r.plan))||new Set(rows.map(r=>r.kind+':'+r.id)).size!==rows.length)return res.status(400).json({error:'Invalid quote items'});
  try{
   const prices=rows.map(r=>{
    const item=r.kind==='course'?db.prepare('SELECT price,guru_price FROM courses WHERE id=? AND active=1').get(r.id):r.kind==='lesson'?db.prepare('SELECT l.price FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=? AND l.free=0 AND l.published=1 AND c.active=1').get(r.id):db.prepare('SELECT price FROM bundles WHERE id=? AND active=1').get(r.id);
    if(!item)throw Error('Item unavailable');
    return {kind:r.kind,id:r.id,amount:r.kind==='course'&&r.plan==='guru'?item.guru_price:item.price};
   });
   const quote=quoteDiscount(db,req.user.id,req.body.code,prices);
   res.json({code:quote.code,discount:quote.discount,total:quote.total,items:quote.items});
  }catch(e){res.status(409).json({error:e.message})}
 });
}
