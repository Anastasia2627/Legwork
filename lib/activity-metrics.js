// Existing activity rows are UTC dates, not timestamps or verified training minutes.
export function activityMetrics(raw,now=new Date()){
 const today=now.toISOString().slice(0,10),valid=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z'))&&new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day&&day<=today;
 const days=[...new Set(raw.filter(valid))].sort();let longest=0,run=0,last=null;
 for(const day of days){const timestamp=Date.parse(day+'T00:00:00Z');run=last!==null&&timestamp-last===86400000?run+1:1;longest=Math.max(longest,run);last=timestamp}
 const end=new Date(today+'T00:00:00Z');const start=new Date(end);start.setUTCDate(start.getUTCDate()-181);start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
 return {longest_streak:longest,activity_days:days.filter(d=>d>=start.toISOString().slice(0,10)),activity_start:start.toISOString().slice(0,10),activity_today:today,activity_timezone:'UTC'};
}
