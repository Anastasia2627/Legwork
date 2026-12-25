// Existing activity rows are UTC dates, not timestamps or verified training minutes.
const DAY_MS=86400000;
const utcDay=date=>date.toISOString().slice(0,10);

function validDay(day,today){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
 const timestamp=Date.parse(day+'T00:00:00Z');
 return Number.isFinite(timestamp)&&utcDay(new Date(timestamp))===day&&day<=today;
}

function activityWindowStart(today){
 const start=new Date(today+'T00:00:00Z');
 // Keep the historical 182-day window, aligned to the preceding Monday.
 start.setUTCDate(start.getUTCDate()-181);
 start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
 return utcDay(start);
}

export function activityMetrics(raw,now=new Date()){
 const today=utcDay(now);
 const days=[...new Set(raw.filter(day=>validDay(day,today)))].sort();
 let longest=0,run=0,last=null;
 for(const day of days){
  const timestamp=Date.parse(day+'T00:00:00Z');
  run=last!==null&&timestamp-last===DAY_MS?run+1:1;
  longest=Math.max(longest,run);
  last=timestamp;
 }
 const start=activityWindowStart(today);
 return {longest_streak:longest,activity_days:days.filter(day=>day>=start),activity_start:start,activity_today:today,activity_timezone:'UTC'};
}
