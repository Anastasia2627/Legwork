import {journeyKeys} from './journey-events.js';
// Explicit opt-in, off by default. Session deduplication stays in this browser.
// Shopping and availability signals require a fresh choice under the expanded notice.
const key='legwork_ux_metrics_consent_v2';
const events=new Set(journeyKeys);
export function usageMetrics({storage,session,send}){
 const sent=new Set();let consentGeneration=0;
 const allowed=()=>{try{return storage.getItem(key)==='yes'}catch{return false}};
 const set=value=>{try{storage.setItem(key,value?'yes':'no');if(!value)consentGeneration++;return true}catch{return false}};
 const track=event=>{
  if(!allowed()||!events.has(event)||sent.has(event))return false;
  try{if(session.getItem(key+'_'+event)==='1')return false;session.setItem(key+'_'+event,'1')}catch{}
  sent.add(event);
  const generation=consentGeneration;
  void Promise.resolve().then(()=>generation===consentGeneration&&allowed()&&send({event,consent:true})).catch(()=>{});
  return true;
 };
 return {allowed,set,track};
}
