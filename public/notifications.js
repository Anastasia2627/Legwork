import {icon} from './ui-icons.js?v=20261213-tag';
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Share only in-flight receipts across mounts of the same signed-in user object.
const receiptScopes=new WeakMap();
export function mountNotifications(nav,{api,lang='en',admin=false,isCurrent=()=>true,receiptScope=nav,settings,attentionSummary,activate}){
 if(!nav)return;
 if(nav._notifications)return nav._notifications;
 const tr=(en,es,uk)=>lang==='uk'?uk:lang==='es'?es:en;
 const label=tr('Notifications','Notificaciones','Сповіщення'),loc=(...s)=>escape(tr(...s));
 const labels={
  order_pending:['shopping-bag','Purchase awaiting verification','Compra pendiente de verificación','Покупка очікує перевірки'],
  homework_new:['clipboard-check','New homework to review','Nueva tarea para revisar','Нове домашнє завдання'],
  homework_approval:['clipboard-check','Homework awaiting approval','Tarea pendiente de aprobación','Завдання очікує схвалення'],
  mentor_new:['message-circle','New mentorship request','Nueva solicitud de mentoría','Новий запит на менторство'],
  mentor_paid:['message-circle','Mentorship ready for review','Mentoría lista para revisar','Менторство готове до розбору'],
  payment_review:['credit-card','Payment requires review','Pago requiere revisión','Оплата потребує перевірки'],
  homework_sent:['clipboard-check','Homework submitted','Tarea entregada','Завдання надіслано'],
  homework_feedback:['message-circle','Your feedback is ready','Tus comentarios están listos','Ваш відгук готовий'],
  homework_approved:['circle-check','Homework approved','Tarea aprobada','Завдання схвалено'],
  payment_approved:['circle-check','Payment confirmed','Pago confirmado','Оплату підтверджено'],
  payment_declined:['credit-card','Payment failed','Pago rechazado','Оплата не пройшла'],
  payment_review_required:['credit-card','Payment under review','Pago en revisión','Оплата на перевірці'],
  mentor_sent:['message-circle','Mentorship request received','Solicitud de mentoría recibida','Запит на менторство отримано'],
  mentor_feedback:['message-circle','Mentorship feedback is ready','Comentarios de mentoría listos','Розбір менторства готовий'],
  certificate:['award','Your certificate is ready','Tu certificado está listo','Ваш сертифікат готовий'],
  achievement:['award','Achievement unlocked','Logro desbloqueado','Нове досягнення']
 };
 const control=document.createElement('button');control.type='button';control.className='shared-header-action notification-toggle';control.innerHTML=icon('bell',22);control.setAttribute('aria-label',label);control.setAttribute('aria-haspopup','dialog');control.setAttribute('aria-expanded','false');
 const panel=document.createElement('dialog');panel.className='notification-panel';panel.setAttribute('aria-label',label);
 panel.innerHTML='<div class="notification-grip"></div><header class="notification-head"><h2>'+escape(label)+'</h2><button type="button" data-notification-close aria-label="'+loc('Close','Cerrar','Закрити')+'">'+icon('x',22)+'</button></header><div class="notification-toolbar"><div class="notification-tabs"><button type="button" data-notification-tab="all" aria-pressed="true">'+loc('All','Todas','Усі')+'</button><button type="button" data-notification-tab="unread" aria-pressed="false"></button></div><button type="button" data-notification-readall aria-label="'+loc('Mark all as read','Marcar todo como leído','Позначити все прочитаним')+'" title="'+loc('Mark all as read','Marcar todo como leído','Позначити все прочитаним')+'">'+icon('check',18)+icon('check',18)+'</button></div><p class="notification-message" role="status" hidden></p><div class="notification-list"></div>'+(admin?'<details class="notification-queues"><summary>'+loc('Current work queues','Tareas actuales','Поточні завдання')+'</summary><div data-notification-queues></div></details>':'')+'<button class="notification-settings" type="button" data-notification-settings>'+icon('settings',17)+loc('Notification settings','Ajustes de notificaciones','Налаштування сповіщень')+'</button>';
 nav.insertBefore(control,nav.querySelector('.studio-profile-menu')||nav.firstChild);nav.append(panel);
 const list=panel.querySelector('.notification-list'),message=panel.querySelector('.notification-message'),markAll=panel.querySelector('[data-notification-readall]');
 let items=[],filter='all',loaded=false,sequence=0,returnFocusOnClose=true;
 const pending=receiptScopes.get(receiptScope)||new Map(),confirmed=new Set(),watching=new Set();
 receiptScopes.set(receiptScope,pending);
 const current=()=>nav.isConnected&&isCurrent();
 const status=(m='')=>{message.textContent=m;message.hidden=!m};
 const dateFormat=new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short'});
 const dayKey=ms=>new Date(ms).toDateString(),today=new Date(),yesterday=new Date(today);yesterday.setDate(today.getDate()-1);
 const category=e=>!Number.isFinite(e.at)?tr('Date unavailable','Fecha no disponible','Дата невідома'):dayKey(e.at)===dayKey(today.getTime())?tr('Today','Hoy','Сьогодні'):dayKey(e.at)===dayKey(yesterday.getTime())?tr('Yesterday','Ayer','Вчора'):tr('Earlier','Anteriores','Раніше');
 const syncMarkAll=()=>{markAll.disabled=items.every(e=>e.read||watching.has(e.key))};
 const draw=()=>{
  const unread=items.filter(e=>!e.read).length;control.innerHTML=icon('bell',22)+(unread?'<span class="notification-dot" aria-hidden="true"></span>':'');control.setAttribute('aria-label',label+(unread?' · '+unread:''));panel.querySelector('[data-notification-tab=unread]').textContent=tr('Unread','No leídas','Непрочитані')+(unread?' ('+unread+')':'');syncMarkAll();
  const visible=items.filter(e=>filter==='all'||!e.read);let previous='';
  list.innerHTML=visible.map(e=>{const def=labels[e.type];if(!def)return '';const group=category(e),heading=group===previous?'':'<p class="notification-date">'+escape(group)+'</p>';previous=group;
   return heading+'<button type="button" class="notification-row'+(e.read?'':' is-unread')+'" data-notification-key="'+escape(e.key)+'"><span class="notification-glyph">'+icon(def[0],21)+'</span><span class="notification-copy"><strong>'+escape(tr(...def.slice(1)))+'</strong>'+(e.subject?'<span>'+escape(e.subject)+'</span>':'')+(Number.isFinite(e.at)?'<small>'+escape(dateFormat.format(e.at))+'</small>':'')+'</span>'+(!e.read?'<span class="notification-unread" aria-label="'+loc('Unread','No leída','Непрочитане')+'"></span>':'')+'</button>';
  }).join('')||(loaded?'<p class="notification-empty">'+loc('No notifications here.','No hay notificaciones aquí.','Тут немає сповіщень.')+'</p>':'<p class="notification-empty">'+loc('Loading…','Cargando…','Завантаження…')+'</p>');
 };
 const queues={payment_review:['Payment review','Revisión de pagos','Перевірка оплат','payments'],orders_pending:['Pending orders','Pedidos pendientes','Очікують оплати','business'],homework_pending:['Homework awaiting feedback','Tareas pendientes','Домашні завдання','homework'],homework_reviewed:['Homework awaiting approval','Tareas por aprobar','Завдання на схвалення','homework'],mentorship_new:['Unpaid mentorship','Mentoría sin pagar','Неоплачене менторство','mentorship'],mentorship_paid:['Mentorship awaiting review','Mentoría por revisar','Менторство на розбір','mentorship'],payment_cases:['Payment cases','Casos de pago','Спірні платежі','payments'],privacy_requests:['Account closure requests','Cierre de cuentas','Запити на закриття акаунтів','students'],mail_failed:['Failed emails','Correos fallidos','Не надіслані листи','system'],playback_risk:['Unusual video activity','Actividad inusual','Незвична активність відео','system']};
 const load=async()=>{
  const ticket=++sequence;try{
   const response=await api('/account/notifications');if(!current()||ticket!==sequence)return;
   if(!Array.isArray(response.items))throw Error('Invalid notification feed');items=response.items.filter(e=>typeof e.key==='string'&&Object.hasOwn(labels,e.type)).map(e=>confirmed.has(e.key)?{...e,read:true}:e);loaded=true;status();draw();
  }catch{if(current()&&ticket===sequence){status(tr('Could not load notifications. Reopen to retry.','No se pudieron cargar. Vuelve a abrir.','Не вдалося завантажити. Відкрийте повторно.'));}}
  if(admin)try{const d=await api('/admin/attention');if(!current()||ticket!==sequence)return;const active=(d.items||[]).filter(x=>x.count>0&&x.enabled!==false&&queues[x.code]);panel.querySelector('[data-notification-queues]').innerHTML=active.map(x=>'<button type="button" class="notification-queue-row" data-notification-queue="'+escape(x.code)+'">'+escape(tr(...queues[x.code].slice(0,3)))+' <strong>'+Number(x.count)+'</strong></button>').join('')||'<p class="description">'+loc('No current tasks','No hay tareas','Немає поточних завдань')+'</p>';attentionSummary?.(active.length,active.map(x=>({group:queues[x.code][3],code:x.code,label:tr(...queues[x.code].slice(0,3)),count:Number(x.count)})));}catch{if(current()&&ticket===sequence){panel.querySelector('[data-notification-queues]').textContent=tr('Could not check queues','No se pudieron consultar','Не вдалося перевірити черги');attentionSummary?.(null,[]);}}
 };
 // Visiting a destination is independent of recording an inbox receipt.
 const read=async keys=>{
  if(!current())return;
  const fresh=keys.filter(k=>!pending.has(k));
  if(fresh.length){
   const request=api('/account/notifications/read','POST',{keys:fresh}).then(r=>{
    if(r?.ok!==true||!Array.isArray(r.read_keys))throw Error('Invalid read receipt');
    return new Set(r.read_keys.filter(k=>fresh.includes(k)));
   }).finally(()=>fresh.forEach(k=>pending.delete(k)));
   fresh.forEach(k=>pending.set(k,request));
  }
  const requests=[...new Set(keys.map(k=>pending.get(k)).filter(Boolean))];
  if(!requests.length)return;
  keys.forEach(k=>watching.add(k));syncMarkAll();
  const results=await Promise.allSettled(requests);if(!current())return;
  keys.forEach(k=>watching.delete(k));
  for(const r of results)if(r.status==='fulfilled')for(const k of r.value)confirmed.add(k);
  const changed=items.some(e=>!e.read&&confirmed.has(e.key));
  items=items.map(e=>confirmed.has(e.key)?{...e,read:true}:e);
  if(keys.some(k=>!confirmed.has(k)))status(tr('Could not save read status. Try again.','No se pudo guardar la lectura.','Не вдалося зберегти прочитання.'));else status();
  if(!changed){syncMarkAll();return}
  const focused=panel.open&&document.activeElement?.closest('[data-notification-key]')?.dataset.notificationKey;
  draw();
  if(focused)(list.querySelector('[data-notification-key="'+CSS.escape(focused)+'"]')||panel.querySelector('[data-notification-tab][aria-pressed=true]'))?.focus({preventScroll:true});
 };
 const closeForNavigation=()=>{returnFocusOnClose=false;panel.close()};
 const allowed=target=>/^#\/(?:admin\/[a-z]+|account\?tab=(?:reviews|achievements|orders|homework|profile)|study\/[1-9]\d*\?tab=homework|payment\/[1-9]\d*)$/.test(target||'');
 const go=(target,queueCode)=>{if(!current()||!allowed(target))return;closeForNavigation();if(admin&&activate&&target.startsWith('#/admin/'))activate(target.slice(8),queueCode);else location.hash=target;};
 control.onclick=()=>{if(panel.open)return;const r=control.getBoundingClientRect();panel.style.setProperty('--notification-top',Math.max(12,Math.min(r.bottom+8,innerHeight-240))+'px');panel.style.setProperty('--notification-right',Math.max(12,innerWidth-r.right)+'px');panel.showModal();control.setAttribute('aria-expanded','true');draw();void load()};
 panel.addEventListener('close',()=>{const restore=returnFocusOnClose;returnFocusOnClose=true;if(panel.open)return;control.setAttribute('aria-expanded','false');if(restore&&control.isConnected)control.focus({preventScroll:true})});
 panel.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!current()||!panel.open)return;e.stopPropagation();
  if(b.hasAttribute('data-notification-close')){panel.close();return}
  if(b.dataset.notificationTab){filter=b.dataset.notificationTab;panel.querySelectorAll('[data-notification-tab]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));draw();return}
  if(b.hasAttribute('data-notification-settings')){if(settings){closeForNavigation();settings()}else panel.close();return}
  if(b.dataset.notificationQueue){const q=queues[b.dataset.notificationQueue];if(q)go('#/admin/'+q[3],b.dataset.notificationQueue);return}
  if(b.hasAttribute('data-notification-readall')){void read(items.filter(x=>!x.read).map(x=>x.key));return}
  if(b.dataset.notificationKey){const item=items.find(x=>x.key===b.dataset.notificationKey);if(!item||!allowed(item.target))return;if(!item.read)void read([item.key]);go(item.target)}
 });
 panel.addEventListener('click',e=>{if(e.target!==panel)return;const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()});
 nav._notifications={load,open:()=>control.click()};draw();nav._notifications.initial=load();return nav._notifications;
}
