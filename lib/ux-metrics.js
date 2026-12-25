// Opt-in first-party aggregate signals only. No visitor identifier, URL, IP, email,
// lesson title or payment ID is stored by this module. Counts are not unique users.
export const uxEvents=new Set(['landing','catalog','course','mentorship','free_entry','checkout','study','lesson_completed','payment_confirmed_view']);
export function registerUxMetrics(app,db,auth,admin,limit){
 db.exec('CREATE TABLE IF NOT EXISTS ux_daily_metrics(day TEXT NOT NULL,event TEXT NOT NULL,count INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(day,event))');
 const increment=db.prepare('INSERT INTO ux_daily_metrics(day,event,count) VALUES(?,?,1) ON CONFLICT(day,event) DO UPDATE SET count=count+1');
 const purge=db.prepare('DELETE FROM ux_daily_metrics WHERE day<?');
 const totals=db.prepare('SELECT event,SUM(count) count FROM ux_daily_metrics WHERE day>=? GROUP BY event');
 const cutoff=days=>new Date(Date.now()-(days-1)*86400000).toISOString().slice(0,10);
 app.post('/api/ux/metric',limit,(req,res)=>{
  const {event,consent}=req.body||{};
  if(consent!==true||!uxEvents.has(event))return res.status(400).json({error:'Invalid usage metric'});
  purge.run(cutoff(90));increment.run(cutoff(1),event);res.json({ok:true});
 });
 app.get('/api/admin/ux-metrics',auth,admin,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');purge.run(cutoff(90));res.json({days:30,counts:totals.all(cutoff(30))});
 });
}
