// Review signals are deliberately not automatic bans or proof of piracy.
export function playbackRiskRows(db,now=Date.now()){
 const rows=db.prepare("SELECT a.actor_user_id AS user_id,u.name AS student,SUM(CASE WHEN a.action='playback.concurrent_denied' THEN 1 ELSE 0 END) AS concurrent,SUM(CASE WHEN a.action='playback.rate_limited' THEN 1 ELSE 0 END) AS limited,SUM(CASE WHEN a.action='playback.access_denied' THEN 1 ELSE 0 END) AS denied,MAX(a.occurred_at) AS last_event FROM security_audit a JOIN users u ON u.id=a.actor_user_id WHERE a.occurred_at>? AND u.role='student' AND a.action IN ('playback.concurrent_denied','playback.rate_limited','playback.access_denied') GROUP BY a.actor_user_id,u.name").all(now-3600000);
 return rows.map(r=>({...r,score:Math.min(100,(Number(r.concurrent)>=3?25:0)+(Number(r.limited)>=2?40:0)+(Number(r.denied)>=3?35:0))})).filter(r=>r.score>=25).sort((a,b)=>b.score-a.score||b.last_event-a.last_event);
}
