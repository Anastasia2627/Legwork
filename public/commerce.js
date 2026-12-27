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
