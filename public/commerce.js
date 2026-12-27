export function money(cents){
 if(!Number.isSafeInteger(cents)||cents<0)return '—';
 return '$'+(cents/100).toFixed(cents%100===0?0:2);
}

export function resumeDeadline({order_epoch,provider}){
 if(!Number.isFinite(order_epoch)||order_epoch<=0)return 0;
 return Math.floor(order_epoch)+(provider==='stripe'?22:24)*3600;
}

export function canResumePayment(attempt,now=Date.now()){
 if(attempt?.status!=='pending')return false;
 const deadline=attempt.resume_until??resumeDeadline(attempt);
 return Number.isSafeInteger(deadline)&&now<deadline*1000;
}

// Orders use the UTC calendar day stored by SQLite, independent of viewer time zone.
export function orderDate(value,lang='en'){
 if(typeof value==='number'&&Number.isFinite(new Date(value).getTime()))value=new Date(value).toISOString();
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}(?:$|[T ])/.test(value))return '';
 const day=value.slice(0,10),timestamp=Date.parse(day+'T00:00:00Z');
 if(!Number.isFinite(timestamp)||new Date(timestamp).toISOString().slice(0,10)!==day)return '';
 const locale={en:'en-US',es:'es-ES',uk:'uk-UA'}[lang]||'en-US';
 return new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(timestamp);
}
