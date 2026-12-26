export async function renderStaff({api,esc,t,notice,askConfirmation,root,reload,assignment,current=()=>root.isConnected,copy=t}){
 if(!root)return;
 const active=()=>root.isConnected&&current();
 const bind=(el,event,fn)=>el?.addEventListener(event,async e=>{if(!active())return;try{await fn(e)}catch(err){if(active())notice(err.message)}});
 const busy=new WeakSet();
 const pendingText=copy('Saving…','Guardando…','Збереження…');
 const draftSaved=copy('Draft saved','Borrador guardado','Чернетку збережено');
 const feedbackSaved=copy('Feedback saved','Comentarios guardados','Відгук збережено');
 const unknownWrite=copy('Could not confirm this save. Check the saved version before trying again.','No se pudo confirmar el guardado. Comprueba la versión guardada antes de volver a intentarlo.','Не вдалося підтвердити збереження. Перевірте збережену версію, перш ніж повторити спробу.');
 async function saveRow(form,request,confirmed){
  if(busy.has(form)||!active()||!form.isConnected)return;
  busy.add(form);
  const fields=[...form.querySelectorAll('input,textarea')],button=form.querySelector('button[type=submit],button:not([type])');
  const status=form.querySelector('[data-staff-row-status]')||document.createElement('p');
  status.dataset.staffRowStatus='';status.className='meta';status.setAttribute('role','status');status.textContent=pendingText;
  form.append(status);form.setAttribute('aria-busy','true');
  fields.forEach(field=>field.readOnly=true);button.disabled=true;
  try{
   const receipt=await request();
   if(!active()||!form.isConnected)return;
   if(receipt?.ok!==true)throw Error(unknownWrite);
   confirmed(status);
  }catch(error){
   if(active()&&form.isConnected){status.setAttribute('role','alert');status.textContent=error?.message||unknownWrite}
  }finally{
   busy.delete(form);
   if(active()&&form.isConnected){fields.forEach(field=>field.readOnly=false);button.disabled=false;form.removeAttribute('aria-busy')}
  }
 }

 try{
  const security=await api('/staff/mfa/status');if(!active())return;
  if(!security.enabled){
   root.innerHTML='<section class="form"><h3>'+t('Secure your staff account','Protege tu cuenta')+'</h3><p>'+t('Set up an authenticator before accessing course work.','Configura un autenticador antes de acceder.')+'</p><form class="form" data-staff-setup><label>'+t('Current password','Contraseña actual')+'<input name="password" type="password" required class="field" autocomplete="current-password"></label><button class="btn btn-dark">'+t('Set up authenticator','Configurar autenticador')+'</button></form><div data-staff-mfa></div></section>';
   const setup=root.querySelector('[data-staff-setup]');
   bind(setup,'submit',async e=>{e.preventDefault();e.stopPropagation();const pw=new FormData(setup).get('password');setup.reset();const r=await api('/staff/mfa/setup','POST',{password:pw});if(!active())return;const mount=root.querySelector('[data-staff-mfa]');mount.innerHTML='<p>'+t('Add this secret to your authenticator app (time-based):','Añade este secreto a tu autenticador (por tiempo):')+'</p><code style="overflow-wrap:anywhere">'+esc(r.secret)+'</code><form class="form"><label>'+t('Current password','Contraseña actual')+'<input name="password" type="password" class="field" required autocomplete="current-password"></label><label>'+t('Six-digit authenticator code','Código de seis dígitos')+'<input name="otp" class="field" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6}"></label><button class="btn btn-dark">'+t('Enable MFA','Activar MFA')+'</button></form>';const form=mount.querySelector('form');bind(form,'submit',async e=>{e.preventDefault();e.stopPropagation();const f=Object.fromEntries(new FormData(form));form.reset();const result=await api('/staff/mfa/enable','POST',f);mount.innerHTML='<p>'+t('Save these recovery codes offline. They are displayed once.','Guarda estos códigos fuera de línea. Solo se muestran una vez.')+'</p><pre>'+esc(result.recovery_codes.join('\n'))+'</pre><button class="btn btn-dark" type="button" data-continue>'+t('I saved my codes','He guardado mis códigos')+'</button>';setup.remove();bind(mount.querySelector('[data-continue]'),'click',reload)})});return;
  }
  const securityForm='<section class="account-data-tools"><h3>'+t('Authenticator settings','Ajustes del autenticador')+'</h3><p>'+t('Disabling MFA signs you out. Active staff assignments require it to be set up again.','Desactivar MFA cierra sesión. Las asignaciones activas requieren configurarlo de nuevo.')+'</p><form class="form" data-staff-disable><label>'+t('Current password','Contraseña actual')+'<input name="password" class="field" type="password" autocomplete="current-password" required maxlength="128"></label><label>'+t('Authenticator or recovery code','Código de autenticador o recuperación')+'<input name="otp" class="field" autocomplete="one-time-code" required maxlength="30"></label><button type="submit" class="btn btn-outline">'+t('Disable authenticator','Desactivar autenticador')+'</button></form></section>';
  const attachSecurity=()=>{root.insertAdjacentHTML('beforeend',securityForm);const form=root.querySelector('[data-staff-disable]');bind(form,'submit',async e=>{e.preventDefault();e.stopPropagation();if(!askConfirmation(t('Disable your authenticator and sign out?','¿Desactivar el autenticador y cerrar sesión?')))return;const data=Object.fromEntries(new FormData(form));form.reset();await api('/staff/mfa/disable','POST',data);window.location.reload()})};
  if(!assignment){root.innerHTML='<p>'+t('Your staff assignment is no longer active. Your authenticator still protects this account.','Tu asignación ya no está activa. El autenticador sigue protegiendo esta cuenta.')+'</p>';attachSecurity();return}
  const d=await api('/staff/work');if(!active())return;
  root.innerHTML='<h3>'+esc(d.course.title)+' · '+esc(d.role)+'</h3><p class="meta">MFA ✓</p>';
  if(d.role==='editor'){
   root.insertAdjacentHTML('beforeend','<p>'+t('Edit unpublished lesson titles and durations. Publication remains with the owner.','Edita títulos y duración de borradores. Publica el propietario.')+'</p>'+(d.lessons.map(l=>'<form class="form item-row" data-draft="'+l.id+'"><label>'+t('Title','Título')+'<input name="title" maxlength="120" required class="field" value="'+esc(l.title)+'"></label><label>'+t('Duration · minutes','Duración · minutos')+'<input name="duration" type="number" min="1" max="600" value="'+l.duration+'" required class="field"></label><button class="btn btn-outline">'+t('Save draft details','Guardar detalles')+'</button></form>').join('')||'<p>'+t('No drafts assigned','No hay borradores')+'</p>'));
   for(const form of root.querySelectorAll('[data-draft]'))bind(form,'submit',async e=>{e.preventDefault();e.stopPropagation();if(busy.has(form))return;const l=d.lessons.find(l=>l.id===Number(form.dataset.draft)),f=new FormData(form),snapshot={title:String(f.get('title')).trim(),duration:Number(f.get('duration')),expected_title:l.title,expected_duration:l.duration,confirm:true};await saveRow(form,()=>api('/staff/lessons/'+l.id,'PUT',snapshot),status=>{
    // The backend stores exactly the trimmed title and numeric duration. Only
    // advance this row's optimistic-concurrency baseline after its own receipt.
    l.title=snapshot.title;l.duration=snapshot.duration;
    form.elements.title.value=form.elements.title.defaultValue=l.title;
    form.elements.duration.value=form.elements.duration.defaultValue=String(l.duration);
    status.textContent=draftSaved;
   })});
  }else{
   root.insertAdjacentHTML('beforeend','<p>'+t('Review linked homework. Only the owner may approve work, review private attachments, or change existing feedback.','Revisa tareas por enlace. Solo el propietario aprueba tareas, revisa archivos privados o cambia comentarios.')+'</p>'+(d.homework.map(h=>'<div class="item-row"><strong>'+esc(h.name)+' · '+esc(h.title)+'</strong>'+(h.private_attachment?'<p>'+t('Private attachment · owner review','Archivo privado · revisión del propietario')+'</p>':/^https:\/\//i.test(h.homework_url||'')?'<p><a href="'+esc(h.homework_url)+'" target="_blank" rel="noopener noreferrer">'+t('Open homework','Abrir tarea')+'</a></p>':'')+(h.feedback?'<p>'+esc(h.feedback)+'</p>':h.private_attachment?'':'<form class="form" data-review="'+h.user_id+':'+h.lesson_id+'"><textarea name="feedback" class="field" rows="4" maxlength="8000" required></textarea><button class="btn btn-dark">'+t('Send feedback','Enviar comentarios')+'</button></form>')+'</div>').join('')||'<p>'+t('No submitted homework','No hay tareas')+'</p>'));
   for(const form of root.querySelectorAll('[data-review]'))bind(form,'submit',async e=>{e.preventDefault();e.stopPropagation();if(busy.has(form)||!askConfirmation(t('Send this feedback to the student?','¿Enviar estos comentarios?')))return;const [uid,lid]=form.dataset.review.split(':'),h=d.homework.find(h=>String(h.user_id)===uid&&String(h.lesson_id)===lid),snapshot={feedback:String(new FormData(form).get('feedback')).trim(),expected_homework_url:h?.homework_url,confirm:true};await saveRow(form,()=>api('/staff/homework/'+uid+'/'+lid+'/review','POST',snapshot),status=>{
    // Feedback is immutable for delegated mentors. Remove just the confirmed
    // editor, never rerender or disturb another row's input/focus.
    h.feedback=snapshot.feedback;
    const saved=document.createElement('p');saved.textContent=h.feedback;
    const announcement=document.createElement('p');announcement.className='meta';announcement.setAttribute('role','status');announcement.textContent=feedbackSaved;
    form.replaceWith(saved,announcement);
   })});
  }
  attachSecurity();
 }catch(e){if(active())root.textContent=e.message}
}
