// Device-local calendar; never infer learning, attendance or minutes from opening a page.
export const localDay=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const dateAt=key=>new Date(Number(key.slice(0,4)),Number(key.slice(5,7))-1,Number(key.slice(8,10)),12);
const ids=value=>Array.isArray(value)?[...new Set(value.filter(n=>Number.isSafeInteger(n)&&n>0))].slice(0,200):[];
const empty=()=>({opened:[],completed:[],timers:0});
export function recentDays(now=new Date(),length=28){
 const day=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);
 return Array.from({length},(_,i)=>{const d=new Date(day);d.setDate(d.getDate()-length+1+i);return localDay(d)});
}
export function normalizeActivity(raw,now=new Date()){
 const allowed=new Set(recentDays(now,28)),result={};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return result;
 for(const key of allowed){
  const row=raw[key];if(!row||typeof row!=='object')continue;
  const opened=ids(row.opened),completed=ids(row.completed),timers=Number.isSafeInteger(row.timers)?Math.min(200,Math.max(0,row.timers)):0;
  if(opened.length||completed.length||timers)result[key]={opened,completed,timers};
 }
 return result;
}
export function activitySummary(raw,now=new Date()){
 const records=normalizeActivity(raw,now);
 const days=recentDays(now,28).map(key=>({key,...(records[key]||empty())}));
 const week=days.slice(-7);
 return {days,opened:new Set(week.flatMap(x=>x.opened)).size,completed:new Set(week.flatMap(x=>x.completed)).size,timers:week.reduce((n,x)=>n+x.timers,0)};
}
export function practiceActivity(storage,key,clock=()=>new Date()){
 let memory={},temporary=false;
 const read=()=>{if(!temporary)try{const raw=storage.getItem(key);memory=normalizeActivity(raw===null?{}:JSON.parse(raw),clock())}catch{}return normalizeActivity(memory,clock())};
 const record=(kind,id)=>{
  if(!['opened','completed','undo','timer'].includes(kind)||!Number.isSafeInteger(id)||id<1)return false;
  const data=read(),day=localDay(clock()),row=data[day]||empty();
  if(kind==='undo'){for(const date of Object.keys(data))data[date].completed=data[date].completed.filter(n=>n!==id)}
  else if(kind==='timer'){row.timers=Math.min(200,row.timers+1);data[day]=row}
  else{row[kind]=ids([id,...row[kind]]);data[day]=row}
  memory=normalizeActivity(data,clock());
  try{storage.setItem(key,JSON.stringify(memory));temporary=false;return true}catch{temporary=true;return false}
 };
 return {record,read,temporary:()=>temporary};
}
const el=(tag,attrs={},text='')=>{const node=document.createElement(tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));node.textContent=text;return node};
export function mountPracticeActivity(root,{practice,t,lang}){
 if(!root)return;
 const now=new Date(),summary=activitySummary(practice?.activity?.read(),now),locale=lang==='es'?'es':'en';
 const dayFormat=new Intl.DateTimeFormat(locale,{weekday:'long',month:'short',day:'numeric'}),shortFormat=new Intl.DateTimeFormat(locale,{day:'numeric',month:'short'});
 root.classList.add('practice-activity');
 const heading=el('h3',{},t('Practice activity','Actividad de práctica'));
 const sub=el('p',{class:'description'},t('Last 7 days · This device','Últimos 7 días · Este dispositivo'));
 const stats=el('div',{class:'practice-activity-stats'});
 const labels=[t('Classes opened','Clases abiertas'),t('Marked complete','Marcadas completas'),t('Timers finished','Temporizadores terminados')];
 for(const [i,value] of [summary.opened,summary.completed,summary.timers].entries()){const stat=el('div');stat.append(el('strong',{},value),el('small',{},labels[i]));stats.append(stat)}
 const calendar=el('div',{class:'practice-activity-grid',role:'group','aria-label':t('Last 28 days','Últimos 28 días')});
 const range=el('p',{class:'practice-activity-range'},shortFormat.format(dateAt(summary.days[0].key))+' – '+shortFormat.format(dateAt(summary.days.at(-1).key)));
 const details=el('p',{class:'practice-activity-details',role:'status'});
 let selected=null;
 const describe=day=>dayFormat.format(dateAt(day.key))+' · '+day.opened.length+' '+t('opened','abiertas')+' · '+day.completed.length+' '+t('marked complete','marcadas completas')+' · '+day.timers+' '+t('timers finished','temporizadores terminados');
 for(const day of summary.days){
  const date=dateAt(day.key),active=Boolean(day.opened.length||day.completed.length||day.timers);
  const button=el('button',{type:'button',class:'practice-activity-day'+(active?' has-activity':''),'aria-pressed':'false','aria-label':describe(day),'data-activity-day':day.key},date.getDate());
  if(day.key===localDay(now)){button.classList.add('is-today');button.setAttribute('aria-current','date')}
  const select=()=>{selected?.setAttribute('aria-pressed','false');selected=button;button.setAttribute('aria-pressed','true');details.textContent=describe(day)};
  button.addEventListener('click',select);calendar.append(button);if(day.key===localDay(now))select();
 }
 const foot=el('p',{class:'description'},t('Only activity recorded here from now on. Opening a class is not proof of training. Timer counts are not verified training time.','Solo actividad registrada aquí desde ahora. Abrir una clase no demuestra que hayas practicado. Los temporizadores no verifican el tiempo de entrenamiento.'));
 root.append(heading,sub,stats,range,calendar,details,foot);
 if(practice?.activity?.temporary())root.append(el('p',{class:'description',role:'status'},t('Some activity is temporary because browser storage is unavailable.','Parte de la actividad es temporal porque el almacenamiento no está disponible.')));
}
