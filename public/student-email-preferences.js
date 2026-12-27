import {icon} from './ui-icons.js?v=20261213-tag';
// Email verification and recorded marketing consents are independent reads.
// A failed or malformed list is not proof of an empty list or email status.
export function validEmailPreferences(response){
 const entries=response?.entries;
 if(!Array.isArray(entries))return null;
 const purposes=new Set(['newsletter','book','free-lesson']),seen=new Set();
 for(const row of entries){
  if(!row||!purposes.has(row.purpose)||seen.has(row.purpose)||typeof row.consent_at!=='string'||!row.consent_at.trim()||
    !(row.unsubscribed_at===null||(typeof row.unsubscribed_at==='string'&&row.unsubscribed_at.trim())))return null;
  seen.add(row.purpose);
 }
 return entries;
}
const unavailableCopy=(verified,t)=>verified===false?
 t('Verify your email before managing subscriptions.','Verifica tu correo antes de gestionar las suscripciones.'):
 t('Email preferences unavailable. Try again.','Preferencias de correo no disponibles. Inténtalo de nuevo.');
function content(entries,{t,esc,verified}){
 if(entries===null)return '<div class="student-email-preferences-status"><p role="status" data-email-preferences-message>'+esc(unavailableCopy(verified,t))+'</p><button type="button" class="btn btn-outline btn-small" data-no-action-icon data-email-preferences-retry>'+icon('refresh-cw',16)+'<span>'+esc(t('Try again','Reintentar'))+'</span></button></div>';
 if(!entries.length)return '<p class="student-email-preferences-empty" role="status">'+esc(t('No email subscriptions recorded.','No hay suscripciones de correo registradas.'))+'</p>';
 const labels={newsletter:t('School news','Noticias de la escuela'),book:t('Book updates','Novedades del libro'),'free-lesson':t('Free lesson updates','Novedades de clases gratuitas')};
 // The existing explicit withdrawal action remains available only for an
 // actual, validated recorded consent that has not been withdrawn.
 return '<div class="student-consent-list">'+entries.map(row=>'<div><span>'+esc(labels[row.purpose])+'</span><small>'+esc(row.unsubscribed_at?t('Withdrawn','Retirado'):t('Consent recorded','Consentimiento registrado'))+'</small>'+(row.unsubscribed_at===null?'<button type="button" class="btn btn-outline btn-small" data-student-withdraw="'+esc(row.purpose)+'">'+esc(t('Unsubscribe','Cancelar suscripción'))+'</button>':'')+'</div>').join('')+'</div>';
}
const listState=entries=>entries===null?'unavailable':entries.length?'ready':'empty';
export function studentEmailPreferencesMarkup(response,options){
 const entries=validEmailPreferences(response);
 return '<section id="studentEmailPreferences" data-email-preferences-state="'+listState(entries)+'" aria-label="'+options.esc(options.t('Email subscriptions','Suscripciones de correo'))+'" tabindex="-1" data-no-i18n>'+content(entries,options)+'</section>';
}
export function bindStudentEmailPreferences(root,{api,t,esc,verified,isCurrent}){
 const dialog=root?.closest('#studentEmailDialog');
 if(!root||!dialog)return;
 let revision=0,pending=false;
 const current=()=>root.isConnected&&dialog.isConnected&&dialog.open&&isCurrent();
 const restoreUnavailable=()=>{
  const label=root.querySelector('[data-email-preferences-message]');
  if(label)label.textContent=unavailableCopy(verified,t);
  const button=root.querySelector('[data-email-preferences-retry]');
  if(button){button.disabled=false;button.removeAttribute('aria-busy')}
  root.removeAttribute('aria-busy');
 };
 // The existing separate confirmation-status read can update the context of
 // this unavailable list without claiming consent or sending a new request.
 root._updateEmailVerification=value=>{
  if(typeof value!=='boolean')return;
  verified=value;if(!pending)restoreUnavailable();
 };
 dialog.addEventListener('close',()=>{revision++;pending=false;restoreUnavailable()});
 root.addEventListener('click',async event=>{
  const button=event.target.closest('[data-email-preferences-retry]');
  if(!button||!root.contains(button))return;
  event.preventDefault();event.stopPropagation();
  if(pending||button.disabled||!current())return;
  const ticket=++revision,hadFocus=document.activeElement===button,active=()=>ticket===revision&&current();
  pending=true;button.disabled=true;button.setAttribute('aria-busy','true');root.setAttribute('aria-busy','true');
  const label=root.querySelector('[data-email-preferences-message]');
  if(label)label.textContent=t('Checking email preferences…','Comprobando las preferencias de correo…');
  try{
   const entries=validEmailPreferences(await api('/account/email-preferences'));
   if(!active()||entries===null)return;
   root.dataset.emailPreferencesState=listState(entries);
   root.innerHTML=content(entries,{t,esc,verified});
   if(hadFocus&&(document.activeElement===document.body||document.activeElement===button))root.focus({preventScroll:true});
  }catch{/* The previous unavailable state is safer than a fabricated list. */}
  finally{
   if(ticket===revision){pending=false;restoreUnavailable();if(active()&&button.isConnected&&hadFocus&&document.activeElement===document.body)button.focus({preventScroll:true})}
  }
 });
}
