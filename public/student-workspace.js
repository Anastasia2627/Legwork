// Student workspace presentation; access and earned awards come from the server.
import {workspaceGlyph,icon} from './ui-icons.js?v=20261213-tag';
export const workspaceIcon=name=>workspaceGlyph(name);
const symbols=['star','award','flame','sparkles','heart','trophy'];
export function medal(id,earned){
 const n=Math.abs(Number(id)||0),symbol=icon(symbols[n%symbols.length],24).replace('<svg ','<svg x="20" y="20" ');const signature=String(n).split('').map((digit,i)=>'<circle cx="'+(16+i*32/Math.max(5,String(n).length))+'" cy="51" r="'+(1+Number(digit)/8)+'" fill="currentColor" stroke="none"/>').join('');
 return '<svg class="legwork-medal '+(earned?'is-earned':'is-locked')+'" aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="medal-face" d="M23 3h18l20 20v18L41 61H23L3 41V23Z"/><path class="medal-edge" d="M24 7h16l17 17v16L40 57H24L7 40V24Z"/><circle class="medal-ring" cx="32" cy="32" r="22"/><path class="medal-detail" d="M12 32h4m32 0h4M32 12v4m0 32v4"/><g class="medal-symbol">'+symbol+'</g><g class="medal-signature">'+signature+'</g></svg>';
}
export function metricStrip(items,esc){return '<div class="student-stat-strip">'+items.map(([label,value])=>'<div><span>'+esc(label)+'</span><strong>'+esc(value??'—')+'</strong></div>').join('')+'</div>'}
export function activityMap(a,{t,esc,lang}){
 if(!Array.isArray(a?.activity_days)||a.activity_timezone!=='UTC'||!a.activity_start||!a.activity_today)return '<p class="description">'+t('Activity history is unavailable.','El historial de actividad no está disponible.')+'</p>';
 const active=new Set(a.activity_days),today=Date.parse(a.activity_today+'T00:00:00Z'),end=new Date(today),monday=today-((end.getUTCDay()+6)%7)*86400000,start=monday-77*86400000,count=Math.min(84,Math.max(0,Math.floor((today-start)/86400000)+1));
 if(!Number.isFinite(count)||!count)return '';
 const fmt=new Intl.DateTimeFormat(lang||'en',{dateStyle:'full',timeZone:'UTC'}),month=new Intl.DateTimeFormat(lang||'en',{month:'short',timeZone:'UTC'}),weekday=new Intl.DateTimeFormat(lang||'en',{weekday:'short',timeZone:'UTC'});
 let cells='',months='';
 for(let i=0;i<count;i++){const date=new Date(start+i*86400000),key=date.toISOString().slice(0,10),yes=active.has(key),description=fmt.format(date)+' · '+(yes?t('Activity recorded','Actividad registrada'):t('No recorded activity','Sin actividad registrada'))+' · UTC';cells+='<button type="button" class="student-heat-cell'+(yes?' has-activity':'')+'" data-heat-day="'+key+'" aria-label="'+esc(description)+'" title="'+esc(description)+'" '+(key===a.activity_today?'aria-current="date"':'')+'></button>';if(i%7===0&&(i===0||date.getUTCDate()<=7))months+='<span style="grid-column:'+(Math.floor(i/7)+1)+'">'+esc(month.format(date))+'</span>'}
 return '<section class="student-activity-surface"><div class="account-section-head"><h3>'+t('Practice activity','Actividad de práctica')+'</h3><small>'+t('Last 12 weeks','Últimas 12 semanas')+' · UTC</small></div><div class="student-heat-scroll" tabindex="0" aria-label="'+t('Activity calendar','Calendario de actividad')+'"><div class="student-heat-layout"><div></div><div class="student-heat-months" style="--heat-weeks:'+12+'">'+months+'</div><div class="student-heat-days">'+Array.from({length:7},(_,i)=>'<span>'+esc(weekday.format(new Date(start+i*86400000)))+'</span>').join('')+'</div><div class="student-heat-grid" style="--heat-weeks:'+12+'">'+cells+'</div></div></div><div class="student-heat-footer"><span role="status" data-heat-description>'+t('Recorded days only, not training time.','Solo días registrados, no tiempo de práctica.')+'</span><span class="student-heat-key"><i></i>'+t('No activity','Sin actividad')+' <i class="has-activity"></i>'+t('Recorded','Registrada')+'</span></div></section>';
}
const awardCopy=(lang,en,es,uk)=>lang==='uk'?uk:lang==='es'?es:en;
function collectionMedal(id,earned){
 const n=Math.abs(Number(id)||0),symbol=icon(earned===true?symbols[n%symbols.length]:earned===false?'lock':'info',28).replace('<svg ','<svg x="31" y="21" ');
 return '<svg class="collection-medal '+(earned===true?'is-earned':earned===false?'is-locked':'is-unknown')+'" viewBox="0 0 90 96" aria-hidden="true"><path class="collection-ribbon" d="M25 54L20 91L42 81L45 63L48 81L70 91L65 54Z"/><circle class="collection-medal-rim" cx="45" cy="35" r="32"/><circle class="collection-medal-face" cx="45" cy="35" r="26"/><circle class="collection-medal-inner" cx="45" cy="35" r="22"/>'+symbol+'</svg>';
}
const DAY=86400000;
function validDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const ms=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value?ms:null;
}
function monthBounds(a){
 if(a?.activity_timezone!=='UTC'||!Array.isArray(a.activity_days))return null;
 const first=validDate(a.activity_start),last=validDate(a.activity_today);
 if(first===null||last===null||first>last||a.activity_days.some(d=>{const ms=validDate(d);return ms===null||ms<first||ms>last}))return null;
 const key=ms=>{const d=new Date(ms);return d.getUTCFullYear()*12+d.getUTCMonth()};
 return {first,last,min:key(first),max:key(last),active:new Set(a.activity_days)};
}
const knownCount=value=>Number.isSafeInteger(value)&&value>=0;
function awardCollection(a){
 const full=Array.isArray(a?.badge_collection),legacy=!full&&Array.isArray(a?.badges),raw=full?a.badge_collection:legacy?a.badges:[],seen=new Set(),items=[];
 for(const b of raw){if(!b||!Number.isSafeInteger(b.lesson_id)||b.lesson_id<=0||typeof b.title!=='string'||!b.title.trim()||seen.has(b.lesson_id))continue;seen.add(b.lesson_id);items.push(full?b:{...b,earned:true,completed:true,homework_submitted:true})}
 return {items,known:full&&items.length===raw.length&&items.every(b=>typeof b.earned==='boolean')};
}
function activityDay(date,bounds,lang){
 const loc=(en,es,uk)=>awardCopy(lang,en,es,uk),iso=date.toISOString().slice(0,10),known=date.getTime()>=bounds.first&&date.getTime()<=bounds.last,recorded=known&&bounds.active.has(iso);
 const status=recorded?loc('Activity recorded','Actividad registrada','Активність зафіксована'):known?loc('No recorded activity','Sin actividad registrada','Немає зафіксованої активності'):date.getTime()>bounds.last?loc('Upcoming day','Día futuro','Майбутній день'):loc('Outside available history','Fuera del historial','Поза доступною історією');
 const description=new Intl.DateTimeFormat(lang||'en',{dateStyle:'full',timeZone:'UTC'}).format(date)+' · '+status+' · UTC';
 return {iso,known,recorded,description};
}
function recentWeek(a,{esc,lang}){
 const bounds=monthBounds(a);if(!bounds)return '';
 const loc=(en,es,uk)=>esc(awardCopy(lang,en,es,uk)),start=bounds.last-6*DAY,week=new Intl.DateTimeFormat(lang||'en',{weekday:'short',timeZone:'UTC'}),range=new Intl.DateTimeFormat(lang||'en',{day:'numeric',month:'short',timeZone:'UTC'});
 const cells=Array.from({length:7},(_,i)=>{const date=new Date(start+i*DAY),d=activityDay(date,bounds,lang);return '<div class="award-week-cell" role="listitem" aria-label="'+esc(d.description)+'" title="'+esc(d.description)+'"'+(d.iso===a.activity_today?' aria-current="date"':'')+'><span aria-hidden="true">'+esc(week.format(date))+'</span><i class="'+(d.recorded?'has-activity':!d.known?'is-unknown':'')+'" aria-hidden="true">'+(d.recorded?icon('check',14):!d.known?'–':'')+'</i></div>'}).join('');
 const dates=range.formatRange?range.formatRange(new Date(start),new Date(bounds.last)):range.format(new Date(start))+' – '+range.format(new Date(bounds.last));
 return '<div class="award-week-head"><span>'+loc('Last 7 days','Últimos 7 días','Останні 7 днів')+' · UTC</span><span>'+esc(dates)+'</span></div><div class="award-recent-week" role="list" aria-label="'+loc('Recorded activity over the last seven days','Actividad registrada de los últimos siete días','Зафіксована активність за останні сім днів')+'">'+cells+'</div>';
}
export function achievementMonth(a,offset,{esc,lang}){
 const bounds=monthBounds(a);if(!bounds)return '';
 const loc=(en,es,uk)=>esc(awardCopy(lang,en,es,uk)),key=Math.max(bounds.min,Math.min(bounds.max,bounds.max+offset)),year=Math.floor(key/12),month=key%12,first=new Date(Date.UTC(year,month,1)),end=new Date(Date.UTC(year,month+1,0)).getUTCDate(),leading=(first.getUTCDay()+6)%7;
 const fmt=new Intl.DateTimeFormat(lang||'en',{month:'long',year:'numeric',timeZone:'UTC'}),week=new Intl.DateTimeFormat(lang||'en',{weekday:'short',timeZone:'UTC'});
 const weekdays=Array.from({length:7},(_,i)=>'<small class="award-weekday">'+esc(week.format(new Date(Date.UTC(2026,0,5+i))))+'</small>').join('');
 const cells=Array.from({length:leading},()=>'<span aria-hidden="true"></span>').join('')+Array.from({length:end},(_,i)=>{const date=new Date(Date.UTC(year,month,i+1)),d=activityDay(date,bounds,lang),description=esc(d.description);
 return '<button type="button" class="award-day'+(d.recorded?' has-activity':'')+(!d.known?' is-unknown':'')+'" data-heat-day="'+d.iso+'" aria-label="'+description+'" title="'+description+'"'+(d.iso===a.activity_today?' aria-current="date"':'')+'>'+String(i+1)+'</button>'}).join('');
 return '<div class="award-calendar-head"><h3>'+loc('Practice activity','Actividad de práctica','Активність практики')+'</h3><div class="award-month-controls"><button type="button" data-award-month="-1" aria-label="'+loc('Previous month','Mes anterior','Попередній місяць')+'"'+(key===bounds.min?' disabled':'')+'>'+icon('chevron-left',18)+'</button><strong aria-live="polite">'+esc(fmt.format(first))+'</strong><button type="button" data-award-month="1" aria-label="'+loc('Next month','Mes siguiente','Наступний місяць')+'"'+(key===bounds.max?' disabled':'')+'>'+icon('chevron-right',18)+'</button></div></div><div class="award-calendar-grid">'+weekdays+cells+'</div><div class="award-calendar-legend"><span><i class="has-activity"></i>'+loc('Recorded','Registrada','Зафіксовано')+'</span><span><i></i>'+loc('No activity','Sin actividad','Без активності')+'</span><span><i class="is-unknown"></i>'+loc('Outside history','Fuera del historial','Поза історією')+'</span></div><p class="award-calendar-description" data-heat-description role="status">'+loc('Recorded activity days, not training time','Días registrados, no tiempo de práctica','Дні зафіксованої активності, а не час тренування')+' · UTC</p>';
}
export function achievementMarkup(a,{t,esc,lang}){
 const loc=(en,es,uk)=>esc(awardCopy(lang,en,es,uk)),collection=awardCollection(a),earned=collection.items.filter(b=>b.earned===true),other=collection.items.filter(b=>b.earned!==true);
 const streak=knownCount(a?.streak)?a.streak:'—',completed=knownCount(a?.completed)?a.completed:'—';
 const days=typeof streak==='number'?' <small>'+loc(streak===1?'day':'days',streak===1?'día':'días','дн.')+'</small>':'';
 const status=b=>b.earned===true?loc('Unlocked','Desbloqueada','Отримано'):b.earned===false?loc('Locked','Bloqueada','Заблоковано'):loc('Status unavailable','Estado no disponible','Статус недоступний');
 const medals=items=>'<div class="legwork-medal-grid">'+items.map(b=>'<button type="button" class="legwork-medal-item" data-award-id="'+b.lesson_id+'" aria-label="'+esc(b.title)+' · '+status(b)+'">'+collectionMedal(b.lesson_id,b.earned)+'<strong data-no-i18n title="'+esc(b.title)+'">'+esc(b.title)+'</strong><small>'+status(b)+'</small></button>').join('')+'</div>';
 const title=loc('Achievements','Logros','Досягнення'),empty=collection.known?loc('Your lesson awards will appear here.','Tus premios de clase aparecerán aquí.','Тут з’являться нагороди за уроки.'):loc('Award collection is not fully available.','La colección de premios no está disponible por completo.','Колекція нагород доступна не повністю.');
 return '<div class="student-achievements"><h2>'+title+'</h2><div class="award-editorial-layout"><section class="award-hero"><div class="overview-metrics award-editorial-metrics"><div class="overview-metric award-streak"><small>'+icon('flame',18)+loc('Current streak','Racha actual','Поточна серія')+'</small><strong>'+esc(streak)+days+'</strong></div><div class="overview-metric award-completed"><small>'+loc('Completed lessons','Clases completadas','Завершені уроки')+'</small><strong>'+esc(completed)+'</strong></div></div>'+recentWeek(a,{esc,lang})+'</section><section class="award-collection award-earned"><div class="overview-section-head"><h3>'+loc('My collection','Mi colección','Моя колекція')+'</h3><small class="award-collection-count">'+(collection.known?'<b>'+earned.length+'</b> / '+collection.items.length:earned.length?'<b>'+earned.length+'</b> '+loc('unlocked','desbloqueadas','отримано'):'—')+'</small></div>'+(earned.length?medals(earned)+(!collection.known?'<p class="description">'+empty+'</p>':''):'<div class="legwork-medal-grid"><p class="description">'+(collection.known&&other.length?loc('No awards unlocked yet.','Aún no hay premios desbloqueados.','Поки немає отриманих нагород.') : empty)+'</p></div>')+'</section><section class="award-calendar" id="awardCalendar">'+(achievementMonth(a,0,{esc,lang})||'<h3>'+loc('Practice activity','Actividad de práctica','Активність практики')+'</h3><p class="description">'+loc('Activity history is unavailable.','El historial de actividad no está disponible.','Історія активності недоступна.')+'</p>')+'</section>'+(other.length?'<section class="award-collection award-locked"><div class="overview-section-head"><h3>'+(other.every(b=>b.earned===false)?loc('Remaining awards','Premios restantes','Решта нагород'):loc('Other awards','Otros premios','Інші нагороди'))+'</h3><small>'+other.length+'</small></div>'+medals(other)+'</section>':'')+'</div><dialog class="student-award-dialog studio-student-modal" aria-label="'+loc('Achievement details','Detalles del logro','Деталі досягнення')+'"></dialog></div>';
}
// Client-only validation in a native profile dialog must be in its top
// layer. The owner/Studio forms keep their existing separate behavior.
function profileValidationFields(form){
 if(form.id==='passwordForm')return form.elements.new_password.value===form.elements.confirm_password.value?[]:[form.elements.confirm_password];
 if(form.id==='manageDeviceForm'){
  const choices=[...form.querySelectorAll('[data-device-choice]')],chosen=choices.filter(c=>c.value);
  return chosen.length===1?[]:chosen.length?chosen:choices.slice(0,1);
 }
 return [];
}
function clearProfileValidationMarks(form){
 const alert=form.querySelector('[data-profile-validation]');if(!alert)return;
 for(const field of form.querySelectorAll('[data-profile-validation-invalid]')){
  field.removeAttribute('data-profile-validation-invalid');field.removeAttribute('aria-invalid');
  const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==alert.id);
  if(ids.length)field.setAttribute('aria-describedby',ids.join(' '));else field.removeAttribute('aria-describedby');
 }
}
function markProfileValidation(form,fields){
 const alert=form.querySelector('[data-profile-validation]');if(!alert)return;
 clearProfileValidationMarks(form);
 for(const field of fields){
  field.setAttribute('data-profile-validation-invalid','');field.setAttribute('aria-invalid','true');
  const ids=new Set((field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));ids.add(alert.id);
  field.setAttribute('aria-describedby',[...ids].join(' '));
 }
}
function clearProfileValidation(form){
 const alert=form.querySelector('[data-profile-validation]');if(!alert)return;
 clearProfileValidationMarks(form);alert.hidden=true;alert.textContent='';
}
export function showStudentProfileValidation(form,message){
 const alert=form.querySelector('[data-profile-validation]');
 if(!alert||!form.closest('.student-profile-dialog[open]'))return false;
 const fields=profileValidationFields(form),first=fields[0];
 const row=first?.closest('.student-setting-row,label');
 if(row?.parentElement===form)row.before(alert);
 markProfileValidation(form,fields);alert.hidden=false;alert.textContent=message;
 if(first){first.focus();alert.scrollIntoView({block:'nearest',behavior:'instant'})}
 else{alert.tabIndex=-1;alert.focus()}
 return true;
}
function refreshProfileValidation(form){
 if(!form)return;
 const alert=form.querySelector('[data-profile-validation]');if(!alert||alert.hidden)return;
 const fields=profileValidationFields(form);
 if(!fields.length)clearProfileValidation(form);else markProfileValidation(form,fields);
}
export function bindStudentWorkspace(root,{achievement,t,esc,askConfirmation,lang='en'}){
 if(!root)return;
 let monthOffset=0;
 const loc=(en,es,uk)=>esc(awardCopy(lang,en,es,uk));
 root.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.awardMonth){const calendar=root.querySelector('#awardCalendar'),bounds=monthBounds(achievement);if(!calendar||!bounds)return;monthOffset=Math.max(bounds.min-bounds.max,Math.min(0,monthOffset+Number(b.dataset.awardMonth)));calendar.innerHTML=achievementMonth(achievement,monthOffset,{esc,lang});(calendar.querySelector('[data-award-month="'+b.dataset.awardMonth+'"]:not(:disabled)')||calendar.querySelector('[data-award-month]:not(:disabled)'))?.focus({preventScroll:true});return}
  if(b.dataset.heatDay){const status=root.querySelector('[data-heat-description]');if(status)status.textContent=b.getAttribute('aria-label');return}
  if(b.dataset.awardId){const a=awardCollection(achievement).items.find(x=>Number(x.lesson_id)===Number(b.dataset.awardId)),d=root.querySelector('.student-award-dialog');if(!a||!d)return;
   const earnedAt=Number.isFinite(a.earned_at)&&Number.isFinite(new Date(a.earned_at).getTime())?new Date(a.earned_at):null;
   const criteria=value=>value===true?loc('Done','Hecho','Виконано'):value===false?loc('Not yet','Todavía no','Ще ні'):loc('Unknown','Desconocido','Невідомо');
   d.innerHTML='<div class="student-award-content"><button class="award-close" type="button" data-close-award aria-label="'+loc('Close','Cerrar','Закрити')+'">'+icon('x',22)+'</button>'+collectionMedal(a.lesson_id,a.earned)+'<h2 data-no-i18n>'+esc(a.title)+'</h2><p>'+loc('Complete the lesson and attach homework.','Completa la clase y adjunta la tarea.','Завершіть урок та надішліть домашнє завдання.')+'</p>'+(a.earned===true?'<small>'+loc('Unlocked','Desbloqueada','Отримано')+(earnedAt?' · '+esc(new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeZone:'UTC'}).format(earnedAt)):'')+'</small>':'')+'<div class="student-award-criteria"><span>'+loc('Lesson completed','Clase completada','Урок завершено')+'</span><strong>'+criteria(a.completed)+'</strong><span>'+loc('Homework submitted','Tarea entregada','Завдання надіслано')+'</span><strong>'+criteria(a.homework_submitted)+'</strong></div><button class="btn btn-dark" type="button" data-close-award>'+loc('Close','Cerrar','Закрити')+'</button></div>';d.querySelectorAll('[data-close-award]').forEach(x=>x.onclick=()=>d.close());d.showModal();return}

  if(b.dataset.profileDialog){const dialog=root.querySelector('#'+b.dataset.profileDialog),parent=b.closest('dialog');if(dialog?.tagName==='DIALOG'&&!dialog.open){if(parent?.open)parent.close();dialog.showModal()}return}
  if(b.hasAttribute('data-profile-close')){const d=b.closest('dialog');if(d&&(!d.dataset.dirty||askConfirmation(t('Discard unsaved changes?','¿Descartar cambios sin guardar?'))))d.close()}
 });
 root.addEventListener('focusin',ev=>{if(ev.target.matches('[data-heat-day]')){const status=root.querySelector('[data-heat-description]');if(status)status.textContent=ev.target.getAttribute('aria-label')}});
 for(const d of root.querySelectorAll('.student-profile-dialog')){
  d.addEventListener('input',ev=>{d.dataset.dirty='true';refreshProfileValidation(ev.target.closest('form'))});
  d.addEventListener('change',ev=>refreshProfileValidation(ev.target.closest('form')));
  d.addEventListener('cancel',ev=>{if(d.dataset.dirty&&!askConfirmation(t('Discard unsaved changes?','¿Descartar cambios sin guardar?')))ev.preventDefault()});
  d.addEventListener('close',()=>{d.querySelectorAll('form').forEach(form=>{form.reset();clearProfileValidation(form)});delete d.dataset.dirty});
 }
}
