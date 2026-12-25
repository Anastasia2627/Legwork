// Explicit opt-in, off by default. Session deduplication stays in this browser.
const key='legwork_ux_metrics_consent_v1';
const events=new Set(['landing','catalog','course','mentorship','free_entry','checkout','study','lesson_completed','payment_confirmed_view']);
export function usageMetrics({storage,session,send}){
 const sent=new Set();
 const allowed=()=>{try{return storage.getItem(key)==='yes'}catch{return false}};
 const set=value=>{try{storage.setItem(key,value?'yes':'no');return true}catch{return false}};
 const track=event=>{
  if(!allowed()||!events.has(event)||sent.has(event))return false;
  try{if(session.getItem(key+'_'+event)==='1')return false;session.setItem(key+'_'+event,'1')}catch{}
  sent.add(event);
  void Promise.resolve().then(()=>allowed()&&send({event,consent:true})).catch(()=>{});
  return true;
 };
 return {allowed,set,track};
}
