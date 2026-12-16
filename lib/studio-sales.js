/**
 * Read-only administrator reporting. Financial amounts are integer minor units.
 * Approved orders and currently reconciled provider transactions are distinct.
 * No refund amount is inferred from a review-required callback.
 */
const DAY=86400000;
const validId=n=>Number.isSafeInteger(n)&&n>0;
const dateKey=ms=>new Date(ms).toISOString().slice(0,10);
export function revenueBuckets(rows,days,granularity,now=Date.now()){
 const end=Date.parse(dateKey(now)+'T00:00:00Z'),start=end-(days-1)*DAY;
 const bucket=day=>{if(granularity==='month')return day.slice(0,7);if(granularity==='week'){const d=new Date(day+'T00:00:00Z');return dateKey(d.getTime()-((d.getUTCDay()+6)%7)*DAY)}return day};
 const values=new Map();
 for(let at=start;at<=end;at+=DAY)values.set(bucket(dateKey(at)),0);
 for(const row of rows){if(row.day<dateKey(start)||row.day>dateKey(end))continue;const key=bucket(row.day);if(values.has(key))values.set(key,values.get(key)+Number(row.amount))}
 return [...values].map(([date,amount])=>({date,amount}));
}
export function registerStudioSales(app,db,{auth,admin}){
 const noStore=res=>res.setHeader('Cache-Control','private, no-store');
 const period=req=>{const days=Number(req.query.days??30);return [7,30,90,365].includes(days)?days:null};
 const cutoff=days=>dateKey(Date.now()-(days-1)*DAY);
 const titles="CASE o.kind WHEN 'course' THEN (SELECT title FROM courses WHERE id=o.item_id) WHEN 'lesson' THEN (SELECT title FROM lessons WHERE id=o.item_id) WHEN 'bundle' THEN (SELECT title FROM bundles WHERE id=o.item_id) WHEN 'mentorship' THEN (SELECT package FROM mentorships WHERE id=o.item_id) END";
 const orderBase="SELECT o.id,o.user_id,o.kind,o.item_id,o.plan,o.amount,o.status,o.created_at,u.name,u.email,"+titles+" AS title,COALESCE(p.discount,0) AS discount,COALESCE(p.original_amount,o.amount) AS original_amount,pc.code AS promo_code FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN promo_order_uses p ON p.order_id=o.id LEFT JOIN promo_codes pc ON pc.id=p.promo_id";
 const paymentBase="SELECT p.id,p.reference,p.user_id,p.provider,p.currency,CASE WHEN p.currency='USD' THEN p.usd_cents ELSE p.uah_kopecks END AS amount,p.usd_cents,p.status,p.created_at,p.updated_at,u.name,u.email FROM payment_attempts p JOIN users u ON u.id=p.user_id";
 const orderStatus=['all','paid','pending','cancelled','rejected'];
 const paymentStatus=['all','approved','pending','declined','review_required'];
 const list=(type)=>(req,res)=>{
  noStore(res);const days=period(req),offset=Number(req.query.offset??0),q=String(req.query.q||'').trim().toLowerCase(),status=String(req.query.status||'all'),sort=String(req.query.sort||'newest'),kind=String(req.query.kind||'all'),exporting=req.query.export==='1',orders=type==='orders';
  const orderBy={newest:'created_at DESC,id DESC',oldest:'created_at ASC,id ASC',amount:(orders?'amount':'usd_cents')+' DESC,id DESC',customer:'name COLLATE NOCASE,id DESC'};
  if(!days||q.length>160||!Number.isSafeInteger(offset)||offset<0||offset>1000000||!Object.hasOwn(orderBy,sort)||!(orders?orderStatus:paymentStatus).includes(status)||!(orders?['all','course','lesson','bundle','mentorship']:['all','wayforpay','stripe']).includes(kind))return res.status(400).json({error:'Invalid sales filters'});
  const base='WITH records AS ('+(orders?orderBase:paymentBase)+')',since=cutoff(days);
  let where=" WHERE created_at>=? AND (?='' OR instr(lower(name),?)>0 OR instr(lower(email),?)>0 OR instr(CAST(id AS TEXT),?)>0 OR instr(lower(COALESCE("+(orders?'title':'reference')+",'')),?)>0)";
  const args=[since,q,q,q,q,q];
  if(status!=='all'){if(orders&&status==='paid')where+=" AND status IN ('approved','paid')";else{where+=' AND status=?';args.push(status)}}
  if(kind!=='all'){where+=' AND '+(orders?'kind':'provider')+'=?';args.push(kind)}
  const total=db.prepare(base+' SELECT COUNT(*) n FROM records'+where).get(...args).n;
  if(exporting&&total>5000)return res.status(400).json({error:'Narrow the filters to export at most 5000 records'});
  const rows=db.prepare(base+' SELECT * FROM records'+where+' ORDER BY '+orderBy[sort]+' LIMIT ? OFFSET ?').all(...args,exporting?5000:25,exporting?0:offset);
  const metrics=orders?db.prepare("SELECT COUNT(*) total,COALESCE(SUM(status IN ('approved','paid')),0) paid,COALESCE(SUM(status='pending'),0) pending,COALESCE(SUM(status='cancelled'),0) cancelled FROM orders WHERE created_at>=?").get(since):db.prepare("SELECT currency,COALESCE(SUM(CASE WHEN status='approved' AND updated_at>=? THEN CASE WHEN currency='USD' THEN usd_cents ELSE uah_kopecks END ELSE 0 END),0) received,COALESCE(SUM(CASE WHEN status='pending' AND created_at>=? THEN CASE WHEN currency='USD' THEN usd_cents ELSE uah_kopecks END ELSE 0 END),0) pending,COALESCE(SUM(CASE WHEN status='approved' AND updated_at>=? THEN usd_cents ELSE 0 END),0) received_usd,COALESCE(SUM(CASE WHEN status='pending' AND created_at>=? THEN usd_cents ELSE 0 END),0) pending_usd,COALESCE(SUM(status='review_required' AND updated_at>=?),0) review_count FROM payment_attempts WHERE currency IN ('USD','UAH') GROUP BY currency").all(since,since,since,since,since);
  res.json({rows,total,offset,has_more:!exporting&&offset+rows.length<total,metrics,days,refunds:null});
 };
 app.get('/api/admin/sales/orders',auth,admin,list('orders'));
 app.get('/api/admin/sales/payments',auth,admin,list('payments'));
 const paymentEvents=id=>db.prepare('SELECT status,received_at FROM payment_events WHERE attempt_id=? ORDER BY id DESC LIMIT 100').all(id);
 const orderAttempts=id=>db.prepare(paymentBase+' JOIN payment_attempt_orders po ON po.attempt_id=p.id WHERE po.order_id=? ORDER BY p.id DESC LIMIT 50').all(id);
 app.get('/api/admin/sales/orders/:id',auth,admin,(req,res)=>{
  noStore(res);const id=Number(req.params.id),order=validId(id)&&db.prepare(orderBase+' WHERE o.id=?').get(id);
  if(!order)return res.status(404).json({error:'Order not found'});
  const payments=orderAttempts(id).map(p=>({...p,events:paymentEvents(p.id)}));
  const history=[{kind:'order_created',date:order.created_at}];
  for(const event of db.prepare("SELECT action,occurred_at FROM security_audit WHERE target_type='order' AND target_id=? AND outcome='success' ORDER BY id DESC LIMIT 100").all(String(id)))history.push({kind:event.action,date:new Date(event.occurred_at).toISOString()});
  for(const payment of payments)for(const event of payment.events)history.push({kind:'payment_event',status:event.status,date:event.received_at});
  history.sort((a,b)=>String(b.date).replace('T',' ').localeCompare(String(a.date).replace('T',' ')));
  res.json({order,payments,history,can_approve:order.status==='pending'&&order.kind!=='mentorship'&&!payments.some(p=>['pending','approved','review_required'].includes(p.status))});
 });
 app.get('/api/admin/sales/payments/:id',auth,admin,(req,res)=>{
  noStore(res);const id=Number(req.params.id),payment=validId(id)&&db.prepare(paymentBase+' WHERE p.id=?').get(id);
  if(!payment)return res.status(404).json({error:'Payment not found'});
  const orders=db.prepare(orderBase+' JOIN payment_attempt_orders po ON po.order_id=o.id WHERE po.attempt_id=? ORDER BY o.id').all(id);
  res.json({payment,orders,events:paymentEvents(id)});
 });
 app.get('/api/admin/sales/analytics',auth,admin,(req,res)=>{
  noStore(res);const days=period(req),granularity=String(req.query.granularity||'day');
  if(!days||!['day','week','month'].includes(granularity))return res.status(400).json({error:'Invalid analytics period'});
  const since=cutoff(days);
  const currentApproved="p.status='approved' AND p.currency='UAH' AND p.updated_at>=?";
  const money=db.prepare('SELECT COALESCE(SUM(p.usd_cents),0) revenue,COUNT(*) transactions FROM payment_attempts p WHERE '+currentApproved).get(since);
  const orders=db.prepare("SELECT COUNT(DISTINCT o.id) n FROM payment_attempt_orders po JOIN payment_attempts p ON p.id=po.attempt_id JOIN orders o ON o.id=po.order_id WHERE "+currentApproved+" AND o.status IN ('approved','paid')").get(since).n;
  const orderTotal=db.prepare("SELECT COUNT(*) n FROM orders WHERE created_at>=?").get(since).n;
  const points=db.prepare("SELECT substr(p.updated_at,1,10) day,SUM(p.usd_cents) amount FROM payment_attempts p WHERE "+currentApproved+" GROUP BY day ORDER BY day").all(since);
  const products=db.prepare("SELECT o.kind,o.item_id,"+titles+" AS title,SUM(po.amount_usd_cents) amount,COUNT(DISTINCT o.id) orders FROM payment_attempt_orders po JOIN payment_attempts p ON p.id=po.attempt_id JOIN orders o ON o.id=po.order_id WHERE "+currentApproved+" AND o.status IN ('approved','paid') GROUP BY o.kind,o.item_id ORDER BY amount DESC LIMIT 12").all(since);
  const methods=db.prepare("SELECT p.provider,SUM(p.usd_cents) amount,COUNT(*) transactions FROM payment_attempts p WHERE "+currentApproved+" GROUP BY p.provider ORDER BY amount DESC").all(since);
  const review=db.prepare("SELECT COUNT(*) n FROM payment_attempts WHERE status='review_required' AND updated_at>=?").get(since).n;
  res.json({days,granularity,currency:'USD',revenue:money.revenue,orders:orderTotal,paid_online_orders:orders,average_order_value:orders?Math.round(money.revenue/orders):null,refunds:null,review_count:review,series:revenueBuckets(points,days,granularity),products,product_currency:'USD',methods});
 });
}
