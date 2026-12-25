import {localDay} from './practice-activity.js?v=1';
export function reminderDue(pref,now=new Date(),completed=false){
 if(!pref?.enabled||!/^([01]\d|2[0-3]):[0-5]\d$/.test(pref.time)||completed||pref.dismissed===localDay(now))return false;
 const [h,m]=pref.time.split(':').map(Number);return now.getHours()*60+now.getMinutes()>=h*60+m;
}
export function mountPracticeReminder(root,{owner,activity,lang='en',storage=localStorage}){
 if(!root||!Number.isSafeInteger(owner)||owner<1)return;
 const key='legwork_practice_reminder_'+owner,loc=(en,es,uk)=>lang==='uk'?uk:lang==='es'?es:en;
 let pref={enabled:false,time:'18:00',dismissed:''};
 try{const value=JSON.parse(storage.getItem(key)||'null');if(value&&typeof value.enabled==='boolean'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time))pref=value}catch{}
 const el=(tag,text='')=>{const node=document.createElement(tag);node.textContent=text;return node};
 const title=el('h3',loc('Practice reminder','Recordatorio de práctica','Нагадування про практику'));
 const desc=el('p',loc('Optional reminder when you open your dashboard. No emails or push notifications.','Recordatorio opcional al abrir tu panel. Sin correos ni avisos push.','Необов’язкове нагадування при відкритті кабінету. Без листів і push-сповіщень.'));
 const enabled=el('input');enabled.type='checkbox';enabled.checked=pref.enabled;
 const toggle=el('label');toggle.append(enabled,document.createTextNode(' '+loc('Enable reminder','Activar recordatorio','Увімкнути нагадування')));
 const time=el('input');time.type='time';time.value=pref.time;time.className='field';time.setAttribute('aria-label',loc('Reminder time','Hora del recordatorio','Час нагадування'));
 const message=el('p');message.setAttribute('role','status');
 const dismiss=el('button',loc('Dismiss today','Omitir hoy','Пропустити сьогодні'));dismiss.type='button';dismiss.className='btn btn-outline btn-small';
 const render=()=>{const now=new Date(),day=activity?.read?.()[localDay(now)],due=reminderDue(pref,now,!!day?.completed?.length);message.textContent=due?loc('Ready for today’s practice?','¿Lista para la práctica de hoy?','Готові до сьогоднішньої практики?'):'';dismiss.hidden=!due;time.disabled=!pref.enabled};
 const save=()=>{try{storage.setItem(key,JSON.stringify(pref));render()}catch{message.textContent=loc('Could not save reminder settings.','No se pudo guardar el recordatorio.','Не вдалося зберегти налаштування.')}};
 enabled.onchange=()=>{pref.enabled=enabled.checked;save()};time.onchange=()=>{if(time.value){pref.time=time.value;save()}};dismiss.onclick=()=>{pref.dismissed=localDay();save()};
 root.classList.add('ux-practice-reminder');root.append(title,desc,toggle,time,message,dismiss);render();
}
