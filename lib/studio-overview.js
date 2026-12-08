// Overview uses confirmed payment attempts only. Manual approvals are not cash receipts.
const DAY=86400000;
const dateKey=ms=>new Date(ms).toISOString().slice(0,10);
const parseDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&dateKey(Date.parse(s+'T00:00:00Z'))===s?Date.parse(s+'T00:00:00Z'):NaN;
export function overviewRange(start,end,now=Date.now()){
 const a=parseDay(start),b=parseDay(end),today=parseDay(dateKey(now));
 if(!Number.isFinite(a)||!Number.isFinite(b)||a>b||b>today||b-a>=366*DAY)throw Error('Invalid reporting date range');
 const next=b+DAY,span=next-a;
 return {start:dateKey(a),end:dateKey(b),next:dateKey(next),previous_start:dateKey(a-span),previous_end:dateKey(a-DAY),days:span/DAY};
}
export function readStudioOverview(db,range){
 const {start,end,next,previous_start}=range;
 const between=(col)=>col+">=? AND "+col+"<?";
 const totals=(from,to)=>{
  const payments=db.prepare("SELECT COUNT(*) n,COALESCE(SUM(uah_kopecks),0) amount FROM payment_attempts WHERE status='approved' AND currency='UAH' AND "+between('updated_at')).get(from,to);
  const orders=db.prepare("SELECT COUNT(*) n,COALESCE(SUM(CASE WHEN status='approved' AND kind='course' THEN 1 ELSE 0 END),0) courses,COALESCE(SUM(CASE WHEN status='approved' THEN amount ELSE 0 END),0) approved_usd,COALESCE(SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END),0) approved_count FROM orders WHERE "+between('created_at')).get(from,to);
  const active=db.prepare("SELECT COUNT(DISTINCT a.user_id) n FROM activity a JOIN users u ON u.id=a.user_id WHERE u.role='student' AND "+between('a.day')).get(from,to);
  const mentorship=db.prepare("SELECT COUNT(*) n FROM mentorships WHERE "+between('created_at')).get(from,to);
  return {revenue:payments.amount,orders:orders.n,courses:orders.courses,active:active.n,mentorship:mentorship.n,average:orders.approved_count?Math.round(orders.approved_usd/orders.approved_count):null};
 };
 const current=totals(start,next),previous=totals(previous_start,start);
 const students=db.prepare("SELECT COUNT(*) n FROM users WHERE role='student'").get().n;
 // One row for each assigned published lesson, deduplicating course and individual access.
 const completion=db.prepare("WITH assigned AS (SELECT e.user_id,l.id lesson_id FROM enrollments e JOIN lessons l ON l.course_id=e.course_id AND l.published=1 JOIN users u ON u.id=e.user_id AND u.role='student' UNION SELECT a.user_id,a.lesson_id FROM lesson_access a JOIN lessons l ON l.id=a.lesson_id AND l.published=1 JOIN users u ON u.id=a.user_id AND u.role='student') SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN EXISTS(SELECT 1 FROM progress p WHERE p.user_id=assigned.user_id AND p.lesson_id=assigned.lesson_id AND p.completed=1) THEN 1 ELSE 0 END),0) completed FROM assigned").get();
 current.students=students;current.completion=completion.total?Math.round(completion.completed*1000/completion.total)/10:null;
 const daily=db.prepare("SELECT substr(updated_at,1,10) day,SUM(uah_kopecks) amount FROM payment_attempts WHERE status='approved' AND currency='UAH' AND "+between('updated_at')+" GROUP BY substr(updated_at,1,10) ORDER BY day").all(start,next);
 const amounts=new Map(daily.map(r=>[r.day,r.amount]));
 const series=Array.from({length:range.days},(_,i)=>{const day=dateKey(parseDay(start)+i*DAY);return {day,amount:amounts.get(day)||0}});
 const title="CASE o.kind WHEN 'course' THEN (SELECT title FROM courses WHERE id=o.item_id) WHEN 'lesson' THEN (SELECT title FROM lessons WHERE id=o.item_id) WHEN 'bundle' THEN (SELECT title FROM bundles WHERE id=o.item_id) WHEN 'mentorship' THEN (SELECT package FROM mentorships WHERE id=o.item_id) END";
 // Allocate the recorded UAH checkout total to each item by its captured USD share.
 // No exchange-rate lookup, no manual approval counted as cash, and no mixed currency.
 const products=db.prepare("SELECT o.kind,o.item_id,"+title+" title,COUNT(DISTINCT o.id) sales,ROUND(SUM(p.uah_kopecks*1.0*po.amount_usd_cents/p.usd_cents)) amount FROM payment_attempts p JOIN payment_attempt_orders po ON po.attempt_id=p.id JOIN orders o ON o.id=po.order_id WHERE p.status='approved' AND p.currency='UAH' AND p.usd_cents>0 AND "+between('p.updated_at')+" GROUP BY o.kind,o.item_id ORDER BY amount DESC,sales DESC").all(start,next);
 const recent=db.prepare("SELECT o.id,o.kind,o.item_id,o.amount,o.status,o.created_at,u.name customer,u.email,"+title+" title FROM orders o JOIN users u ON u.id=o.user_id WHERE "+between('o.created_at')+" ORDER BY o.created_at DESC,o.id DESC LIMIT 5").all(start,next);
 return {range:{start,end,previous_start,previous_end:range.previous_end},currency:'UAH',order_currency:'USD',current,previous,completion,series,products,recent};
}
