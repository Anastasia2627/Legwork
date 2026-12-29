import {icon,iconButton} from './ui-icons.js?v=20261213-tag';
import {skeletonMarkup} from './skeletons.js?v=20261226-purchases1';
// Owner-only Guru review. Reuses the mentorship split layout and existing authorization.
export async function mountHomeworkWorkspace(root,{api,esc:e,t,state,notice,askConfirmation,courses,lessons}){
 const tr=(en,es)=>e(t(en,es)),labels={pending:t('Awaiting review','Pendiente de revisión'),reviewed:t('Feedback provided','Comentarios enviados'),approved:t('Approved','Aprobada'),all:t('All','Todas')};
 const key=h=>h.user_id+'-'+h.lesson_id;
 const date=v=>v?new Date(v).toLocaleDateString(state.lang||'en'):'—';
 const chip=h=>'<span class="studio-status '+(h.review_status==='approved'?'is-success':h.review_status==='pending'?'is-warning':'is-neutral')+'">'+e(labels[h.review_status])+'</span>';
 const p={status:state.homeworkQueueStatus||'pending',q:'',course:'0',lesson:'0',from:'',to:'',offset:0};
 let data=null,busy=false,baseline='',request=0,selected=null;const reviewNav=(id)=>{const i=data.homework.findIndex(h=>key(h)===id);return '<div class="studio-review-stepper">'+iconButton('chevron-left',t('Previous submission','Entrega anterior'),'data-guru-open="'+(i>0?key(data.homework[i-1]):'')+'" '+(i<=0?'disabled':''))+'<span>'+(i+1)+' / '+data.homework.length+'</span>'+iconButton('chevron-right',t('Next submission','Siguiente entrega'),'data-guru-open="'+(i+1<data.homework.length?key(data.homework[i+1]):'')+'" '+(i+1>=data.homework.length?'disabled':''))+'</div>'};
 const btn=(label,attrs='',primary=false)=>'<button type="button" class="btn btn-small '+(primary?'btn-red':'btn-outline')+'" '+attrs+'>'+e(label)+'</button>';
 const editor=()=>root.querySelector('[data-guru-feedback]');
 const dirty=()=>!!editor()&&editor().value!==baseline;
 root._hasUnsavedHomework=()=>busy||dirty();
 const canLeave=()=>!busy&&(!dirty()||askConfirmation(t('Discard unsaved feedback changes?','¿Descartar cambios sin guardar?')));
 root.classList.add('studio-commerce','studio-mentorship-workspace');
 root.innerHTML='<div class="studio-commerce-head"><h3>'+tr('Homework','Tareas')+'</h3></div><div data-kpis></div><div data-filters></div><div data-queue></div>';
 const controls=root.querySelector('[data-filters]'),queue=root.querySelector('[data-queue]'),kpis=root.querySelector('[data-kpis]');
 const select=(name,values,chosen)=>'<select class="field" name="'+name+'">'+values.map(([k,v])=>'<option value="'+e(k)+'" '+(String(k)===String(chosen)?'selected':'')+'>'+e(v)+'</option>').join('')+'</select>';
 function filters(){
  const loc=(en,es,uk)=>e(state.lang==='uk'?uk:t(en,es));
  const courseOptions=[['0',t('All courses','Todos los cursos')],...courses.map(c=>[c.id,c.title])],lessonOptions=course=>[['0',t('All lessons','Todas las clases')],...lessons.filter(l=>course==='0'||String(l.course_id)===course).map(l=>[l.id,l.title])];
  controls.innerHTML='<div class="studio-commerce-tabs" role="group">'+Object.entries(labels).map(([k,l])=>'<button type="button" data-homework-status="'+k+'" aria-pressed="'+(p.status===k)+'">'+e(l)+'</button>').join('')+'</div><form class="studio-marketing-filters studio-homework-filter" data-compact-toolbar><div class="studio-compact-search"><input class="field" type="search" name="q" maxlength="160" value="'+e(p.q)+'" placeholder="'+loc('Search student','Buscar alumna','Пошук учениці')+'" aria-label="'+loc('Search student','Buscar alumna','Пошук учениці')+'"><button type="submit" class="studio-search-submit" aria-label="'+loc('Search','Buscar','Пошук')+'">'+icon('search',20)+'</button></div><button type="button" class="studio-filter-trigger" aria-label="'+loc('Filters','Filtros','Фільтри')+'">'+icon('filter',20)+'<span class="studio-filter-count" hidden></span></button><dialog class="studio-student-modal studio-homework-filter-sheet" aria-label="'+loc('Filters','Filtros','Фільтри')+'"><header><h2>'+loc('Filters','Filtros','Фільтри')+'</h2><button type="button" class="studio-dialog-close" data-close-filter aria-label="'+loc('Close','Cerrar','Закрити')+'">'+icon('x',20)+'</button></header><div class="studio-student-modal-fields"><label>'+loc('Course','Curso','Курс')+select('course',courseOptions,p.course)+'</label><label>'+loc('Lesson','Clase','Урок')+select('lesson',lessonOptions(p.course),p.lesson)+'</label><label>'+loc('From','Desde','Від')+'<input class="field" type="date" name="from" value="'+e(p.from)+'"></label><label>'+loc('To','Hasta','До')+'<input class="field" type="date" name="to" value="'+e(p.to)+'"></label></div><footer><button type="button" class="btn btn-outline" data-reset-filter>'+loc('Reset','Restablecer','Скинути')+'</button><button type="submit" class="btn btn-red">'+loc('Apply filters','Aplicar filtros','Застосувати')+'</button></footer></dialog></form>';
  controls.querySelectorAll('[data-homework-status]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();if(!canLeave())return;p.status=b.dataset.homeworkStatus;state.homeworkQueueStatus=p.status;p.offset=0;filters();void load()});
  const f=controls.querySelector('form'),sheet=f.querySelector('dialog'),trigger=f.querySelector('.studio-filter-trigger'),badge=trigger.querySelector('.studio-filter-count');
  const updateLessons=(course,lesson='0')=>{const old=f.elements.lesson;old.outerHTML=select('lesson',lessonOptions(course),lesson)};
  const restore=()=>{f.elements.course.value=p.course;updateLessons(p.course,p.lesson);f.elements.from.value=p.from;f.elements.to.value=p.to};
  const count=()=>{const n=Number(p.course!=='0')+Number(p.lesson!=='0')+Number(Boolean(p.from))+Number(Boolean(p.to));badge.hidden=!n;badge.textContent=String(n)};
  f.elements.course.onchange=()=>updateLessons(f.elements.course.value);trigger.onclick=()=>{restore();sheet.showModal()};sheet.querySelector('[data-close-filter]').onclick=()=>sheet.close();sheet.querySelector('[data-reset-filter]').onclick=()=>{f.elements.course.value='0';updateLessons('0');f.elements.from.value='';f.elements.to.value=''};
  sheet.addEventListener('close',()=>{restore();trigger.focus({preventScroll:true})});
  f.onsubmit=ev=>{ev.preventDefault();ev.stopPropagation();if(!canLeave())return;if(sheet.open&&f.elements.from.value&&f.elements.to.value&&f.elements.from.value>f.elements.to.value){f.elements.to.setCustomValidity(state.lang==='uk'?'Дата завершення має бути після початкової':t('End date must not precede start date','La fecha final no puede preceder a la inicial'));f.elements.to.reportValidity();f.elements.to.setCustomValidity('');return}p.q=f.elements.q.value;if(sheet.open){for(const k of ['course','lesson','from','to'])p[k]=f.elements[k].value;sheet.close()}p.offset=0;count();void load()};
  count();
 }
 function table(){
  selected=null;baseline='';kpis.hidden=false;controls.hidden=false;root.classList.remove('is-reviewing');
  queue.innerHTML=(data.homework.length?'<div class="studio-table-wrap" tabindex="0"><table class="studio-commerce-table studio-review-table studio-responsive-list" role="table"><thead role="rowgroup"><tr role="row">'+[t('Student','Alumna'),t('Lesson','Clase'),t('Submitted','Enviado'),t('Status','Estado'),''].map(l=>'<th scope="col" role="columnheader">'+e(l)+'</th>').join('')+'</tr></thead><tbody role="rowgroup">'+data.homework.map(h=>'<tr role="row"><td role="cell" class="studio-list-identity"><button type="button" data-guru-open="'+key(h)+'" class="studio-commerce-link studio-mentor-student"><span class="studio-student-avatar">'+e((h.name||h.email||'?').slice(0,1).toUpperCase())+'</span><span><strong>'+e(h.name||h.email)+'</strong><small>'+e(h.email)+'</small></span></button></td><td role="cell" class="studio-list-fact studio-review-lesson"><span class="studio-list-fact-label" aria-hidden="true">'+tr('Lesson','Clase')+'</span><strong>'+e(h.lesson)+'</strong><small>'+e(h.course)+'</small></td><td role="cell" class="studio-list-fact"><span class="studio-list-fact-label" aria-hidden="true">'+tr('Submitted','Enviado')+'</span>'+e(date(h.submitted_at))+'</td><td role="cell" class="studio-list-fact"><span class="studio-list-fact-label" aria-hidden="true">'+tr('Status','Estado')+'</span>'+chip(h)+'</td><td role="cell" class="studio-list-actions">'+iconButton('chevron-right',t('Review','Revisar'),'data-guru-open="'+key(h)+'"')+'</td></tr>').join('')+'</tbody></table></div>':'<p class="studio-commerce-empty">'+tr('No matching submissions','No hay tareas')+'</p>')+(data.count&&(p.offset||data.has_more)?'<div class="studio-commerce-pager">'+iconButton('chevron-left',t('Previous','Anterior'),'data-guru-page="-1" '+(!p.offset?'disabled':''))+'<span>'+ (data.count?p.offset+1:0)+'–'+Math.min(p.offset+data.homework.length,data.count)+' / '+data.count+'</span>' +iconButton('chevron-right',t('Next','Siguiente'),'data-guru-page="1" '+(!data.has_more?'disabled':''))+'</div>':'');
 }
 async function load(){
  const n=++request;selected=null;baseline='';queue.setAttribute('aria-busy','true');if(!data)queue.innerHTML=skeletonMarkup('panel',t('Loading…','Cargando…'));
  try{const r=await api('/admin/homework?'+new URLSearchParams({...p,limit:'25',offset:String(p.offset)}));if(n!==request||!root.isConnected)return;if(!Array.isArray(r?.homework))throw new TypeError();
   data=r;
   for(const tab of controls.querySelectorAll('[data-homework-status]')){
    const key=tab.dataset.homeworkStatus,total=r.totals?.[key];
    tab.textContent=labels[key];
    if(Number.isInteger(total)){
     const count=document.createElement('span');count.className='review-count';count.textContent=String(total);tab.append(' ',count);
    }
   }
   table()}catch(err){if(n===request){queue.innerHTML='<p role="alert">'+e(err instanceof TypeError?t('Could not load assignments.','No se pudieron cargar las tareas.'):err.message)+'</p>'+btn(t('Try again','Reintentar'),'data-guru-retry')}}finally{if(n===request)queue.removeAttribute('aria-busy')}
 }
 function material(h){
  const raw=String(h.homework_url||''),privatePath='/api/learning/homework-files/'+h.user_id+'/'+h.lesson_id+'/download';
  if(raw===privatePath)return '<div class="studio-review-material-empty"><p>'+tr('Private attachment','Archivo privado')+'</p><a class="btn btn-outline" href="'+e(privatePath)+'">'+tr('Download private attachment','Descargar archivo privado')+'</a></div>';
  try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password){
  let id='';if(['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname)){if(u.pathname==='/watch')id=u.searchParams.get('v')||'';else if(/^\/(?:shorts|embed)\//.test(u.pathname))id=u.pathname.split('/')[2]||''}else if(u.hostname==='youtu.be')id=u.pathname.slice(1);
  const link='<a class="btn btn-outline btn-small" href="'+e(u.href)+'" target="_blank" rel="noopener noreferrer">'+tr('Open original submission','Abrir entrega original')+'</a>';
  return /^[A-Za-z0-9_-]{11}$/.test(id)?'<div class="studio-review-video"><iframe title="'+tr('Student video','Vídeo de la alumna')+'" src="https://www.youtube-nocookie.com/embed/'+id+'" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"></iframe></div>'+link:'<div class="studio-review-material-empty"><p>'+tr('Open the submitted material in its original source','Abre el material en su fuente original')+'</p>'+link+'</div>';
 }}catch{}
  return '<p>'+tr('No supported material link','Sin enlace compatible')+'</p>';
 }
 function open(id){
  if(!canLeave())return;const h=data.homework.find(h=>key(h)===id);if(!h)return;selected=id;kpis.hidden=true;controls.hidden=true;root.classList.add('is-reviewing');
  const scroll=queue.querySelector('.studio-mentor-nav')?.scrollTop||0;
  queue.innerHTML='<div class="studio-mentor-split"><aside class="studio-mentor-nav"><div class="studio-mentor-nav-head">'+btn(t('All submissions','Todas las tareas'),'data-guru-back')+reviewNav(id)+'</div>'+data.homework.map(r=>'<button type="button" class="studio-mentor-nav-row" data-guru-open="'+key(r)+'" aria-current="'+(key(r)===id)+'"><strong>'+e(r.name||r.email)+'</strong><small>'+e(r.lesson)+' · '+e(date(r.submitted_at))+'</small>'+chip(r)+'</button>').join('')+'</aside><section class="studio-mentor-editor"><header><div class="studio-mentor-student"><span class="studio-student-avatar">'+e((h.name||h.email||'?').slice(0,1).toUpperCase())+'</span><div><h3>'+e(h.name||h.email)+'</h3><small>'+e(h.course)+' · Guru · '+e(h.lesson)+'</small></div></div>'+chip(h)+'</header><div class="studio-homework-review-materials"><div class="studio-mentor-material">'+material(h)+'</div><aside class="studio-homework-assignment"><h3>'+tr('Assignment','Tarea')+'</h3><strong>'+e(h.lesson)+'</strong><p class="meta">'+tr('Submitted','Enviado')+' · '+e(date(h.submitted_at))+'</p>'+(h.assignment?'<p>'+e(h.assignment)+'</p>':'')+'</aside></div><form class="form studio-mentor-feedback"><label>'+tr('Instructor feedback','Comentarios de la profesora')+'<textarea class="field" data-guru-feedback name="feedback" maxlength="8000" rows="7">'+e(h.draft_feedback??h.feedback??'')+'</textarea></label><div class="studio-mentor-savebar"><span role="status" data-guru-save-status></span>'+btn(t('Save draft','Guardar borrador'),'data-guru-draft')+'<button type="submit" class="btn btn-red">'+tr('Send feedback','Enviar comentarios')+'</button>'+(!h.approved&&h.feedback&&h.completed?btn(t('Approve homework','Aprobar tarea'),'data-guru-approve'):h.approved?btn(t('Revoke approval','Retirar aprobación'),'data-guru-revoke'):'')+'</div></form></section></div>';
  queue.querySelector('.studio-mentor-nav').scrollTop=scroll;const f=queue.querySelector('form'),field=editor(),status=f.querySelector('[data-guru-save-status]');let revision=h.draft_revision||0;baseline=field.value;
  const sync=()=>{f.querySelector('[data-guru-draft]').disabled=busy||!dirty();f.querySelector('[type=submit]').disabled=busy||!field.value.trim();status.textContent=dirty()?t('Unsaved changes','Cambios sin guardar'):h.draft_feedback!=null?t('Draft saved','Borrador guardado'):''};
  field.addEventListener('input',sync);sync();
  const run=async action=>{
   if(busy)return;if(action==='send'&&(!field.value.trim()||!askConfirmation(t('Send feedback to the student?','¿Enviar comentarios a la alumna?'))))return;
   if(['approve','revoke'].includes(action)&&(dirty()||h.draft_feedback!=null)){notice(t('Send or resolve the feedback draft before changing approval.','Envía o resuelve el borrador antes de cambiar la aprobación.'));return}
   if(['approve','revoke'].includes(action)&&!askConfirmation(t('Confirm the homework approval change?','¿Confirmar el cambio de aprobación?')))return;
   const value=field.value;busy=true;field.readOnly=true;f.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent=t('Saving…','Guardando…');
   try{const path='/admin/homework/'+h.user_id+'/'+h.lesson_id;
    if(action==='draft'){const r=await api(path+'/draft','PUT',{feedback:value,expected_revision:revision});revision=r.revision;h.draft_revision=revision;h.draft_feedback=value;baseline=value;sync()}
    else if(action==='send'){await api(path+'/review','POST',{feedback:value,expected_draft_revision:revision});baseline=value;notice(t('Feedback sent','Comentarios enviados'));await load()}
    else{await api(path+'/approve','POST',{approved:action==='approve'});notice(t('Approval updated','Aprobación actualizada'));await load()}
   }catch(err){status.textContent=err.message;notice(err.message)}finally{busy=false;field.readOnly=false;f.querySelectorAll('button').forEach(b=>b.disabled=false);if(f.isConnected)sync()}
  };
  f.onsubmit=ev=>{ev.preventDefault();ev.stopPropagation();void run('send')};f.querySelector('[data-guru-draft]').onclick=()=>run('draft');f.querySelector('[data-guru-approve]')?.addEventListener('click',()=>run('approve'));f.querySelector('[data-guru-revoke]')?.addEventListener('click',()=>run('revoke'));
 }
 queue.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.guruOpen)return open(b.dataset.guruOpen);if(b.hasAttribute('data-guru-back')&&canLeave())return table();if(b.dataset.guruPage&&canLeave()){p.offset=Math.max(0,p.offset+25*Number(b.dataset.guruPage));void load()}if(b.hasAttribute('data-guru-retry'))void load()});
 filters();await load();
}
