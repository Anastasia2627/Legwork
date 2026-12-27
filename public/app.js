import {publicRouteKeys,isPublicCourseRoute,chooseResumeLesson} from './ux-routing.js?v=20261226-course-critical1';
import {catalogSeo,seoImageSlot,approvedSeoImage} from './catalog-seo.js?v=20261226-catalog1';
import {explicitCopy} from './public-copy.js';
import {approvedPrerequisites} from './lesson-prerequisites.js?v=20261226-prep1';
import {courseRoute,findCourseByRoute,orderPublicCourses,courseEntryRoute as catalogEntryRoute,publicRoutePath as catalogRoutePath,isLocalizedPublicRoute,orderedCourseLessons} from './catalog-navigation.js?v=1';
import {headerMarkup,headerIcon,schoolBrand} from './workspace-header.js?v=20261226-module-coherence2';
import {apiErrorMessage} from './error-messages.js?v=20261209-playback';
import {skeletonKind,skeletonMarkup} from './skeletons.js?v=20261226-purchases1';
import {icon,iconButton,studioGlyph} from './ui-icons.js?v=20261213-tag';
import {workspaceIcon,achievementMarkup,bindStudentWorkspace,showStudentProfileValidation} from './student-workspace.js?v=20261227-profile-dialog-reset1';
import {loadLanguage,translatePage,translateText} from './i18n-runtime.js?v=20261227-enes1';
import {practiceLibrary} from './practice-library.js?v=20261225-collections5';
import {mountPracticeActivity} from './practice-activity.js?v=1';
import {mountCollections} from './practice-collections.js?v=20261225-collections5';
import {catalogSearch,exactCatalogFacet,bundlePriceComparison,matchesPracticeBudget,totalListedMinutes,sortCatalogByDuration} from './catalog-search.js?v=20261225-search2';
import {compactCatalogFacets} from './catalog-compact-facets.js';
import {stripFreeDemoSuffix} from './public-lesson-title.js';
import {renderLazyLessonArtwork} from './public-lesson-artwork.js';
import {bindShopSearchComposition} from './shop-search-composition.js';
import {MEDIA,mediaFigure} from './media.js?v=20261227-guest-caption';
import {EDITORIAL_DEFAULTS} from './editorial-fallback.js';
import {mountCourseLanding} from './course-landing.js?v=20261226-lab1';
import {accessibleLessons,learningProgress,courseLearningProgress,studentLearningModel} from './account-progress.js?v=20261126-student-workspace';
import {homeworkDisplayLessons,homeworkReviewTimestamp,homeworkStatus} from './student-homework-model.js?v=1';
import {updateAdminLessonPreview,releaseAdminLessonPreviews} from './admin-lesson-preview.js?v=20261208-usd';
const loadEditorialEditor=()=>import('./editorial-admin.js?v=20261226-module-coherence2');
import {studentCertificatesMarkup,adminCertificatesMarkup,verifyCertificateView,bindCertificateWorkspace,copyCertificateLink} from './certificates.js?v=20261227-profile-dialog-reset1';
const renderStudy=(...args)=>import('./learning.js?v=20261227-profile-dialog-reset1').then(m=>m.renderStudy(...args));
import {beginCheckout,resumeCheckout,renderPaymentStatus,orderSelectionMarkup,paymentHistoryMarkup,updatePaymentSelection} from './checkout.js?v=20261226-payment-history1';
import {usageMetrics} from './ux-metrics.js?v=20261226-consent2';
import {mountPracticeReminder} from './practice-reminder.js?v=1';
import {mountNotifications} from './notifications.js?v=20261226-receipt-nav1';
const $=s=>document.querySelector(s),app=$('#app');
// Accessing the storage property itself may throw in private/embedded browsing.
// These helpers are for optional UI preferences only; order/payment markers require verified storage.
const optionalStore=name=>{try{return window[name]??null}catch{return null}};
const uiLocal=optionalStore('localStorage'),uiSession=optionalStore('sessionStorage');
const readUi=(store,key)=>{try{return store.getItem(key)}catch{return null}};
const writeUi=(store,key,value)=>{try{store.setItem(key,value);return store.getItem(key)===value}catch{return false}};
const removeUi=(store,key)=>{try{store.removeItem(key)}catch{}};
const interfaceLanguages=Object.freeze([['en','English'],['es','Español']].map(Object.freeze));
const supportsLanguage=value=>interfaceLanguages.some(([code])=>code===value);
const storedLanguage=readUi(uiLocal,'legwork_lang');
const preferredLanguage=supportsLanguage(storedLanguage)?storedLanguage:'en';
if(storedLanguage!==null&&!supportsLanguage(storedLanguage))writeUi(uiLocal,'legwork_lang',preferredLanguage);
let cartTemporary=false,confirmedAnonymous=false,localeBootstrapped=false;

const readCart=()=>{try{const v=JSON.parse(localStorage.getItem('legwork_cart')||'[]');return Array.isArray(v)?[...new Set(v.filter(Number.isSafeInteger))].slice(0,30):[]}catch{return []}};
const readBundleCart=()=>{try{const ids=JSON.parse(localStorage.getItem('legwork_bundle_cart')||'[]');return Array.isArray(ids)?[...new Set(ids.filter(Number.isSafeInteger))].slice(0,30):[]}catch{return []}};
const state={user:null,courses:[],lessons:[],bundles:[],mentorshipOffers:[],content:null,media:{},dashboard:null,admin:null,cart:readCart(),bundleCart:readBundleCart(),lang:preferredLanguage,tab:'overview',serviceIssue:false,courseServiceIssue:false,catalogReady:false,catalogFailed:false,registrationOpen:null,emailDelivery:null};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lazyPublicLessonArtwork=src=>renderLazyLessonArtwork(src,esc);
const money=c=>Number.isSafeInteger(c)&&c>=0?String.fromCharCode(36)+(c/100).toFixed(c%100===0?0:2):'—';
const t=(en,es)=>state.lang==='es'?es:state.lang==='uk'?translateText(en,'uk'):en;
const publicLoc=(en,es,uk)=>esc(explicitCopy(state.lang,en,es,uk));
const ux=usageMetrics({storage:uiLocal,session:uiSession,send:payload=>api('/ux/metric','POST',payload,{signal:AbortSignal.timeout?.(5000)})});
function syncUsagePreference(){
 const footer=document.querySelector('.site-footer');
 if(footer&&!footer.querySelector('[data-ux-consent]')){const button=document.createElement('button');button.type='button';button.className='ux-consent-button';button.dataset.uxConsent='1';footer.append(button)}
 const loc=(en,es,uk)=>state.lang==='uk'?uk:state.lang==='es'?es:en;
 for(const button of document.querySelectorAll('[data-ux-consent]')){
  button.textContent=ux.allowed()?loc('Usage analytics: on · turn off','Estadísticas de uso: activadas · desactivar','Аналітика використання: увімкнено · вимкнути'):loc('Usage analytics: off · turn on (optional)','Estadísticas de uso: desactivadas · activar (opcional)','Аналітика використання: вимкнено · увімкнути (необов’язково)');
  button.onclick=()=>{const enabled=!ux.allowed();if(enabled&&!window.confirm(loc('Share optional aggregate page and learning-action counts? No names, emails or payment IDs are included. You can switch this off here.','¿Compartir recuentos agregados de uso? No incluyen nombres, correos ni identificadores de pago. Puedes desactivarlos aquí.','Ділитися узагальненими лічильниками використання? Без імен, пошти чи ідентифікаторів оплат. Це можна вимкнути тут.')))return;if(ux.set(enabled)){syncUsagePreference();if(enabled)trackRoute()}};
 }
}
function trackRoute(){
 if(state.user?.role==='admin'||document.body.classList.contains('is-admin-workspace'))return;
 const route=(location.hash.startsWith('#/')?location.hash.slice(2):location.pathname.replace(/^\//,'')).split('?')[0].split('#')[0];
 const event=route==='shop'?'catalog':/^course(?:s|\/|$)/.test(route)?'course':route==='mentorship'?'mentorship':/^checkout$/.test(route)&&document.querySelector('#continueCheckout')?'checkout':/^study\//.test(route)&&document.querySelector('.study-content')?'study':!route?'landing':null;
 if(event)ux.track(event);
}
document.addEventListener('legwork-ux-metric',ev=>{if(state.user?.role!=='admin')ux.track(ev.detail)});
const editorialLang=()=>state.lang==='es'?'es':'en';
const durationLabel=(value,full=false)=>Number.isFinite(Number(value))&&Number(value)>0?Number(value)+(full?' '+t('minutes','minutos'):' '+t('min','min')):state.lang==='uk'?'Тривалість не вказано':t('Duration not listed','Duración no indicada');
let practiceOwner,practiceStore;
const practice=()=>{
 const admin=state.user?.role==='admin',owner=state.user?.role==='student'?state.user.id:null,key=admin?'preview:'+state.user.id:owner;
 if(!practiceStore||practiceOwner!==key){
  practiceOwner=key;
  const previewData=new Map(),storage=admin?{getItem:k=>previewData.get(k)??null,setItem:(k,v)=>previewData.set(k,String(v)),removeItem:k=>previewData.delete(k)}:uiLocal;
  practiceStore=practiceLibrary(owner,storage,owner?{
 current:()=>state.user?.role==='student'&&state.user.id===owner&&practiceOwner===owner,
 collections:payload=>api('/account/practice-collections','POST',{owner,...payload},{signal:AbortSignal.timeout?.(15000)}),
 send:changes=>api('/account/saved-classes','POST',{owner,changes},{signal:AbortSignal.timeout?.(15000)}),
 refresh:()=>{
  document.querySelectorAll('[data-practice-save]').forEach(b=>savedState(b,practiceStore.has('saved',Number(b.dataset.practiceSave))));
  document.dispatchEvent(new Event('legwork-saved'));
  if(state.tab==='lessons'&&state.libraryCategory==='saved'&&$('#studentLibraryMount'))refreshStudentLibrary(false);
 },
 failed:()=>notice(t('Bookmarks could not sync.','No se pudieron sincronizar los favoritos.','Не вдалося синхронізувати закладки.'))
}:null)}return practiceStore};
const saveGlyph=active=>icon('bookmark',18,active);
const bookmarkLabel=active=>state.lang==='uk'?(active?'Видалити зі збережених':'Зберегти урок'):(active?t('Remove from saved','Quitar de guardadas'):t('Save class','Guardar clase'));
const savedButton=(id,compact=false,productTitle='')=>{const active=practice().has('saved',Number(id)),label=bookmarkLabel(active)+(productTitle?': '+productTitle:'');return '<button type="button" class="practice-save'+(compact?' student-save-icon':'')+(active?' is-saved':'')+'" data-practice-save="'+Number(id)+'"'+(productTitle?' data-practice-title="'+esc(productTitle)+'"':'')+' aria-pressed="'+active+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+(compact?saveGlyph(active):saveGlyph(active)+'<span>'+(active?t('Saved','Guardada'):t('Save','Guardar'))+'</span>')+'</button>'};
const ratingText=value=>({comfortable:t('Comfortable','Me resulta fácil'),repeat:t('Needs practice','Necesita práctica'),difficult:t('Challenging','Difícil')})[value]||'';
const savedState=(button,active)=>{button.classList.toggle('is-saved',active);button.setAttribute('aria-pressed',String(active));const label=bookmarkLabel(active)+(button.dataset.practiceTitle?': '+button.dataset.practiceTitle:'');button.setAttribute('aria-label',label);button.title=label;button.innerHTML=button.classList.contains('student-save-icon')?saveGlyph(active):saveGlyph(active)+'<span>'+(active?t('Saved','Guardada'):t('Save','Guardar'))+'</span>'};
window.addEventListener('online',()=>practiceStore?.sync?.());
window.addEventListener('focus',()=>practiceStore?.sync?.());
const practiceRows=(kind,items,study=false)=>practice().list(kind).map(id=>items.find(l=>Number(l.id)===id)).filter(Boolean).slice(0,kind==='saved'||kind==='review'?200:6).map(l=>lessonCard(l,study)).join('');
const practiceShelf=(title,rows)=>rows?'<section class="practice-shelf"><div class="shop-shelf-title"><h3>'+title+'</h3></div><div class="shop-lesson-rail">'+rows+'</div></section>':'';
const clearAccountState=()=>{confirmedAnonymous=false;studentExploreView=null;practiceStore=null;practiceOwner=null;if(state.user){for(const key of ['order','payment'])forgetCommerceReview(key,state.user);for(const id of ['courseForm','lessonForm'])try{sessionStorage.removeItem('legwork_creation_draft_v1_'+state.user.id+'_'+id)}catch{}}state.user=null;state.dashboard=null;state.admin=null;delete state.studentDirectoryPreferences;delete state.commercePreferences;delete state.marketingPreferences;delete state.mentorWorkspace;state.tab='overview';state.libraryCategory='all';state.libraryFilter='all';state.libraryGroups=new Set();state.librarySearch='';delete state.homeworkTab;};
const api=async(url,method='GET',data,{signal}={})=>{
 const previousUser=state.user;
 let r,d;
 // Bound ordinary read requests so a stalled auxiliary API cannot leave
 // the account loading forever. Never automatically retry a write.
 const controller=method==='GET'&&!signal?new AbortController():null;
 const timer=controller?setTimeout(()=>controller.abort(),18000):null;
 try{
  r=await fetch('/api'+url,{method,headers:{...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined,credentials:'same-origin',signal:signal||controller?.signal});
  d=await r.json().catch(error=>{if(error.name==='AbortError')throw error;return null});
 }catch(error){
  if(controller?.signal.aborted)throw Error(explicitCopy(state.lang,'The request timed out. Please try again.','Se agotó el tiempo de espera. Inténtalo de nuevo.','Час очікування вичерпано. Спробуйте ще раз.'));
  if(error.name==='AbortError')throw error;
  if(method!=='GET')throw Error(apiErrorMessage({method,url,lang:state.lang}));
  throw Error(explicitCopy(state.lang,'Connection lost. Check your internet connection and try again.','Sin conexión. Comprueba tu conexión a internet e inténtalo de nuevo.','З’єднання втрачено. Перевірте інтернет і спробуйте ще раз.'));
 }finally{if(timer!==null)clearTimeout(timer)}
 if(!r.ok){
  if(r.status===401&&previousUser&&state.user===previousUser&&!url.startsWith('/auth/')){
   clearAccountState();
   location.hash='#/login';
  }
  const raw=typeof d?.error==='string'?d.error:'';const code=typeof d?.code==='string'?d.code:undefined;
  const error=Error(apiErrorMessage({status:r.status,code,raw,method,url,lang:state.lang}));error.status=r.status;error.code=code;error.rawMessage=raw;throw error;
 }
 if(d===null)throw Error(apiErrorMessage({method,url,lang:state.lang}));
 return d;
};
// Account writes have a bounded wait, but are never automatically retried.
const authApi=async(url,data)=>{
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),18000);
 try{return await api(url,'POST',data,{signal:controller.signal})}
 catch(error){
  if(!controller.signal.aborted)throw error;
  if(url==='/auth/register')throw Error(t('The request timed out. Your account may already have been created. Try logging in before registering again.','Se agotó el tiempo de espera. Es posible que tu cuenta ya se haya creado. Intenta iniciar sesión antes de registrarte otra vez.'));
  if(url==='/auth/reset-password')throw Error(t('The request timed out. Your password may already have changed. Try logging in with the new password or request another reset link.','Se agotó el tiempo de espera. Es posible que tu contraseña ya haya cambiado. Intenta iniciar sesión con la nueva contraseña o solicita otro enlace.'));
  if(url==='/auth/verify-email')throw Error(t('The request timed out. Check your account to see whether your email was confirmed.','Se agotó el tiempo de espera. Comprueba en tu cuenta si se confirmó tu correo.'));
  if(url==='/auth/forgot-password'||url==='/auth/resend-verification')throw Error(explicitCopy(state.lang,'The request timed out. Check your inbox before requesting another email.','Se agotó el tiempo de espera. Revisa tu bandeja de entrada antes de solicitar otro correo.','Час очікування вичерпано. Перевірте пошту перед повторним запитом.'));
  throw Error(t('The sign-in request timed out. Check your connection and try again.','Se agotó el tiempo de espera de inicio de sesión. Comprueba tu conexión e inténtalo de nuevo.'));
 }finally{clearTimeout(timer)}
};
// Re-encode admin images in the browser: no paid Cloudflare Images binding needed.
// Canvas also discards original EXIF/location metadata before upload.
const uploadPublicImage=async file=>{
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP image');
 if(file.size>6*1024*1024||file.size<16)throw Error('Image must be between 16 bytes and 6 MB');
 let bitmap;
 try{bitmap=await createImageBitmap(file)}
 catch{throw Error('The selected image could not be opened')}
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>20000000)throw Error('Image dimensions are unsupported');
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)throw Error('Image conversion is unavailable in this browser');
  let encoded=null;
  for(let i=0;i<7;i++){
   const scale=Math.min(1,2000/Math.max(bitmap.width,bitmap.height))*Math.pow(.84,Math.max(0,i-2));
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));
   canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   ctx.clearRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   const quality=Math.max(.52,.86-i*.065);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
   if(!blob||blob.type!=='image/webp')throw Error('WebP encoding is unavailable in this browser');
   if(blob.size>=16&&blob.size<=2*1024*1024){encoded=blob;break}
  }
  if(!encoded)throw Error('Image is too large after compression (2 MB limit)');
  const response=await fetch('/api/admin/image-upload',{method:'POST',headers:{'Content-Type':'image/webp'},body:encoded,credentials:'same-origin'});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(data.error||'Image upload failed');
  return data.url;
 }finally{bitmap?.close?.()}
};
const askConfirmation=message=>window.confirm(translateText(message,state.lang));
// Asynchronous actions can use a real accessible modal. Navigation guards remain synchronous.
function confirmAction(message,{title=t('Confirm action','Confirmar acción'),label=t('Confirm','Confirmar'),danger=false,variant}={}){
 if(document.querySelector('.ui-confirm-dialog[open]'))return Promise.resolve(false);
 return new Promise(resolve=>{const prior=document.activeElement,originalUser=state.user,originalRoute=location.hash,originalTab=state.tab,dialog=document.createElement('dialog');dialog.className='ui-confirm-dialog';const logout=variant==='logout';if(logout){dialog.id='uiLogoutConfirm';dialog.classList.add('ui-confirm-logout');dialog.setAttribute('data-no-action-icon','')}dialog.setAttribute('aria-labelledby','uiConfirmTitle');dialog.setAttribute('aria-describedby','uiConfirmMessage');
 dialog.innerHTML='<form method="dialog">'+(logout?'<div class="ui-logout-symbol" aria-hidden="true">'+icon('log-out',20)+'</div>':'')+'<header><h2 id="uiConfirmTitle">'+esc(title)+'</h2>'+iconButton('x',t('Close','Cerrar'),'data-confirm-close')+'</header><p id="uiConfirmMessage">'+esc(translateText(message,state.lang))+'</p><footer><button value="cancel" class="btn btn-outline" autofocus>'+t('Cancel','Cancelar')+'</button><button value="confirm" class="btn '+(danger?'btn-red':'btn-dark')+'">'+esc(label)+'</button></footer></form>';
 dialog.querySelector('[data-confirm-close]').onclick=()=>dialog.close('cancel');dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close('cancel')});dialog.addEventListener('close',()=>{const accepted=dialog.returnValue==='confirm'&&state.user===originalUser&&location.hash===originalRoute&&state.tab===originalTab;dialog.remove();if(prior?.isConnected)prior.focus({preventScroll:true});resolve(accepted)},{once:true});document.body.append(dialog);dialog.showModal()})
}
function askReason(message){
 if(document.querySelector('.ui-confirm-dialog[open]'))return Promise.resolve(null);
 return new Promise(resolve=>{const prior=document.activeElement,d=document.createElement('dialog');d.className='ui-confirm-dialog';d.setAttribute('aria-labelledby','uiReasonTitle');d.innerHTML='<form method="dialog"><header><h2 id="uiReasonTitle">'+esc(t('Revoke certificate','Revocar certificado'))+'</h2>'+iconButton('x',t('Close','Cerrar'),'data-reason-close')+'</header><label>'+esc(translateText(message,state.lang))+'<textarea name="reason" class="field" required maxlength="500" rows="3" autofocus></textarea></label><footer><button value="cancel" formnovalidate class="btn btn-outline">'+t('Cancel','Cancelar')+'</button><button value="confirm" class="btn btn-red">'+t('Continue','Continuar')+'</button></footer></form>';d.querySelector('[data-reason-close]').onclick=()=>d.close('cancel');d.addEventListener('cancel',e=>{e.preventDefault();d.close('cancel')});d.addEventListener('close',()=>{const reason=d.returnValue==='confirm'?d.querySelector('textarea').value.trim():null;d.remove();if(prior?.isConnected)prior.focus({preventScroll:true});resolve(reason||null)},{once:true});document.body.append(d);d.showModal()})
}
const notice=(m,kind='info')=>{const el=$('#toast'),message=translateText(String(m??''),state.lang);if(!message)return;const tone=['success','error','info'].includes(kind)?kind:'info';if(el.dataset.message===message&&el.style.display==='flex')return;el.dataset.message=message;el.dataset.tone=tone;el.setAttribute('aria-live',tone==='error'?'assertive':'polite');el.innerHTML=icon(tone==='success'?'circle-check':tone==='error'?'circle-alert':'info')+'<span>'+esc(message)+'</span>'+iconButton('x',t('Close','Cerrar'),'data-dismiss-toast');el.style.display='flex';const dismiss=()=>{clearTimeout(notice.timer);el.style.display='none';delete el.dataset.message};el.querySelector('[data-dismiss-toast]').onclick=dismiss;clearTimeout(notice.timer);notice.timer=setTimeout(dismiss,tone==='error'?10000:4500)};
const btn=(label,route,style='btn-red')=>'<a class="btn '+style+'" href="#/'+route+'">'+label+'</a>';
const card=(title,body,tag='')=>'<div class="card"><div class="card-body">'+(tag?'<p class="eyebrow">'+tag+'</p>':'')+'<h3>'+esc(title)+'</h3><p>'+body+'</p></div></div>';
const faq=(arr)=>'<div class="faq">'+arr.map(([q,a])=>'<details><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('')+'</div>';
const editableFaq=(page,defaults)=>{const custom=state.documents?.['faq-'+page]?.[editorialLang()];return Array.isArray(custom)?'<div data-no-i18n>'+faq(custom)+'</div>':faq(defaults)};
const getId=(route)=>Number(route.split('/')[1]);
const courseByRoute=route=>findCourseByRoute(state.courses,route);
const courseMoney=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:c%100===0?0:2,maximumFractionDigits:2}).format(c/100);
const orderedPublicCourses=()=>orderPublicCourses(state.courses);
const courseEntryRoute=()=>catalogEntryRoute(state.courses);
function syncCourseNavigation(){
 const popup=$('#coursesPopup'),toggle=$('#courseMenuToggle'),items=orderedPublicCourses(),route=courseEntryRoute();
 for(const a of [document.querySelector('#nav [data-i18n="courses"]'),document.querySelector('.footer-links a:nth-child(2)')])if(a){a.href='#/'+route;a.hidden=false;if(a.closest('.header-course-menu'))a.closest('.header-course-menu').hidden=false;if(items.length===1)a.textContent=items[0].title;}
 if(toggle){toggle.hidden=items.length<=1;toggle.style.display=items.length<=1?'none':'';toggle.setAttribute('aria-label',t('Show course list','Mostrar cursos'))}
 if(items.length<=1){popup?.closest('.header-course-menu')?.classList.remove('is-open');toggle?.setAttribute('aria-expanded','false')}
 const markup=items.map(c=>'<a href="#/'+courseRoute(c)+'"><strong>'+esc(c.title)+'</strong></a>').join('');
 if(popup&&popup.dataset.rendered!==markup){popup.innerHTML=markup;popup.dataset.rendered=markup}
 const start=document.querySelector('.header-cta');if(start)start.href='#/'+route;
}
function legworkLockup(title,signature=false){
 const name=String(title||'Legwork Lab'),parts=name.trim().split(/\s+/),last=parts.length>1?parts.pop():null;
 return '<span class="legwork-lockup'+(signature?' course-identity':'')+'" role="img" aria-label="'+esc(name)+'"><span aria-hidden="true" class="lockup-legwork">'+esc(parts.join(' ').toUpperCase())+'</span>'+(last?'<span aria-hidden="true" class="lockup-boss">'+esc(last.toUpperCase())+'</span>':'')+'</span>';
}
async function refreshPublicCatalog(current=()=>true){
 const bundleRevision=bundlePublicRevision;
 let courses,lessons,bundles;
 try{[courses,lessons,bundles]=await Promise.all([api('/courses'),api('/lessons'),api('/bundles')])}catch(error){if(bundleRevision!==bundlePublicRevision&&current())return refreshPublicCatalog(current);throw error}
 if(!current())return false;
 if(bundleRevision!==bundlePublicRevision)return refreshPublicCatalog(current);
 if(!Array.isArray(courses?.courses)||!Array.isArray(lessons?.lessons)||!Array.isArray(bundles?.bundles))throw Error(t('Could not verify the catalog.','No pudimos comprobar el catálogo.'));
 state.courses=courses.courses;state.lessons=lessons.lessons;state.bundles=bundles.bundles;
 for(const key of ['courses','lessons','bundles'])publicLoaded.add(key);
 state.catalogFailed=false;
 syncHeader();return true;
}
const mediaInline=(slot,className,fallback='',priority=false)=>{
 const item=state.media?.[slot];
 return item?.type==='image'&&item.url?'<img class="'+esc(className)+'" src="'+esc(item.url)+'" alt="'+esc(item.alt||'')+'" '+(priority?'loading="eager" fetchpriority="high"':'loading="lazy"')+' decoding="async">':fallback;
};
const constrainedMedia=()=>{const connection=navigator.connection;return matchMedia('(prefers-reduced-motion: reduce)').matches||connection?.saveData===true||['slow-2g','2g','3g'].includes(connection?.effectiveType)};
const publicPromo=(videoSlot,posterSlot,className,fallback='',background=false)=>{
 const video=state.media?.[videoSlot],poster=state.media?.[posterSlot];
 const still=mediaPicture(posterSlot,className,fallback);
 // Prefer the approved still on phones. User-controlled previews remain playable.
 const hasPoster=poster?.type==='image'&&Boolean(poster.url);
 const phone=matchMedia('(max-width:760px)').matches;
 if(!video?.url||video.type!=='video'||(background&&(constrainedMedia()||(phone&&hasPoster))))return still;
 const deferred=videoSlot==='course_result_video'&&!background;
 return '<div class="'+esc(className)+' public-promo"><video '+(background?'data-background-video muted loop playsinline aria-hidden="true"':'controls playsinline aria-label="'+esc(video.alt||t('Course preview','Vista previa del curso'))+'"')+' preload="none" '+(deferred?'data-outcome-preview-src="'+esc(video.url)+'" ':'')+(poster?.url?(deferred?'data-outcome-preview-poster':'poster')+'="'+esc(poster.url)+'"':'')+'>'+(deferred?'':'<source '+(background?'data-src':'src')+'="'+esc(video.url)+'">')+'</video></div>';
};
const approvedMediaKeys=(prefix,count)=>Array.from({length:count},(_,i)=>i+1).filter(i=>state.media?.[prefix+'_'+i]?.url||state.media?.[prefix+'_video_'+i]?.url);
const approvedMedia=(prefix,i,className)=>{
 const still=state.media?.[prefix+'_'+i],clip=state.media?.[prefix+'_video_'+i];
 if(clip?.type==='video'&&clip.url){
  return '<video class="'+esc(className)+'" controls playsinline preload="none" aria-label="'+esc(clip.alt||t('Approved video','Vídeo aprobado'))+'"'+(still?.url?' poster="'+esc(still.url)+'"':'')+' src="'+esc(clip.url)+'"></video>';
 }
 return mediaInline(prefix+'_'+i,className);
};
const mediaPicture=(slot,className,fallback)=>{
 const item=state.media?.[slot];
 if(item?.type!=='image'||!item.url)return fallback;
 const credit=item.credit?'<figcaption class="photo-credit">'+esc(item.credit)+'</figcaption>':'';
 return '<figure class="'+esc(className)+' media-slot">'+mediaInline(slot,'media-photo','',['home_hero_poster','course_hero'].includes(slot))+credit+'</figure>';
};

const syncHeader=()=>{const footerCatalog=document.querySelector('[data-footer-catalog]');if(footerCatalog){footerCatalog.textContent=t('Video lessons','Videoclases');footerCatalog.setAttribute('data-no-i18n','')}$('#nav')?.setAttribute('aria-label',state.lang==='uk'?'Основна навігація':t('Primary navigation','Navegación principal'));$('#accountLabel').textContent=state.user?(state.lang==='uk'?'Кабінет учениці':t('Student App','Área de estudiante')):t('Log in','Iniciar sesión');$('#accountLink').href=state.user?.role==='admin'?'#/account?preview=student&tab=overview':'#/account?tab=overview';$('#accountLink').setAttribute('aria-label',$('#accountLabel').textContent);$('#accountLink').title=$('#accountLabel').textContent;$('#cartCount').textContent=state.cart.length+state.bundleCart.length;$('#cartCount').hidden=state.cart.length+state.bundleCart.length===0;$('#cartHeading').textContent=t('Your bag','Tu cesta')+' · '+(state.cart.length+state.bundleCart.length);document.querySelector('.skip-link').textContent=t('Skip to main content','Saltar al contenido principal');$('#cartBtn').setAttribute('aria-label',t('Shopping bag','Cesta de compra')+' · '+(state.cart.length+state.bundleCart.length));$('#closeCart').setAttribute('aria-label',t('Close shopping cart','Cerrar cesta de compra'));document.documentElement.lang=state.lang;const cartLabel=$('#cartLabel');if(cartLabel)cartLabel.textContent=t('Bag','Cesta');$('#cartDrawer')?.setAttribute('aria-label',t('Shopping cart','Cesta de compra'));document.querySelectorAll('#nav [data-i18n]').forEach(a=>{const labels={about:['Home','Inicio'],courses:['Courses','Cursos'],classes:['Video lessons','Videoclases'],mentorship:['Mentorship','Mentoría'],story:['About','Sobre mí']};a.textContent=labels[a.dataset.i18n]?t(...labels[a.dataset.i18n]):a.textContent});const start=document.querySelector('.header-cta');if(start)start.textContent=t('Get started','Empezar');syncCourseNavigation();}
const editorial=(page,key)=>{
 const value=state.content?.[page]?.[editorialLang()]?.[key]??EDITORIAL_DEFAULTS[page]?.[editorialLang()]?.[key]??'';
 // Old locally seeded editorial values can outlive a redesign.
 // Replace only the original legacy slogans; keep genuine admin edits intact.
 const outdated={
  en:{home:{headlineTop:{'MOVE LIKE':'HI THERE! SVITLANA YURCHAK,'},headlineAccent:{'A BOSS.':'EXOTIC POLE ARTIST & COACH'},intro:{'Learn exotic pole dance with confidence, intention, and movement that feels unmistakably yours.':'Online exotic pole dance lessons from the basics to advanced technique.'}}},
  es:{home:{headlineTop:{'MUÉVETE COMO':'HOLA, SOY SVITLANA YURCHAK,'},headlineAccent:{'UNA JEFA.':'ARTISTA Y PROFESORA DE EXOTIC POLE'}}}
 };
 return esc(outdated[editorialLang()]?.[page]?.[key]?.[value]??value)
};
const currentRoute=()=>location.hash.startsWith('#/')?location.hash.slice(2):location.pathname.replace(/^\/es(?=\/|$)/,'').replace(/^\//,'');
const publicRoutePath=(route,lang=state.lang)=>catalogRoutePath(state.courses,route,lang);
const indexPermission=document.querySelector('meta[name="robots"]')?.dataset.indexEnabled==='true';
const seoOrigin=(()=>{try{return new URL(document.querySelector('link[rel="canonical"]')?.href||location.origin).origin}catch{return location.origin}})();
const syncPublicLinks=()=>{
 // Existing hash-based links remain compatible in preview/private flows.
 // Direct public landing pages and the launch build expose crawlable links.
 if(location.hash.startsWith('#/')&&!indexPermission)return;
 for(const anchor of document.querySelectorAll('a[href^="#/"]')){
  const route=anchor.getAttribute('href').slice(2);
  if(route.includes('?')||route.includes('#'))continue;
  const path=publicRoutePath(route);
  if(path)anchor.setAttribute('href',path);
 }
};
const refreshMeta=()=>{
 const route=currentRoute().split(/[?#]/)[0],page=route===''?'home':(route==='course'||route==='course/legwork-lab')?'course':route==='mentorship'?'mentorship':null;
 const values=page?(state.content?.[page]?.[editorialLang()]||EDITORIAL_DEFAULTS[page]?.[editorialLang()]):null;
 const dynamic=route.startsWith('course/')&&route!=='course/legwork-lab'?courseByRoute(route):null;
 const catalog=catalogSeo('/'+route,state.lang);
 document.title=dynamic?dynamic.title+' | Legwork':values?.metaTitle||catalog?.title||t('Legwork · Online Dance School','Legwork · Escuela de baile en línea');
 const description=dynamic?.description||values?.metaDescription||catalog?.description||t('Online dance lessons and mentorship at Legwork.','Clases de baile en línea y mentoría en Legwork.');
 const setMeta=(selector,attrs,content)=>{let node=document.querySelector(selector);if(!node){node=document.createElement('meta');for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);document.head.append(node);}node.content=content;};
 setMeta('meta[name="description"]',{name:'description'},description.slice(0,170));
 const path=publicRoutePath(route),canonical=document.querySelector('link[rel="canonical"]');
 if(path){const node=canonical||document.createElement('link');node.rel='canonical';node.href=seoOrigin+path;if(!canonical)document.head.append(node);}
 else canonical?.remove();
 const robots=document.querySelector('meta[name="robots"]');
 if(robots)robots.content=path&&state.lang!=='uk'&&indexPermission&&!(state.serviceIssue||state.courseServiceIssue)?'index,follow':'noindex,nofollow';
 else setMeta('meta[name="robots"]',{name:'robots'},'noindex,nofollow');
 for(const node of document.querySelectorAll('link[rel="alternate"][hreflang]'))node.remove();
 const normalized=route==='course/legwork-lab'?'course':route;
 if(path&&isLocalizedPublicRoute(normalized))for(const lang of ['en','es','x-default']){
  const node=document.createElement('link');node.rel='alternate';node.hreflang=lang;node.href=seoOrigin+publicRoutePath(normalized,lang==='es'?'es':'en');document.head.append(node);
 }
 for(const [prop,value] of Object.entries({'og:title':document.title,'og:description':description.slice(0,170),'og:url':path?seoOrigin+path:'','og:locale':path?.startsWith('/es')?'es_ES':'en_US'}))setMeta('meta[property="'+prop+'"]',{property:prop},value);
 const slot=path&&seoImageSlot('/'+normalized),image=slot?approvedSeoImage(state.media?.[slot],seoOrigin):null;
 for(const [selector,attrs,value] of [['meta[property="og:image"]',{property:'og:image'},image?.url],['meta[property="og:image:alt"]',{property:'og:image:alt'},image?.alt],['meta[name="twitter:image"]',{name:'twitter:image'},image?.url],['meta[name="twitter:image:alt"]',{name:'twitter:image:alt'},image?.alt]]){if(value)setMeta(selector,attrs,value);else document.querySelector(selector)?.remove()}
 setMeta('meta[name="twitter:card"]',{name:'twitter:card'},image?'summary_large_image':'summary');
 const schema=document.getElementById('publicSeoSchema');
 if(schema){try{if(!path||JSON.parse(schema.textContent).url!==seoOrigin+path)schema.remove();}catch{schema.remove();}}
 syncPublicLinks();
};
let railObserver,railSequence=0;
function setupRailControls(){
 railObserver?.disconnect();
 const rails=[...app.querySelectorAll('.home-gallery-grid,.home-approved-reviews,.course-review-track,.mentor-review-track,.shop-lesson-rail,#courseProgramGrid')];
 if(!rails.length)return;
 railObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>entries.forEach(entry=>entry.target.dispatchEvent(new Event('railrefresh')))):null;
 rails.forEach(rail=>{
  if(!rail.children.length)return;
  if(rail._legworkRailReady){railObserver?.observe(rail);rail.dispatchEvent(new Event('railrefresh'));return}
  if(!rail.id)rail.id='content-rail-'+(++railSequence);
  const controls=document.createElement('div');controls.className='content-rail-controls';controls.hidden=true;
  const previous=document.createElement('button'),next=document.createElement('button');
  previous.type=next.type='button';previous.className=next.className='rail-arrow';
  previous.innerHTML=icon('arrow-left',18);next.innerHTML=icon('arrow-right',18);
  const label=rail.closest('.shop-shelf-section,.practice-shelf')?.querySelector('h3')?.textContent||rail.closest('section')?.querySelector('h2')?.textContent||t('Classes','Clases');
  previous.setAttribute('aria-label',t('Previous in ','Anterior en ')+label);next.setAttribute('aria-label',t('Next in ','Siguiente en ')+label);
  previous.setAttribute('aria-controls',rail.id);next.setAttribute('aria-controls',rail.id);
  const count=document.createElement('span');count.className='rail-position';count.setAttribute('aria-hidden','true');
  controls.append(previous,count,next);rail.insertAdjacentElement('afterend',controls);
  let pendingFrame=0;
  const update=()=>{
   pendingFrame=0;
   if(!rail.isConnected)return;
   const max=rail.scrollWidth-rail.clientWidth,active=rail.id!=='courseProgramGrid'||rail.classList.contains('is-carousel');
   const hidden=!active||max<=2;
   if(hidden){if(!controls.hidden)controls.hidden=true;return}
   // Batch measurements before DOM writes; avoid replacing unchanged text.
   const left=rail.scrollLeft,children=[...rail.children].filter(el=>!el.hidden),edge=rail.getBoundingClientRect().left;
   const index=children.findIndex(el=>el.getBoundingClientRect().right>edge+2);
   const position=(Math.max(0,index)+1)+' / '+children.length;
   if(controls.hidden)controls.hidden=false;
   if(previous.disabled!==(left<=2))previous.disabled=left<=2;
   if(next.disabled!==(left>=max-2))next.disabled=left>=max-2;
   if(count.textContent!==position)count.textContent=position;
  };
  const scheduleUpdate=()=>{if(!pendingFrame)pendingFrame=requestAnimationFrame(update)};
  const move=direction=>{
   const children=[...rail.children].filter(el=>!el.hidden),edge=rail.getBoundingClientRect().left;
   const current=children.findIndex(el=>el.getBoundingClientRect().right>edge+2);
   const target=children[Math.min(children.length-1,Math.max(0,current+direction))];
   if(target){const distance=target.getBoundingClientRect().left-edge;rail.scrollBy({left:Math.abs(distance)<2?direction*rail.clientWidth:distance,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
  };
  previous.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));
  rail.addEventListener('scroll',scheduleUpdate,{passive:true});rail.addEventListener('railrefresh',scheduleUpdate);
  rail._legworkRailReady=true;railObserver?.observe(rail);update();
 });
}
const availablePolicy=(policy,lang)=>{const fallback=lang==='uk'?'en':lang;return typeof state.documents?.[policy]?.[fallback]==='string'&&Boolean(state.documents[policy][fallback].trim())};
const publicLink=key=>{const asset=state.media?.[key];if(asset?.type!=='link'||!asset.url)return null;try{const url=new URL(asset.url);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port?url.href:null}catch{return null}};
function schoolPublicLinks(){
 const links=[
  ['school_instagram',t('School Instagram','Instagram de la escuela'),'Instagram'],
  ['artist_instagram',t('Svitlana on Instagram','Svitlana en Instagram'),'Instagram'],
  ['school_youtube','YouTube','YouTube'],
  ['school_contact',t('Contact','Contacto'),'Contact'],
  ['school_privacy',t('Privacy policy','Privacidad'),'Privacy'],
  ['school_terms',t('Terms of service','Condiciones'),'Terms'],
  ['school_refunds',t('Refund policy','Reembolsos'),'Refunds']
 ];
 return links.flatMap(([key,label,category])=>{
  const policy=({school_privacy:'privacy',school_terms:'terms',school_refunds:'refunds'})[key];
  if(policy&&availablePolicy(policy,state.lang))return [{key,label,category,url:'#/policy/'+policy,internal:true}];
  const url=publicLink(key);return url?[{key,label,category,url}]:[];
 });
}
function syncFooterLinks(){
 const target=document.querySelector('#footerPublicLinks');if(!target)return;
 const links=schoolPublicLinks();
 target.innerHTML=links.map(({url,label,internal})=>'<a href="'+esc(url)+'"'+(internal?'':' target="_blank" rel="noopener noreferrer"')+'>'+esc(label)+'</a>').join('');
 target.hidden=!links.length;
}
function policyPage(key){
 const labels={privacy:t('Privacy policy','Privacidad'),terms:t('Terms of service','Condiciones'),refunds:t('Refund policy','Reembolsos')};
 const content=Object.hasOwn(labels,key)?state.documents?.[key]?.[editorialLang()]:null;
 const title=labels[key]||t('Policy','Política'),links=schoolPublicLinks().filter(link=>['school_privacy','school_terms','school_refunds'].includes(link.key)&&link.key!=='school_'+key).map(({url,label,internal})=>'<a href="'+esc(url)+'"'+(internal?'':' target="_blank" rel="noopener noreferrer"')+'>'+esc(label)+'</a>').join('');
 const documentBody=typeof content==='string'&&content.trim()?((state.lang==='uk'?'<p class="policy-language-note">'+t('This document is available in English.','Este documento está disponible en inglés.')+'</p>':'')+'<div data-no-i18n class="policy-document" lang="'+editorialLang()+'">'+content.split(/\n\s*\n/).map(p=>'<p>'+esc(p)+'</p>').join('')+'</div>'):'<p role="status" class="policy-language-note">'+t('This document is not available in the current language. Contact the school.','Este documento no está disponible en el idioma actual. Contacta con la escuela.')+'</p>';
 layout('<section class="public-policy"><a class="policy-back" href="#/">'+t('Back to website','Volver al sitio web')+'</a><h1>'+esc(title)+'</h1>'+documentBody+(links?'<nav class="policy-related" aria-label="'+t('Related policies','Políticas relacionadas')+'">'+links+'</nav>':'')+'</section>');
}
function publicClip(l){
 try{const u=new URL(l.public_preview_url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&/\.(mp4|webm)$/i.test(u.pathname)?u.href:''}catch{return ''}
}
function previewBadge(l){
 const url=publicClip(l);
 return url?'<span class="public-preview-badge" data-public-clip="'+esc(url)+'">'+icon('play',14)+t('Preview','Vista previa')+'</span>':'';
}
let activeQuickPreview=null,quickPreviewSequence=0;
function closeQuickPreview(restoreFocus=false){
 const active=activeQuickPreview;if(!active)return;
 activeQuickPreview=null;
 active.video.pause();active.video.removeAttribute('src');active.video.load();
 active.panel.remove();
 active.button.setAttribute('aria-expanded','false');active.button.removeAttribute('aria-controls');
 if(restoreFocus&&active.button.isConnected)active.button.focus({preventScroll:true});
}
function stopHoverPreviews(){
 for(const player of app.querySelectorAll('.public-preview-hover'))player._stopPreview?.();
}
function quickPreviewButton(l){
 return publicClip(l)?'<button type="button" class="quick-preview-toggle" data-quick-preview="'+Number(l.id)+'" aria-expanded="false" aria-label="'+esc(t('Preview ','Vista previa de ')+l.title)+'" title="'+esc(t('Quick preview','Vista previa rápida'))+'">'+icon('play')+'<span>'+t('Quick preview','Vista previa rápida')+'</span></button>':'';
}
function toggleQuickPreview(button){
 if(activeQuickPreview?.button===button){closeQuickPreview(true);return}
 closeQuickPreview();stopHoverPreviews();
 const item=state.lessons.find(l=>Number(l.id)===Number(button.dataset.quickPreview)),url=item&&publicClip(item);
 if(!url||!button.isConnected)return;
 const panel=document.createElement('div');panel.className='quick-preview-panel';panel.id='quick-preview-'+(++quickPreviewSequence);
 panel.innerHTML='<video controls playsinline preload="none" aria-label="'+esc(t('Public preview of ','Vista previa pública de ')+item.title)+'"></video><p class="quick-preview-status" role="status" hidden></p><div class="quick-preview-actions"><a href="#/lesson/'+Number(item.id)+'">'+t('Class details','Detalles de la clase')+' →</a><button type="button" class="quick-preview-close">'+t('Close preview','Cerrar vista previa')+'</button></div>';
 const video=panel.querySelector('video'),status=panel.querySelector('[role="status"]');
 if(lessonArtwork(item))video.poster=lessonArtwork(item);
 video.addEventListener('error',()=>{
  if(activeQuickPreview?.video!==video)return;
  status.textContent=t('Preview unavailable. Open the class details or try again later.','Vista previa no disponible. Abre los detalles de la clase o inténtalo más tarde.');
  status.hidden=false;
 });
 panel.querySelector('.quick-preview-close').addEventListener('click',()=>closeQuickPreview(true));
 panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeQuickPreview(true)}});
 button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-expanded','true');
 button.closest('.card-body').append(panel);activeQuickPreview={button,panel,video};
 video.src=url;
 // Opening a preview does not start playback. Native controls own play, pause and volume.
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){closeQuickPreview();stopHoverPreviews()}});
window.addEventListener('pagehide',()=>{closeQuickPreview();stopHoverPreviews()});
function setupPublicPreviews(){
 const hover=matchMedia('(hover: hover) and (pointer: fine)');
 if(!hover.matches||constrainedMedia())return;
 for(const badge of app.querySelectorAll('[data-public-clip]')){
  const host=badge.parentElement;
  let video=null,timer=null;
  const stop=()=>{clearTimeout(timer);timer=null;if(!video)return;video.pause();video.removeAttribute('src');video.load();video.remove();video=null};
  const start=()=>{
   timer=null;if(!host.isConnected||!host.matches(':hover')||video||activeQuickPreview||constrainedMedia()||document.hidden)return;
   const player=document.createElement('video');
   player.className='public-preview-hover';player.muted=true;player.defaultMuted=true;player.loop=true;player.playsInline=true;player.setAttribute('aria-hidden','true');player.preload='none';player._stopPreview=stop;video=player;
   player.addEventListener('error',()=>{if(video===player)stop()},{once:true});
   host.append(player);player.src=badge.dataset.publicClip;player.play().catch(()=>{if(video===player)stop()});
  };
  host.addEventListener('pointerenter',()=>{clearTimeout(timer);timer=setTimeout(start,200)});
  host.addEventListener('pointerleave',stop);
  host.addEventListener('click',stop);
 }
}
// Failed guest photography is decorative. Keep the media slot and
// caption geometry without showing a broken-image icon or false credit.
function setupGuestPhotoFallback(){
 const guest=app.querySelector('.guest-school');
 if(!guest)return;
 const unavailable=t('Photo unavailable','Foto no disponible');
 for(const figure of guest.querySelectorAll('figure.funnel-hero-photo, figure.funnel-teacher-photo')){
  const image=figure.querySelector('img');
  if(!image)continue;
  const current=()=>guest.isConnected&&figure.isConnected&&image.isConnected&&guest.contains(figure)&&figure.contains(image);
  const fail=()=>{
   // Ignore a detached route, a different pending source or a healthy image.
   if(!current()||!image.complete||image.naturalWidth>0||!image.getAttribute('src'))return;
   figure.dataset.homePhotoUnavailable='true';
   figure.setAttribute('role','img');
   figure.setAttribute('aria-label',unavailable);
   image.setAttribute('aria-hidden','true');
  };
  const recover=()=>{
   if(!current()||!image.complete||!image.naturalWidth||!figure.hasAttribute('data-home-photo-unavailable'))return;
   delete figure.dataset.homePhotoUnavailable;
   figure.removeAttribute('role');
   figure.removeAttribute('aria-label');
   image.removeAttribute('aria-hidden');
  };
  image.addEventListener('error',fail);
  image.addEventListener('load',recover);
  // Cached failures may settle before the route's listeners are attached.
  fail();
 }
}
// Mentorship still images are optional media, not proof of a review when
// their source is unavailable. Keep editorial photo slots but retire only
// failed optional examples/reviews. Never interfere with video controls.
function setupMentorPhotoFallback(){
 const root=app.querySelector('.mentor-public');
 if(!root)return;
 const unavailable=t('Photo unavailable','Foto no disponible');
 for(const figure of root.querySelectorAll('figure.mentor-public-photo,figure.mentor-public-portrait,figure.mentor-example-screen,figure.mentor-review-frame')){
  const image=figure.querySelector('img');if(!image)continue;
  const decorative=figure.matches('.mentor-public-photo,.mentor-public-portrait');
  const section=decorative?null:figure.closest('.mentor-public-section');
  const current=()=>root.isConnected&&figure.isConnected&&image.isConnected&&root.contains(figure)&&figure.contains(image);
  const updateSection=()=>{
   if(!section)return;
   const track=section.querySelector('.mentor-review-track');
   const empty=track?!track.querySelector('.mentor-review-frame:not([hidden])'):figure.hidden;
   if(empty){section.dataset.mentorMediaEmpty='true';section.hidden=true}
   else if(section.hasAttribute('data-mentor-media-empty')){delete section.dataset.mentorMediaEmpty;section.hidden=false}
  };
  const fail=()=>{
   if(!current()||!image.complete||image.naturalWidth>0||!image.getAttribute('src'))return;
   figure.dataset.mentorPhotoUnavailable='true';
   if(decorative){
    figure.setAttribute('role','img');figure.setAttribute('aria-label',unavailable);image.setAttribute('aria-hidden','true');
   }else{figure.hidden=true;updateSection()}
  };
  const recover=()=>{
   if(!current()||!image.complete||!image.naturalWidth||!figure.hasAttribute('data-mentor-photo-unavailable'))return;
   delete figure.dataset.mentorPhotoUnavailable;
   if(decorative){figure.removeAttribute('role');figure.removeAttribute('aria-label');image.removeAttribute('aria-hidden')}
   else{figure.hidden=false;updateSection()}
  };
  image.addEventListener('error',fail);image.addEventListener('load',recover);
  fail(); // A cached failure can settle before this route has been mounted.
 }
}
// Public marketing media can fail independently of the school API.
function setupPromoRecovery(){
 for(const video of app.querySelectorAll('.public-promo video, .home-hero-video, video.home-gallery-media, video.home-review-img')){
  const source=video.querySelector('source'),controls=video.controls,outcome=video.hasAttribute('data-outcome-preview-src');
  let feedback=null;
  const clear=()=>{feedback?.remove();feedback=null};
  if(outcome)video._resetOutcomeRecovery=clear;
  const fail=()=>{
   if(!video.isConnected||(outcome&&(!video.hasAttribute('src')||!video.error)))return;
   if(!controls){
    // Keep the poster (if present) and decorative layout; never show a broken player.
    video.pause();video.hidden=true;video.style.display='none';
    if(video.poster){
     const image=document.createElement('img');image.className=video.className==='home-hero-video'?'home-hero-photo':video.className;image.alt='';image.src=video.poster;video.after(image);
     video.remove();
    }
    return;
   }
   if(feedback)return;
   feedback=document.createElement('div');feedback.className='promo-video-recovery';feedback.setAttribute('role','status');
   const message=document.createElement('span');message.textContent=t('Video unavailable. Try loading it again.','Vídeo no disponible. Intenta cargarlo de nuevo.');
   const retry=document.createElement('button');retry.type='button';retry.className='btn btn-small btn-outline';retry.textContent=t('Retry video','Reintentar vídeo');
   retry.addEventListener('click',()=>{if(outcome&&(!video.hasAttribute('src')||!feedback?.contains(retry)))return;clear();video.load();video.play().catch(()=>{if(video.error)fail()})});
   feedback.append(message,retry);video.after(feedback);
  };
  video.addEventListener('error',fail);
  source?.addEventListener('error',fail);
  video.addEventListener('playing',clear);
  if(video.error)fail();
 }
}
let backgroundVideoObserver;
const visibleBackgroundVideos=new Set();
function syncBackgroundVideo(video){
 if(!video.isConnected)return;
 if(document.hidden||constrainedMedia()||!visibleBackgroundVideos.has(video)){video.pause();return}
 const source=video.querySelector('source[data-src]');
 if(source&&!source.hasAttribute('src')){source.src=source.dataset.src;video.load()}
 video.play().catch(()=>{});
}
function setupBackgroundVideos(){
 backgroundVideoObserver?.disconnect();visibleBackgroundVideos.clear();
 const videos=app.querySelectorAll('video[data-background-video]');
 if(!('IntersectionObserver' in window))return;
 backgroundVideoObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting)visibleBackgroundVideos.add(entry.target);else visibleBackgroundVideos.delete(entry.target);syncBackgroundVideo(entry.target)}},{threshold:.15});
 for(const video of videos)backgroundVideoObserver.observe(video);
}
document.addEventListener('visibilitychange',()=>{for(const video of visibleBackgroundVideos)syncBackgroundVideo(video)});
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>{for(const video of visibleBackgroundVideos)syncBackgroundVideo(video);if(constrainedMedia())stopHoverPreviews()});
navigator.connection?.addEventListener?.('change',()=>{for(const video of visibleBackgroundVideos)syncBackgroundVideo(video);if(constrainedMedia())stopHoverPreviews()});
let websitePreviewCapture=null;
function captureWebsitePreview(page,lang,values){
 const oldContent=state.content,oldLang=state.lang,marker={};let markup='';
 try{
  state.content={...oldContent,[page]:{...oldContent?.[page],[lang]:values}};state.lang=lang;
  websitePreviewCapture=value=>{markup=value;throw marker};
  if(page==='home')home();else if(page==='course')course();else if(page==='mentorship')mentorship();
 }catch(err){if(err!==marker)throw err}
 finally{websitePreviewCapture=null;state.content=oldContent;state.lang=oldLang}
 const tree=document.createElement('template');tree.innerHTML=markup;
 for(const el of tree.content.querySelectorAll('script,iframe,object,embed'))el.remove();
 for(const el of tree.content.querySelectorAll('a,form,button,input,select,textarea,video')){el.removeAttribute('href');el.removeAttribute('action');el.removeAttribute('autoplay');if('disabled' in el)el.disabled=true}
 const css=[...document.querySelectorAll('link[rel="stylesheet"]')].map(el=>'<link rel="stylesheet" href="'+esc(el.href)+'">').join('');
 return '<!doctype html><html lang="'+esc(lang)+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">'+css+'</head><body><main id="app">'+tree.innerHTML+'</main></body></html>';
}
function syncCurriculumPreviews(root,dispose=false){
 if(!root)return;
 for(const video of root.querySelectorAll('[data-curriculum-preview-src],[data-outcome-preview-src]')){
  const lesson=video.closest('.course-curriculum-lesson'),group=video.closest('.course-curriculum-group'),outcome=video.hasAttribute('data-outcome-preview-src');
  const active=!dispose&&video.isConnected&&(outcome?video.closest('.lab-outcome-details')?.open:lesson?.open&&group?.open);
  const src=outcome?video.dataset.outcomePreviewSrc:video.dataset.curriculumPreviewSrc,poster=outcome?video.dataset.outcomePreviewPoster:video.dataset.curriculumPreviewPoster;
  if(active){
   if(!video.hasAttribute('src')){if(outcome)video._resetOutcomeRecovery?.();video.setAttribute('src',src);if(poster)video.setAttribute('poster',poster);}
  }else{
   if(outcome)video._resetOutcomeRecovery?.();
   if(video.hasAttribute('src')){video.pause();video.removeAttribute('src');video.removeAttribute('poster');video.load();}
  }
 }
}
function layout(markup){if(websitePreviewCapture){websitePreviewCapture(markup);return}app.querySelector('.lab-landing')?._disposeCourseSticky?.();app.querySelector('#studentExplore')?._disposeExplore?.();document.body.classList.toggle('is-admin-workspace',markup.includes('class="admin-workspace"'));document.body.classList.toggle('is-study-workspace',markup.includes('class="study-shell'));document.body.classList.toggle('is-student-workspace',markup.includes('class="cabinet"'));backgroundVideoObserver?.disconnect();for(const video of visibleBackgroundVideos)video.pause();visibleBackgroundVideos.clear();app.querySelector('[data-owner-settings="security-activity"]')?._deactivateSecurityActivity?.();syncCurriculumPreviews(app,true);closeQuickPreview();stopHoverPreviews();document.querySelector('.study-content')?._releasePlayback?.();closeShopFilters(false);const offline=(state.serviceIssue||state.courseServiceIssue)?'<div class="site-service-notice" role="status">'+t('Some school services are temporarily unavailable. You can still explore the school; account and purchase features may need attention.','Algunos servicios no están disponibles temporalmente. Puedes explorar la escuela; el acceso y las compras pueden verse afectados.')+'</div>':'';app.innerHTML=offline+markup;syncHeader();if(markup.startsWith('<section class="route-skeleton')||markup.includes('data-route-loading'))return;syncFooterLinks();translatePage(app,state.lang);syncBagButtons();translatePage(document.querySelector('footer'),state.lang);refreshMeta();setupRailControls();setupPublicPreviews();setupGuestPhotoFallback();setupMentorPhotoFallback();setupPromoRecovery();setupBackgroundVideos();mountCourseLanding(app.querySelector('.lab-landing'));syncUsagePreference();trackRoute();if(state.user?.role==='student'){const nav=app.querySelector('.student-topbar .shared-header-actions,.study-header .shared-header-actions');if(nav){const owner=state.user;mountNotifications(nav,{api,lang:state.lang,receiptScope:owner,isCurrent:()=>state.user===owner&&nav.isConnected,settings:()=>{const dialog=$('#studentEmailDialog');if(dialog?.showModal)dialog.showModal();else location.hash='#/account?tab=profile'}})}}}
function scrollPublicSection(hash){if(location.hash!==hash||!/#(?:prices|request)$/.test(hash))return;const target=document.getElementById(hash.split('#').pop());if(!target)return;if(target.matches('#app #prices.course-pricing-section,#app #request.mentor-public-section')&&!target.contains(document.activeElement)){const heading=target.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}}target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
function renderPageLoading(route=currentRoute()){
 const tab=new URLSearchParams(location.hash.split('?')[1]||'').get('tab')||state.tab;
 const kind=skeletonKind(route,tab);
 if(app.querySelector('[data-skeleton="'+kind+'"]')&&app.firstElementChild?.matches('.route-skeleton,.study-loading'))return;
 const skeleton=skeletonMarkup(kind,kind==='catalog'?t('Loading classes','Cargando clases'):t('Loading page','Cargando página'),route);
 if(kind==='study')layout('<div class="study-shell is-single study-loading" data-route-loading>'+headerMarkup('study-header',{leading:headerIcon('#/account?tab=lessons','chevron-left',t('My library','Mi biblioteca')),brand:schoolBrand})+'<article class="study-content">'+skeleton+'</article></div>');
 else layout(kind==='home'&&!state.user?skeleton.replace('data-skeleton=','data-guest-home data-skeleton='):skeleton);
}
function publicState(title,message,actions='',alert=false){return '<section class="public-state"'+(alert?' role="alert"':'')+'><div class="public-state-inner"><h1>'+esc(title)+'</h1><p>'+esc(message)+'</p>'+(actions?'<div class="public-state-actions">'+actions+'</div>':'')+'</div></section>'}
function renderCourseReadUnavailable(){
 const title=explicitCopy(state.lang,'Course information temporarily unavailable','Información del curso no disponible temporalmente','Інформація про курси тимчасово недоступна');
 const message=explicitCopy(state.lang,'We could not retrieve the course list. Try again to check availability.','No pudimos obtener la lista de cursos. Reintenta para comprobar su disponibilidad.','Не вдалося завантажити список курсів. Спробуйте ще раз, щоб перевірити доступність.');
 layout(publicState(title,message,'<button type="button" class="btn btn-outline" data-course-read-retry>'+t('Try again','Reintentar')+'</button>'+btn(t('My account','Mi cuenta'),'account','btn-outline'),true));
}
function renderCatalogUnavailable(){layout(publicState(t('Classes are temporarily unavailable','Las clases no están disponibles temporalmente'),t('We could not retrieve the catalog. Please try again.','No pudimos obtener el catálogo. Inténtalo de nuevo.'),'<button type="button" class="btn btn-outline" data-catalog-retry="1">'+t('Try again','Reintentar')+'</button>',true))}
function section(title,content,kicker='',cls=''){return '<section class="section '+cls+'"><div class="section-inner">'+(kicker?'<p class="eyebrow">'+kicker+'</p>':'')+(title?'<h2>'+title+'</h2>':'')+content+'</div></section>'}

function homeExperienceContent(topic){
 const topics={
  championships:{title:t('CHAMPIONSHIPS','CAMPEONATOS'),rows:[
   ['Stripper Style Exotic Pole Dance','1st · 2015 / 3rd · 2017 / 1st · 2021'],
   ['Temptation Exotic Pole Championship','1st · 2015 / 1st · 2016'],
   ['Paranoia Pole Championship','3rd · 2016']]},
  shows:{title:t('SHOWS','ESPECTÁCULOS'),rows:[['Temptation','2017'],['Pole Doll','2017'],['Palmira','2017'],['Revolution','2018'],['ZHARA','2018']]},
  judging:{title:t('JUDGING & POLECON','JURADO Y POLECON'),rows:[['International Pole Convention',t('Teacher','Profesora')]]}
 };
 const {title,rows}=topics[topic]||topics.championships;
 return '<h3>'+esc(title)+'</h3><ul class="home-experience-list">'+rows.map(([name,result])=>'<li><strong>'+esc(name)+'</strong><span>'+esc(state.lang==='es'?result.replaceAll('1st','1.º').replaceAll('3rd','3.º'):result)+'</span></li>').join('')+'</ul>';
}
// Acquisition page: public information and a single primary entry to free learning.
function freeEntryContext(lesson){
 if(!lesson||lesson.playback_ready===false)return '';
 const loc=publicLoc,duration=Number(lesson.duration);
 return '<p id="freeEntryContext" class="meta funnel-note free-entry-context"><strong>'+esc(stripFreeDemoSuffix(String(lesson.title||'')))+'</strong>'+(Number.isFinite(duration)&&duration>0?' · '+esc(durationLabel(duration)):'')+(!state.user?'<br>'+loc('Free account required. No payment required.','Necesitas una cuenta gratis. No se requiere pago.','Потрібен безкоштовний акаунт. Без оплати.'):'')+'</p>';
}
function guruPeriodText(course){
 const days=Number(course?.guru_feedback_days);if(!Number.isSafeInteger(days)||days<=0)return '';
 return esc(state.lang==='uk'?'Період надсилання Guru: '+days+' днів від підтвердження доступу.':state.lang==='es'?'Plazo de entregas Guru: '+days+' días desde la confirmación del acceso.':'Guru submission period: '+days+' days from access confirmation.');
}
function homeFaq(demo){
 const tr=(en,es,uk)=>state.user?en:explicitCopy(state.lang,en,es,uk);
 return editableFaq('home',[
 [tr('Do I need dance experience to start?','¿Necesito experiencia en danza para empezar?','Чи потрібен досвід у танцях, щоб почати?'),tr('No. Legwork Lab includes introductory technique, and each individual class lists its level.','No. Legwork Lab incluye técnica introductoria y cada clase individual indica su nivel.','Ні. У Legwork Lab є вступні заняття з техніки, а в описі окремих уроків вказано рівень.')],
 [tr('Can I try a class before buying?','¿Puedo probar una clase antes de comprar?','Чи можна спробувати урок до покупки?'),demo?(state.lang==='uk'?'Так. Обраний безкоштовний урок доступний після входу або створення акаунта, без оплати.':state.lang==='es'?'Sí. La clase gratuita seleccionada está disponible al iniciar sesión o crear una cuenta, sin pago.':'Yes. The selected free class is available after signing in or creating an account, with no payment required.'):(state.lang==='uk'?'Наразі в каталозі немає доступного безкоштовного уроку. Перегляньте актуальні уроки.':state.lang==='es'?'Actualmente no hay una clase gratuita disponible en el catálogo. Consulta las clases disponibles.':'A free class is not currently listed as available. Explore the catalog for current options.')],
 [tr('Do I need a pole for every lesson?','¿Necesito una barra para todas las clases?','Чи для кожного уроку потрібен пілон?'),tr('No. Individual classes list their equipment and some work with other stable support.','No. Cada clase indica el equipo necesario; algunas se pueden hacer con otro apoyo estable.','Ні. Потрібне обладнання вказане в описі уроку. Для деяких уроків підійде інша стійка опора.')],
 [tr('Can I buy just one lesson?','¿Puedo comprar una sola clase?','Чи можна купити лише один урок?'),tr('Yes. Choose individual classes or active bundles from the Classes library.','Sí. En el catálogo puedes elegir clases individuales o paquetes disponibles.','Так. У каталозі можна вибрати окремий урок або доступний комплект.')],
 [tr('How does personal feedback work?','¿Cómo funcionan los comentarios personales?','Як отримати персональний відгук?'),tr('The Guru course plan includes homework and teacher feedback; Mentorship offers an individual video review.','El plan Guru incluye tareas y comentarios de la profesora. La mentoría ofrece una revisión individual en vídeo.','У тарифі Guru викладачка перевіряє домашні завдання й дає відгук. У менторстві можна замовити індивідуальний розбір відео.')],
 [tr('Will I receive a certificate?','¿Recibiré un certificado?','Чи отримаю я сертифікат?'),state.lang==='uk'?'Сертифікат видає школа вручну після завершення всіх опублікованих уроків курсу, на який ви записані. Для Guru також потрібно надіслати всі домашні завдання, отримати відгуки й схвалення школи. Окремий придбаний урок сам собою не дає права на сертифікат.':state.lang==='es'?'La escuela emite certificados manualmente tras completar todas las clases publicadas del curso en el que estás inscrita. Guru también exige entregar todas las tareas, recibir comentarios y obtener su aprobación. Comprar una clase individual no da derecho automáticamente a un certificado.':'The school issues certificates manually after all published lessons in your enrolled course are completed. Guru also requires every homework assignment to be submitted, reviewed and approved. An individual lesson purchase does not automatically qualify for a certificate.']
 ])}
function home(){
 const loc=publicLoc;
 const demo=featuredFreeLesson(state.lessons),courseTarget='#/'+courseEntryRoute(),demoTarget=demo?(state.user?.role==='student'?'#/study/':'#/lesson/')+Number(demo.id):courseTarget;
 const freeLabel=demo?loc('Start with a free lesson','Empieza con una clase gratis','Почати з безкоштовного уроку'):loc('Explore courses','Explora los cursos','Переглянути курси');
 const sectionIndex=(number,en,es,uk)=>'<p class="home-editorial-index">'+number+' — '+loc(en,es,uk)+'</p>';
 const stageOptions=state.user?{}:{priority:true,credit:explicitCopy(state.lang,'Photo: TSN · Ukraine’s Got Talent','Foto: TSN · Ukraine’s Got Talent','Фото: ТСН · Україна має талант')};
 const portraitOptions=state.user?{}:{credit:explicitCopy(state.lang,'Photo: PoleCon · 2024 interview','Foto: PoleCon · entrevista de 2024','Фото: PoleCon · інтерв’ю 2024 року')};
 const hero=mediaPicture('home_hero_poster','funnel-hero-photo',mediaFigure('stage','funnel-hero-photo',stageOptions));
 const portrait=mediaPicture('mentorship_portrait','funnel-teacher-photo',mediaFigure('portrait','funnel-teacher-photo',portraitOptions));
 const courses=orderedPublicCourses(),primary=courses[0];
 const featured=primary?.slug==='legwork-lab';
 const courseImage=featured?mediaPicture('home_course_poster','funnel-product-photo',''):'';
 const courseMarkup=primary?'<a class="funnel-course home-program-primary" href="#/'+courseRoute(primary)+'">'+(courseImage||'<div class="funnel-course-art">'+(featured?legworkLockup(primary.title):esc(primary.title))+'</div>')+'<div class="funnel-course-copy"><p class="home-program-kicker">'+loc('The complete program','El programa completo','Повна програма')+'</p><h3>'+esc(primary.title)+'</h3><p>'+ (featured?loc('A structured path from fundamentals to advanced technique.','Un recorrido desde los fundamentos hasta la técnica avanzada.','Послідовне навчання від основ до складної техніки.'):esc(primary.description||''))+'</p><span class="funnel-product-link">'+loc('View program','Ver programa','Переглянути програму')+icon('arrow-up-right',20)+'</span></div></a>':'';
 const moreCourses=courses.slice(1).map(c=>'<a class="funnel-secondary-product" href="#/'+courseRoute(c)+'"><div><h3>'+esc(c.title)+'</h3><p>'+loc('View program','Ver programa','Переглянути програму')+'</p></div>'+icon('arrow-up-right',20)+'</a>').join('');
 const image=lessonArtwork(state.lessons.find(l=>lessonArtwork(l))),mentorImage=mediaInline('mentorship_portrait','funnel-product-thumb');
 const secondary=(href,title,copy,art)=>'<a class="funnel-secondary-product" href="'+href+'">'+art+'<div><h3>'+title+'</h3><p>'+copy+'</p></div>'+icon('arrow-up-right',20)+'</a>';
 const reviewKeys=approvedMediaKeys('home_review',6);
 const reviews=reviewKeys.length?'<section class="funnel-section home-reviews-published"><h2>'+loc('From our students','De nuestras alumnas','Від наших учениць')+'</h2><div class="funnel-review-grid">'+reviewKeys.map(key=>'<div class="home-review-frame">'+approvedMedia('home_review',key,'home-review-img')+'</div>').join('')+'</div></section>':'';
 const artwork=demo?lessonArtwork(demo):'';
 const demoBlock=demo?'<section class="funnel-section home-free-invite">'+sectionIndex('01','Discover your movement','Descubre tu movimiento','Відкрий свій рух')+'<div class="home-free-layout">'+(artwork?'<div class="home-free-visual"><a class="funnel-demo-cover" href="'+demoTarget+'" aria-label="'+freeLabel+'">'+lazyPublicLessonArtwork(artwork)+'<span>'+icon('play',24)+'</span></a></div>':'')+'<div class="home-free-copy"><h2>'+loc('Your first class is on me.','Tu primera clase corre por mi cuenta.','Твій перший урок — у подарунок.')+'</h2><p>'+loc('Experience the teaching method before choosing your program.','Conoce el método de enseñanza antes de elegir tu programa.','Познайомся з методикою викладання перед вибором програми.')+'</p><h3>'+esc(stripFreeDemoSuffix(demo.title))+'</h3>'+publicLessonMetadata(demo)+'<a class="btn btn-outline funnel-free-button" href="'+demoTarget+'">'+loc('Watch free class','Ver clase gratuita','Дивитися безкоштовний урок')+icon('arrow-up-right',18)+'</a>'+(!state.user?'<p class="funnel-note">'+loc('Free account required. No payment required.','Necesitas una cuenta gratis. No se requiere pago.','Потрібен безкоштовний акаунт. Без оплати.')+'</p>':'')+'</div></div></section>':'';

 // Previously published default copy is migrated visually; non-default admin edits stay editable.
 const legacy={en:{eyebrow:'SVITLANA YURCHAK · DANCE EDUCATION',headlineTop:'HI THERE! SVITLANA YURCHAK,',headlineAccent:'EXOTIC POLE ARTIST & COACH',intro:'Online exotic pole dance lessons from the basics to advanced technique. Learn to move with confidence and your own style.'},es:{eyebrow:'SVITLANA YURCHAK · EDUCACIÓN EN DANZA',headlineTop:'HOLA, SOY SVITLANA YURCHAK,',headlineAccent:'ARTISTA Y PROFESORA DE EXOTIC POLE',intro:'Aprende exotic pole dance con confianza, técnica y estilo propio.'}};
 const copy=(key,en,es,uk)=>{const old=legacy[editorialLang()]?.[key],value=editorial('home',key);return state.lang==='uk'||!value||value===esc(old)?loc(en,es,uk):value};
 if(!state.user){
  const cta=(label,klass='guest-cta')=>'<span class="'+klass+'">'+label+icon('arrow-right',19)+'</span>';
  const courseLink=primary?courseTarget:demo?demoTarget:'#/shop';
  const mainLabel=primary?loc('Choose a program','Elegir un programa','Обрати програму'):demo?freeLabel:loc('Explore classes','Explorar clases','Переглянути уроки');
  const next=(href,title,subtitle,glyph)=>'<a class="guest-format" href="'+href+'"><span class="guest-glyph">'+icon(glyph,19)+'</span><div><h3>'+title+'</h3><p>'+subtitle+'</p></div>'+icon('chevron-right',18)+'</a>';
  const points=featured?'<ul class="guest-benefits"><li>'+icon('check',16)+loc('From simple to complex','De lo sencillo a lo complejo','Від простого до складного')+'</li><li>'+icon('check',16)+loc('Step-by-step technique practice','Práctica sistemática de la técnica','Системна робота над технікою')+'</li></ul>':'';
  const program=primary?'<section class="guest-program"><h2>'+loc('Training program','Programa de formación','Програма навчання')+'</h2><a class="funnel-course home-program-primary" href="#/'+courseRoute(primary)+'">'+(courseImage||'<div class="funnel-course-art">'+(featured?legworkLockup(primary.title):esc(primary.title))+'</div>')+'<div class="funnel-course-copy"><h3>'+esc(primary.title)+'</h3><p>'+(featured?loc('A structured path from foundational movement to advanced technique.','Un recorrido desde los movimientos básicos hasta las técnicas avanzadas.','Послідовне навчання від базових рухів до складних технік.'):esc(primary.description||''))+'</p>'+points+cta(loc('View program','Ver programa','Переглянути програму'))+'</div></a>'+moreCourses+'</section>':'';
  // A numbered title carries its own lesson index. Preserve all other owner titles verbatim.
  const demoTitle=demo?stripFreeDemoSuffix(demo.title):'';
  const demoOrdinal=demoTitle.match(/^Lesson (\d{1,3})\s*·\s*(.+)$/u);
  const demoLessonNumber=demoOrdinal?explicitCopy(state.lang,'Lesson ','Clase ','Урок ')+demoOrdinal[1]:'';
  const trial=demo?'<section class="home-free-invite guest-trial"><div class="guest-trial-eyebrow"><span>'+icon('play',18)+'</span>'+loc('Free','Gratis','Безкоштовно')+'</div><div class="home-free-layout">'+(artwork?'<a class="funnel-demo-cover" href="'+demoTarget+'" aria-label="'+freeLabel+'">'+lazyPublicLessonArtwork(artwork)+'</a>':'')+'<div class="home-free-copy"><h2>'+loc('Start with one lesson','Empieza con una clase','Почни з одного уроку')+'</h2><p>'+loc('Get to know the teaching method before choosing a program.','Conoce el método de enseñanza antes de elegir un programa.','Познайомся з методикою викладання перед вибором програми.')+'</p><div class="guest-demo-info"><h3>'+esc(demoOrdinal?demoOrdinal[2]:demoTitle)+'</h3>'+publicLessonMetadata(demo,false,demoLessonNumber)+'</div><a class="funnel-free-button guest-watch" href="'+demoTarget+'">'+loc('Watch lesson','Ver clase','Дивитися урок')+icon('play',18)+'</a><small>'+loc('Free account required. No payment required.','Necesitas una cuenta gratuita. No se requiere pago.','Потрібен безкоштовний акаунт. Без оплати.')+'</small></div></div></section>':'';
  const ctaAttr=demo&&!primary?' data-funnel-entry="free" aria-describedby="freeEntryContext"':'';
  return layout('<div class="funnel-home guest-school"><section class="funnel-hero"><div class="funnel-hero-visual">'+hero+'</div><div class="funnel-hero-copy"><p class="funnel-kicker" data-no-i18n>'+copy('eyebrow','Online exotic pole school','Escuela online de exotic pole','Онлайн-школа exotic pole')+'</p><h1 data-no-i18n>'+copy('headlineTop','Master legwork.','Domina el legwork.','Опануй legwork.')+' <span>'+copy('headlineAccent','Move your own way.','Muévete a tu manera.','Рухайся по-своєму.')+'</span></h1><p class="funnel-intro" data-no-i18n>'+copy('intro','From foundational movement to advanced technique with Svitlana Yurchak.','De los movimientos básicos a las técnicas avanzadas con Svitlana Yurchak.','Від базових рухів до складних технік зі Світланою Юрчак.')+'</p><div class="funnel-hero-actions"><a class="guest-cta funnel-primary" href="'+courseLink+'"'+ctaAttr+'>'+mainLabel+icon('arrow-right',19)+'</a>'+(demo&&primary?'<a class="guest-try" data-funnel-entry="free" href="'+demoTarget+'" aria-describedby="freeEntryContext">'+icon('play',17)+loc('Try a free lesson','Probar una clase gratis','Спробувати безкоштовний урок')+'</a>':'')+'</div>'+(demo?'<div class="sr-only">'+freeEntryContext(demo)+'</div>':'')+'</div></section><section class="funnel-trust" aria-label="'+loc('Teaching experience','Experiencia docente','Досвід викладання')+'"><div><strong>'+loc('5,000+','5.000+','5 000+')+'</strong><span>'+loc('Students','Alumnas','учениць')+'</span></div><div><strong>'+loc('13 years','13 años','13 років')+'</strong><span>'+loc('Teaching experience','Experiencia docente','досвіду викладання')+'</span></div></section><div class="guest-main home-courses"><div class="guest-offers">'+program+trial+'</div><section class="guest-formats"><h2>'+loc('Other formats','Otros formatos','Інші формати')+'</h2>'+next('#/shop',loc('Video lessons','Videoclases','Відеоуроки'),loc('Individual techniques and movements','Técnicas y movimientos individuales','Окремі техніки та рухи'),'video')+next('#/mentorship',loc('Mentorship','Mentoría','Менторство'),loc('Personal feedback on your dancing','Comentarios personales sobre tu baile','Персональний розбір танцю'),'message-circle')+'</section>'+reviews+'<section class="funnel-teacher">'+portrait+'<div><h2>'+loc('Hi, I’m Svitlana!','¡Hola, soy Svitlana!','Привіт, я Світлана!')+'</h2><p>'+loc('Exotic pole artist, coach and creator of the Flexi Legs technique.','Artista de exotic pole, entrenadora y creadora de la técnica Flexi Legs.','Артистка exotic pole, тренерка та авторка техніки Flexi Legs.')+'</p><a class="guest-story" href="#/about">'+loc('My story','Mi historia','Моя історія')+icon('arrow-right',18)+'</a></div></section><section class="funnel-faq"><h2>'+loc('Frequently asked questions','Preguntas frecuentes','Поширені запитання')+'</h2>'+homeFaq(demo)+'</section></div></div>');
 }
 const h1=copy('headlineTop','Find your own','Encuentra tu propia','Знайди свій')+' '+copy('headlineAccent','way to move.','forma de moverte.','спосіб рухатися.');
 layout('<div class="funnel-home home-editorial"><section class="funnel-hero home-hero"><div class="funnel-hero-copy"><p class="funnel-kicker" data-no-i18n>'+copy('eyebrow','ONLINE EXOTIC POLE SCHOOL','ESCUELA ONLINE DE EXOTIC POLE','ОНЛАЙН-ШКОЛА EXOTIC POLE')+'</p><h1 data-no-i18n>'+h1+'</h1><p class="funnel-intro" data-no-i18n>'+copy('intro','Master legwork, refine your technique and discover your own dance style.','Domina el legwork, mejora tu técnica y descubre tu propio estilo.','Опануй legwork, вдосконалюй техніку та знайди власний стиль танцю.')+'</p><div class="funnel-hero-actions"><a class="btn btn-red funnel-primary" data-funnel-entry="free" href="'+demoTarget+'"'+(demo?' aria-describedby="freeEntryContext"':'')+'>'+freeLabel+icon('arrow-up-right',20)+'</a>'+(demo&&primary?'<a class="funnel-text-link" href="'+courseTarget+'">'+loc('Explore '+primary.title,'Descubre '+primary.title,'Переглянути '+primary.title)+icon('arrow-up-right',18)+'</a>':'')+'</div>'+freeEntryContext(demo)+'</div><div class="funnel-hero-visual">'+hero+'</div></section>'+
 '<section class="funnel-trust" aria-label="'+loc('Teaching experience','Experiencia docente','Досвід викладання')+'"><div><strong>5,000+</strong><span>'+loc('Students','Alumnas','Учениць')+'</span></div><div><strong>'+loc('13 years','13 años','13 років')+'</strong><span>'+loc('Teaching experience','Experiencia docente','Досвід викладання')+'</span></div></section>'+
 demoBlock+
 '<section class="funnel-section home-courses">'+sectionIndex(demo?'02':'01','Learn your way','Aprende a tu manera','Навчайся по-своєму')+'<h2>'+loc('Choose your path.','Elige tu camino.','Обери свій шлях.')+'</h2><div class="funnel-products">'+courseMarkup+moreCourses+secondary('#/shop',loc('Video classes','Videoclases','Відеоуроки'),loc('Individual lessons and techniques','Clases y técnicas individuales','Окремі уроки та техніки'),image?'<img class="funnel-product-thumb" src="'+esc(image)+'" alt="" loading="lazy" decoding="async">':'')+secondary('#/mentorship',loc('Mentorship','Mentoría','Менторство'),loc('Personal feedback on your dancing','Comentarios personales sobre tu baile','Персональний розбір твого танцю'),mentorImage)+'</div></section>'+
 reviews+
 '<section class="funnel-section funnel-teacher">'+portrait+'<div>'+sectionIndex(demo?'03':'02','Meet your teacher','Conoce a tu profesora','Познайомся з викладачкою')+'<h2>'+loc('Hi, I’m Svitlana.','Hola, soy Svitlana.','Привіт, я Світлана.')+'</h2><p>'+loc('Svitlana Yurchak — exotic pole artist, coach and creator of the Flexi Legs technique.','Svitlana Yurchak — artista de exotic pole, profesora y creadora de la técnica Flexi Legs.','Світлана Юрчак — артистка exotic pole, тренерка та авторка техніки Flexi Legs.')+'</p><a class="funnel-text-link" href="#/about">'+loc('My story','Mi historia','Моя історія')+icon('arrow-up-right',18)+'</a></div></section>'+
 '<section class="funnel-section funnel-faq"><h2>'+loc('Frequently asked questions','Preguntas frecuentes','Поширені запитання')+'</h2>'+homeFaq(demo)+'</section><section class="funnel-final"><h2>'+loc('Ready to move?','¿Lista para moverte?','Готова рухатися?')+'</h2><a class="btn btn-red funnel-primary" href="'+demoTarget+'">'+freeLabel+'</a></section></div>');
}
function aboutPage(){
 // Retain the genuine story and teaching philosophy from the original website.
 // Never display fake review cards or unapproved photos.
 const timeline=[
  ['01',t('The beginning','El comienzo'),t('Svitlana began pole dance at 21, without a dance or sports background.','Svitlana comenzó pole dance a los 21 años, sin experiencia previa en danza ni deporte.')],
  ['02',t('A turning point','Un punto de inflexión'),t('Shoulder injuries led her to explore floor waves and new ways to move.','Las lesiones de hombro la llevaron a explorar las ondas en el suelo y nuevas formas de moverse.')],
  ['03',t('Her own technique','Una técnica propia'),t('From that exploration came original elements and the Flexi Legs method.','De esa exploración surgieron elementos originales y el método Flexi Legs.')],
  ['04',t('Beyond the studio','Más allá del estudio'),t('Performances, competitions and workshops shaped her work as a dancer.','Las actuaciones, competiciones y talleres marcaron su trayectoria como bailarina.')],
  ['05',t('Teaching online','Enseñar online'),t('By 2026: 14 years of pole dance, 11 in exo style and 13 years of teaching.','En 2026: 14 años de pole dance, 11 de estilo exo y 13 de enseñanza.')]
 ];
 const journey=timeline.map(([number,title,description],i)=>{
  const key='home_timeline_'+(i+1);
  const picture=state.media?.[key]?.url?'<div class="home-journey-image">'+mediaInline(key,'home-journey-img')+'</div>':'';
  return '<li class="home-journey-item'+(picture?'':' is-text-only')+'">'+picture+'<span class="home-journey-num">'+number+'</span><div><h3>'+title+'</h3><p>'+description+'</p></div></li>';
 }).join('');
 const principles=[
  [t('Know the path from zero','Conozco el camino desde cero'),t('Svitlana started pole dance at 21 with no dance or sports background.','Svitlana empezó pole dance a los 21 años sin experiencia en danza ni deporte.')],
  [t('A method born from limitations','Un método nacido de las limitaciones'),t('Her method grew from working around physical limitations rather than forcing flexibility.','Su método nació de adaptarse a las dificultades físicas sin forzar la flexibilidad.')],
  [t('More than 5,000 students','Más de 5.000 alumnas'),t('Students at different levels have trained with her method.','Alumnas de diferentes niveles han entrenado con su método.')],
  [t('Always improving','Siempre mejorando'),t('The courses evolve with teaching experience and real student feedback.','Los cursos evolucionan con la experiencia docente y los comentarios reales de las alumnas.')]
 ];
 const benefits=principles.map(([title,description],i)=>
  '<article class="home-method-item"><span>'+(i===2?'5k+':'0'+(i+1))+'</span><h3>'+title+'</h3><p>'+description+'</p></article>'
 ).join('');

 const galleryKeys=approvedMediaKeys('home_workshop',7);
 const gallery=galleryKeys.length
  ?'<section class="section home-section home-gallery"><div class="section-inner"><p class="home-section-note">'+t('MOMENTS FROM THE STUDIO','MOMENTOS DEL ESTUDIO')+'</p><h2>'+t('In motion.','En movimiento.')+'</h2><div class="home-gallery-grid">'+galleryKeys.map(key=>'<div class="gallery-frame">'+approvedMedia('home_workshop',key,'home-gallery-media')+'</div>').join('')+'</div></div></section>'
  :'';
 const signup=(id,purpose,label)=>'<form class="home-signup-form" id="'+id+'"><input type="hidden" name="purpose" value="'+purpose+'"><div class="home-signup-line"><label class="sr-only" for="'+id+'Email">'+t('Email address','Correo electrónico')+'</label><input id="'+id+'Email" class="field" type="email" name="email" placeholder="'+t('Your email','Tu correo electrónico')+'" autocomplete="email" required maxlength="254"><button class="btn btn-dark" type="submit">'+label+'</button></div><label class="home-signup-consent"><input type="checkbox" name="consent" required> '+t('I agree to receive emails about this offer.','Acepto recibir correos sobre esta oferta.')+'</label></form>';
 const interview=state.media?.home_interview;
 const interviewUrl=interview?.type==='link'&&/^https:\/\//.test(interview.url)?interview.url:MEDIA.portrait.source;
 const socialLinks=schoolPublicLinks().filter(link=>['Instagram','YouTube'].includes(link.category));
 const connections='<section class="section home-section home-connections"><div class="section-inner"><p class="home-section-note">'+t('BEYOND THE SCHOOL','MÁS ALLÁ DE LA ESCUELA')+'</p><h2>'+t('Interviews & social media','Entrevistas y redes sociales')+'</h2><div class="home-connection-grid"><a class="home-connection-card" href="'+esc(interviewUrl)+'" target="_blank" rel="noopener noreferrer">'+mediaInline('home_interview_cover','home-connection-image')+'<span>'+t('INTERVIEW','ENTREVISTA')+'</span><strong>'+t('Meet Svitlana','Conoce a Svitlana')+'</strong><small>'+t('Read the interview','Leer la entrevista')+' ↗</small></a>'+socialLinks.map(link=>'<a class="home-connection-card" href="'+esc(link.url)+'" target="_blank" rel="noopener noreferrer"><span>'+esc(link.category.toUpperCase())+'</span><strong>'+esc(link.label)+'</strong><small>'+t('Open profile','Abrir perfil')+' ↗</small></a>').join('')+'</div></div></section>';
 const bookInvite='<section class="section home-section home-book"><div class="section-inner"><div><p class="eyebrow">'+t('COMING SOON','PRÓXIMAMENTE')+'</p><h2>'+t('My book','Mi libro')+'</h2><p>'+t('Join the waiting list for updates when the book is ready.','Únete a la lista de espera para recibir noticias cuando el libro esté listo.')+'</p></div>'+signup('bookSubscribeForm','book',t('Join the waitlist','Unirme a la lista'))+'</div></section>';

 layout('<div class="about-public"><section class="section home-section about-public-intro"><div class="section-inner"><div class="about-intro-copy"><p class="about-kicker">'+t('MEET YOUR TEACHER','CONOCE A TU PROFESORA')+'</p><h1>Svitlana Yurchak<span class="about-period">.</span></h1><p>'+t('Exotic pole artist, coach and creator of the Flexi Legs technique.','Artista y profesora de exotic pole, creadora de la técnica Flexi Legs.')+'</p></div>'+mediaPicture('mentorship_portrait','about-portrait',mediaFigure('portrait','about-portrait'))+'<div class="about-stats"><div><strong>14</strong><span>'+t('Years in pole','Años en pole')+'</span></div><div><strong>13</strong><span>'+t('Years teaching','Años enseñando')+'</span></div><div><strong>5k+</strong><span>'+t('Students','Alumnas')+'</span></div></div></div></section>'+
  '<section class="section home-section home-story"><div class="section-inner"><div class="home-story-head"><div><p class="home-section-note">'+t('THE STORY','LA HISTORIA')+'</p><h2>'+t('My story','Mi historia')+'</h2></div><p class="home-intro-lead">'+t('Every technique has a story. This one started long before an online school.','Cada técnica tiene una historia. Esta comenzó mucho antes de la escuela online.')+'</p></div><ol class="home-journey">'+journey+'</ol></div></section>'+
  '<section class="section home-section home-method"><div class="section-inner"><div class="home-method-head"><p class="home-section-note">'+t('THE APPROACH','EL ENFOQUE')+'</p><h2>'+t('Why my courses','Por qué mis cursos')+'</h2></div><div class="home-method-grid">'+benefits+'</div></div></section>'+
  '<section class="section home-section home-recognition" aria-labelledby="home-awards-title"><div class="section-inner"><div class="home-awards-head"><h2 id="home-awards-title">'+t('Titles & awards','Títulos y premios')+'</h2></div><ul class="home-awards-highlights"><li><strong>Exotic Dancer of the Year</strong><small>2016</small></li><li><strong>UPA · Top 15</strong></li><li><strong>Ukraine’s Got Talent</strong><small>2021 · '+t('Semifinalist','Semifinalista')+'</small></li><li><strong>'+t('Founder of YURCHAK apparel','Fundadora de la marca YURCHAK')+'</strong></li></ul><details class="home-awards-history"><summary><span>'+(state.lang==='uk'?'Змагання, шоу та викладання':t('Competitions, shows & teaching','Competiciones, espectáculos y docencia'))+'</span>'+icon('chevron-down',18)+'</summary><div class="home-awards-detail">'+['championships','shows','judging'].map(topic=>'<section class="home-awards-category">'+homeExperienceContent(topic)+'</section>').join('')+'</div></details></div></section>'+
gallery+connections+bookInvite+'<section class="section home-section"><div class="section-inner">'+btn(t('Explore the school','Explora la escuela'),'','btn-red')+'</div></section></div>');
}
// Generic published course pages use only the course's own public metadata.
const isFeaturedDemo=l=>l?.free&&l.slug==='legwork-lab'&&l.title==='Lesson 8 · Leg Throw Over the Pole (Free Demo)';
function featuredFreeLesson(lessons){
 return lessons.find(l=>isFeaturedDemo(l)&&l.playback_ready!==false)||lessons.find(l=>l.free&&l.playback_ready!==false);
}
function courseDirectory(){
 const cards=orderedPublicCourses().map(c=>{
  const lessons=state.lessons.filter(l=>Number(l.course_id)===Number(c.id));
  const cover=lessonArtwork(lessons.find(l=>lessonArtwork(l)));
  return '<article class="card"><a class="lesson-cover '+(cover?'has-image':'')+'" href="#/'+courseRoute(c)+'">'+(cover?'<img data-lesson-artwork class="lesson-cover-image" src="'+esc(cover)+'" alt="" loading="lazy" decoding="async">':'')+'<span class="lesson-cover-top">'+esc(c.title)+'</span></a><div class="card-body"><h3><a href="#/'+courseRoute(c)+'">'+esc(c.title)+'</a></h3><p>'+esc(c.description||'')+'</p><p class="meta">'+lessons.length+' '+t('lessons','clases')+' · '+t('From','Desde')+' '+courseMoney(c.price)+'</p>'+btn(t('Explore course','Ver curso'),courseRoute(c),'btn-outline')+'</div></article>';
 }).join('');
 const meta=catalogSeo('/courses',state.lang);layout('<section class="section"><div class="section-inner"><p class="eyebrow">'+t('ONLINE SCHOOL','ESCUELA ONLINE')+'</p><h1>'+esc(meta.heading)+'</h1><p class="description">'+esc(meta.description)+'</p>'+(cards?'<div class="grid grid-3">'+cards+'</div>':'<p>'+t('There are no courses on sale right now.','No hay cursos a la venta en este momento.')+'</p>'+btn(t('My account','Mi cuenta'),'account','btn-outline'))+'</div></section>');
}
function dynamicCourse(route){
 const c=courseByRoute(route);
 if(!c)return layout(publicState(t('Course not available','Curso no disponible'),t('This course is not currently on sale. Already enrolled? Open your library.','Este curso no está a la venta. Si ya tienes acceso, abre tu biblioteca.'),btn(t('Browse courses','Ver cursos'),'courses','btn-dark')+btn(t('My account','Mi cuenta'),'account','btn-outline')));
 const lessons=orderedCourseLessons(state.lessons,c.id);
 const free=lessons.find(l=>l.playback_ready!==false&&(l.free===1||l.free===true)),cover=lessonArtwork(lessons.find(l=>lessonArtwork(l)));
 const duration=totalListedMinutes(lessons);
 const target='#/'+courseRoute(c)+'#prices';
 const tiles=lessons.map((l,i)=>'<a class="course-program-card" href="#/lesson/'+Number(l.id)+'"><span class="course-program-visual">'+(lessonArtwork(l)?'<img data-lesson-artwork src="'+esc(lessonArtwork(l))+'" loading="lazy" decoding="async" alt="">':'<span class="course-program-empty" aria-hidden="true"></span>')+previewBadge(l)+'<span class="course-lesson-number">'+String(i+1).padStart(2,'0')+'</span></span><span class="course-program-info"><strong>'+esc(l.title)+'</strong><small>'+esc(l.level||'')+' · '+durationLabel(l.duration)+(l.free?' · '+t('FREE','GRATIS'):'')+'</small></span></a>').join('');
 const plans=[{title:t('Independent','Independiente'),price:c.price,plan:'self',items:[t('Full course library','Biblioteca completa del curso'),t('Learn at your own pace','Aprende a tu ritmo'),t('Track your progress','Sigue tu progreso'),t('Certificate after school approval','Certificado tras aprobación de la escuela')]},{title:'Guru',price:c.guru_price,plan:'guru',items:[t('Everything in Independent','Todo lo de Independiente'),t('Submit homework','Envía tareas'),t('Get teacher feedback','Recibe comentarios'),t('Certificate pathway after completion','Certificado tras completar los requisitos')]}];
 const pricing=plans.map(p=>'<div class="price-card'+(p.plan==='guru'?' featured':'')+'"><h3>'+p.title+'</h3><p class="price">'+courseMoney(p.price)+'</p><ul class="course-includes">'+p.items.map(item=>'<li>'+item+'</li>').join('')+'</ul>'+(p.plan==='guru'&&guruPeriodText(c)?'<p class="meta guru-period-context">'+guruPeriodText(c)+'</p>':'')+coursePlanAction(c,p.plan,'<button type="button" class="btn '+(p.plan==='guru'?'btn-red':'btn-dark')+'" data-order="course" data-plan="'+p.plan+'" data-id="'+Number(c.id)+'" data-display-price="'+p.price+'" data-display-guru-days="'+(Number(c.guru_feedback_days)||0)+'">'+t('Choose','Elegir')+' '+p.title+'</button>',p.plan==='guru'?'btn-red':'btn-dark')+'</div>').join('');
 layout('<section class="ref-course-hero"><div class="ref-wrap"><h1 data-no-i18n>'+esc(c.title)+'</h1><div class="course-hero-layout"><div class="course-hero-copy"><p data-no-i18n>'+esc(c.description||'')+'</p><p class="meta">'+lessons.length+' '+t('lessons','clases')+(duration===null?'':' · '+duration+' '+t('minutes','minutos'))+'</p><div class="course-hero-actions"><a class="btn btn-red" href="'+target+'">'+t('Choose your format','Elige tu formato')+'</a>'+(free?'<div class="free-entry-action"><a aria-describedby="freeEntryContext" class="btn btn-outline" href="'+(state.user?.role==='student'?'#/study/':'#/lesson/')+Number(free.id)+'">'+t('Try a free lesson','Prueba una clase gratis')+'</a>'+freeEntryContext(free)+'</div>':'')+'</div></div>'+(cover?'<figure class="course-photo"><img data-lesson-artwork class="media-photo" src="'+esc(cover)+'" alt="" decoding="async"></figure>':'<div class="course-photo course-dynamic-placeholder" aria-hidden="true"><span>'+esc(c.title)+'</span></div>')+'</div></div></section>'+
 section(t('Inside the course','Dentro del curso'),'<div class="course-preview-head"><p>'+lessons.length+' '+t('classes in sequence','clases en secuencia')+'</p></div><div class="course-lesson-grid" id="courseProgramGrid">'+(tiles||'<p>'+t('No classes available yet.','Todavía no hay clases disponibles.')+'</p>')+'</div>',t('THE PROGRAM','EL PROGRAMA'),'muted-section')+
 '<section class="section course-pricing-section" id="prices"><div class="section-inner"><p class="eyebrow">'+t('YOUR TRAINING, YOUR WAY','TU ENTRENAMIENTO, A TU MANERA')+'</p><h2>'+t('Choose your format','Elige tu formato')+'</h2>'+'<label class="promo-entry">'+t('Promo code (optional)','Código promocional (opcional)')+'<input class="field" id="coursePromoCode" maxlength="40" autocomplete="off"></label>'+'<div class="ref-prices">'+pricing+'</div><p class="course-pricing-note">'+t('Access is granted after payment confirmation.','El acceso se concede tras confirmar el pago.')+'</p></div></section>'+
 section(t('Frequently asked questions','Preguntas frecuentes'),faq([[t('How do I access the lessons?','¿Cómo accedo a las clases?'),t('Your purchased lessons appear in your account after payment is confirmed.','Tus clases aparecen en tu cuenta tras confirmar el pago.')],[t('Where do I see the equipment and level?','¿Dónde veo el equipo y el nivel?'),t('Open each class for its training details.','Abre cada clase para consultar sus detalles.')]]),'','course-faq'));
}
function course(){
 const c=state.courses.find(course=>course.slug==='legwork-lab');
 if(!c){layout('<section class="section"><div class="section-inner"><h1>'+t('Legwork Lab is not currently on sale','Legwork Lab no está a la venta')+'</h1><p>'+t('Already enrolled? Your lessons are available in your account.','¿Ya tienes acceso? Tus clases están disponibles en tu cuenta.')+'</p>'+btn(t('MY ACCOUNT','MI CUENTA'),'account')+'</div></section>');return;}
 const validPrice=value=>Number.isSafeInteger(value)&&value>=0&&value<=100000000;
 const planPrices=[c.price,c.guru_price].filter(validPrice),minPrice=planPrices.length?Math.min(...planPrices):null;
 const price=validPrice(c.price)?money(c.price):'—',guruPrice=validPrice(c.guru_price)?money(c.guru_price):'—';
 const loc=publicLoc;
 const outcomes=[
  [loc('Cleaner leg waves','Ondas de piernas más limpias','Чистіші хвилі ногами'),loc('Refine the coordination of knees, ankles and feet.','Perfecciona la coordinación de rodillas, tobillos y pies.','Вдосконалюй координацію колін, гомілковостопних суглобів і стоп.')],
  [loc('Splits in choreography','Aperturas en coreografía','Шпагати в хореографії'),loc('Explore split shapes without needing a full split.','Explora figuras de apertura sin necesitar un split completo.','Досліджуй форми шпагатів без необхідності сідати на повний шпагат.')],
  [loc('Knee circles in different positions','Círculos de rodilla en distintas posiciones','Кола колінами в різних позиціях'),loc('Practise control and stable support in each variation.','Practica el control y el apoyo estable en cada variación.','Практикуй контроль і стабільну опору в кожній варіації.')],
  [loc('Handstand and shoulder mount technique','Técnica de vertical y shouldermount','Техніка стійки на руках і shoulder mount'),loc('Build precision and strength progressively.','Desarrolla precisión y fuerza de manera progresiva.','Поступово розвивай точність і силу.')],
  [loc('Core control and your own flow','Control del core y tu propio flow','Контроль кора та власний flow'),loc('Develop strength and turn elements into fluid combinations.','Desarrolla fuerza y conecta los elementos en combinaciones fluidas.','Розвивай силу та поєднуй елементи у плавні комбінації.')]
 ];
 const courseLessons=orderedCourseLessons(state.lessons,c.id);
 const groupOf=l=>l.curriculum_group==='prestart'||(l.curriculum_group==='unassigned'&&/^prestart\b/i.test(l.title||''))?'prestart':'tutorial';
 const groups=[['prestart',state.lang==='uk'?'Підготовка':t('Prestart','Preparación')],['tutorial',state.lang==='uk'?'Основна програма':t('Main program','Programa principal')]];
 const lessonCount=n=>state.lang==='uk'?n+' '+({one:'урок',few:'уроки',many:'уроків',other:'уроку'}[new Intl.PluralRules('uk').select(n)]):n+' '+(n===1?t('lesson','clase'):t('lessons','clases'));
 const freeLesson=featuredFreeLesson(courseLessons.filter(l=>l.playback_ready===true));
 const titleOf=l=>esc(stripFreeDemoSuffix(String(l.title||'')));
 const publishedDuration=courseLessons.every(l=>Number(l.duration)>0)?totalListedMinutes(courseLessons):0;
 const countInfo=[courseLessons.length?lessonCount(courseLessons.length):'',publishedDuration?durationLabel(publishedDuration):'',loc('Self-paced','A tu ritmo','У власному темпі')].filter(Boolean).join(' · ');
 const heroMedia=publicPromo('course_hero_video','course_hero','course-photo','');
 const outcomeMedia=publicPromo('course_result_video','course_preview','course-result-promo','');
 const teacherPhoto=mediaPicture('mentorship_portrait','course-author-portrait','');
 // Retain non-default owner editorial settings. Shorten only the legacy
 // stock headline and intro to the explicitly requested copy.
 const editorialCopy=(key,fallback)=>{
  const lang=state.lang==='es'?'es':'en',value=state.content?.course?.[lang]?.[key],old=EDITORIAL_DEFAULTS.course[lang][key];
  return state.lang!=='uk'&&typeof value==='string'&&value.trim()&&value!==old?esc(value):fallback;
 };
 const outcomeHeadline=editorialCopy('headline',loc('Improve your legwork without exhausting stretching.','Mejora tu legwork sin estiramientos agotadores.','Покращуй legwork без виснажливих розтягувань.'));
 const customKicker=editorialCopy('eyebrow','');
 const creatorLine=editorialCopy('intro',loc('Learn from the creator of the Flexi Legs technique.','Aprende con la creadora de la técnica Flexi Legs.','Навчайся в авторки техніки Flexi Legs.'));
 const desc=String(c.description||'').trim(),courseDescription=desc==='Improve your legwork without exhausting stretching.'||esc(desc)===outcomeHeadline?'':esc(desc);
 const chooseLabel=minPrice===null?loc('View plan availability','Ver disponibilidad','Переглянути доступність'):loc('Choose your plan','Elige tu plan','Обрати тариф');
 const primaryLabel=minPrice===null?chooseLabel:editorialCopy('cta',chooseLabel);
 const planJump='#/course#prices';
 const planButton=(plan,label,amount,days=0)=>coursePlanAction(c,plan,validPrice(amount)?'<button class="btn '+(plan==='guru'?'btn-red':'btn-outline')+'" data-order="course" data-plan="'+plan+'" data-id="'+Number(c.id)+'" data-display-price="'+amount+'" data-display-guru-days="'+days+'">'+label+'</button>':'<p class="lab-price-unavailable" role="status">'+loc('Price unavailable. Please check again before choosing.','Precio no disponible. Comprueba de nuevo antes de elegir.','Ціна недоступна. Перевірте її перед вибором.')+'</p>',plan==='guru'?'btn-red':'btn-outline');
 const primaryLink=label=>'<a class="btn btn-red lab-plan-jump" href="'+planJump+'">'+label+'</a>';
 const sticky=minPrice===null?'':'<div class="course-sticky" hidden><div class="lab-sticky-price"><small>'+loc('From','Desde','Від')+'</small><strong>'+money(minPrice)+' <span>USD</span></strong></div>'+primaryLink(chooseLabel)+'</div>';

 const freeHref=freeLesson?(state.user?.role==='student'?'#/study/':'#/lesson/')+Number(freeLesson.id):'';
 const freeLabel=loc('Free preview lesson','Clase gratuita de muestra','Безкоштовний ознайомчий урок');
 const freeEntry=loc('Try the free lesson','Prueba la clase gratis','Спробувати урок');
 const demoCard=()=>{
  if(!freeLesson)return '';
  const art=lessonArtwork(freeLesson),duration=Number(freeLesson.duration);
  return '<a class="lab-demo-link" href="'+freeHref+'">'+(art?'<span class="lab-demo-art">'+lazyPublicLessonArtwork(art)+'</span>':'')+'<span class="lab-demo-copy free-entry-context"><span class="lab-demo-kicker">'+loc('Free lesson','Clase gratis','Безкоштовний урок')+(Number.isFinite(duration)&&duration>0?' · '+esc(durationLabel(duration)):'')+'</span><strong class="lab-demo-title" data-no-i18n>'+titleOf(freeLesson)+'</strong><span class="lab-demo-action">'+freeEntry+' '+icon('arrow-up-right',18)+'</span><small>'+(!state.user?loc('Free account required. No payment required.','Necesitas una cuenta gratis. No se requiere pago.','Потрібен безкоштовний акаунт. Без оплати.'):loc('No payment required.','No se requiere pago.','Без оплати.'))+'</small></span></a>';
 };
 const demoClip=freeLesson?publicClip(freeLesson):'';
 const freeSection=freeLesson?section(loc('Try a free class','Prueba una clase gratis','Спробуй безкоштовний урок'),'<div class="lab-free-lower"><p>'+loc('Experience the teaching method before choosing a plan.','Conoce el método de enseñanza antes de elegir un plan.','Познайомся з методикою викладання перед вибором тарифу.')+'</p>'+demoCard()+'</div>'+(demoClip?'<details class="lab-outcome-details lab-demo-preview"><summary>'+loc('Watch the lesson preview','Ver adelanto de la clase','Дивитися прев’ю уроку')+'<span class="lab-disclosure" aria-hidden="true"></span></summary><div class="course-result-promo public-promo"><video controls playsinline preload="none" data-outcome-preview-src="'+esc(demoClip)+'"'+(lessonArtwork(freeLesson)?' data-outcome-preview-poster="'+esc(lessonArtwork(freeLesson))+'"':'')+' aria-label="'+titleOf(freeLesson)+'"></video></div></details>':''),'','lab-section lab-free-section'):'';
 const audience=[
  [loc('Starting from the basics','Empiezas desde lo básico','Починаєш з основ'),loc('Explore the foundations before more advanced elements.','Explora las bases antes de los elementos más avanzados.','Опануй основи перед складнішими елементами.')],
  [loc('Feeling stuck at a level','Sientes que no avanzas','Застрягла на одному рівні'),loc('Revisit technique, coordination and control.','Repasa la técnica, la coordinación y el control.','Вдосконалюй техніку, координацію та контроль.')],
  [loc('Already dancing','Ya bailas','Вже танцюєш'),loc('Work on transitions and combine movement with your own flow.','Trabaja las transiciones y combina el movimiento con tu propio estilo.','Працюй над переходами та поєднуй рухи у власний flow.')],
  [loc('Practising professionally','Practicas profesionalmente','Танцюєш професійно'),loc('Refine legwork details and technique at your own pace.','Perfecciona los detalles del legwork y la técnica a tu ritmo.','Вдосконалюй деталі legwork і техніку у власному темпі.')]
 ];
 const format=[
  ...(courseLessons.some(l=>groupOf(l)==='prestart')?[[loc('Prestart','Preparación','Підготовка'),loc('Start with the preparation lessons.','Comienza con las clases de preparación.','Почни з підготовчих уроків.')]]:[]),
  [loc('Learn the elements','Aprende los elementos','Вивчай елементи'),loc('Follow the published lesson sequence at your own pace.','Sigue la secuencia de clases publicadas a tu ritmo.','Проходь опубліковані уроки у власному темпі.')],
  [loc('Practise and get feedback','Practica y recibe comentarios','Практикуйся та отримуй відгуки'),loc('Guru includes homework submission and teacher feedback.','Guru incluye entrega de tareas y comentarios de la profesora.','Guru включає домашні завдання та відгуки викладачки.')],
  [loc('Certificate','Certificado','Сертифікат'),loc('Completion and school approval are required; Guru also requires approved assignments.','Se requiere completar el curso y la aprobación de la escuela; Guru también requiere tareas aprobadas.','Потрібне завершення курсу та схвалення школи; для Guru також схвалені завдання.')]
 ];
 const rows=list=>list.map(([title,description])=>'<li><h3>'+title+'</h3><p>'+description+'</p></li>').join('');
 const keyOutcomes='<div class="lab-skill-list">'+outcomes.map(([title,description])=>'<div class="lab-skill"><div><h3>'+title+'</h3><p>'+description+'</p></div></div>').join('')+'</div>';
 const outcomeVideo=state.media?.course_result_video?.type==='video'&&state.media.course_result_video.url;
 const outcomeSection=section(loc('What you will learn','Qué aprenderás','Чого ти навчишся'),'<div class="lab-outcomes'+(outcomeMedia&&!outcomeVideo?' has-media':'')+'">'+keyOutcomes+(outcomeMedia&&!outcomeVideo?outcomeMedia:'')+'</div>'+(outcomeVideo&&outcomeMedia?'<details class="lab-outcome-details"><summary>'+loc('Watch a technique preview','Ver un ejemplo de técnica','Дивитися приклад техніки')+'<span class="lab-disclosure" aria-hidden="true"></span></summary>'+outcomeMedia+'</details>':''),'','lab-section lab-about')+section(loc('Who this program is for','Para quién es este programa','Для кого ця програма'),'<ul class="lab-audience-list">'+rows(audience)+'</ul>','','lab-section lab-audience')+section(loc('How learning works','Cómo funciona el aprendizaje','Як проходить навчання'),'<ol class="lab-format-list">'+rows(format)+'</ol><a class="lab-section-plan-link" href="'+planJump+'">'+chooseLabel+' '+icon('arrow-up-right',16)+'</a>','','lab-section lab-format');
 const teacherSection=section(loc('Meet your teacher','Conoce a tu profesora','Твоя викладачка'),'<div class="lab-teacher-row">'+teacherPhoto+'<div><h3 class="lab-teacher-name">Svitlana Yurchak</h3><p>'+loc('Exotic pole artist, coach and creator of the Flexi Legs technique.','Artista y profesora de exotic pole, creadora de la técnica Flexi Legs.','Артистка exotic pole, тренерка та авторка техніки Flexi Legs.')+'</p><a class="lab-teacher-link" href="#/about">'+loc('More about Svitlana','Más sobre Svitlana','Більше про Світлану')+' '+icon('arrow-up-right',16)+'</a></div></div>','','lab-section lab-teacher');

 const compareRows=[
 [t('Full course library','Biblioteca completa del curso'),true,true],
 [t('Self-paced practice','Práctica a tu ritmo'),true,true],
 [t('Progress tracking','Seguimiento del progreso'),true,true],
 [t('Homework submission and teacher feedback','Entrega de tareas y comentarios de la profesora'),false,true],
 [t('Certificate after school approval','Certificado tras aprobación de la escuela'),true,true]
 ];
 const comparePlans='<details class="course-plan-comparison"><summary>'+t('Compare prices and features','Compara precios y prestaciones')+'</summary><table><thead><tr><th scope="col">'+t('Included','Incluido')+'</th><th scope="col">'+t('Independent','Independiente')+'<br><strong>'+price+'</strong></th><th scope="col">Guru<br><strong>'+guruPrice+'</strong></th></tr></thead><tbody>'+compareRows.map(([label,a,b])=>'<tr><th scope="row">'+label+'</th>'+[a,b].map(v=>'<td><span aria-hidden="true">'+(v?icon('check',18):'—')+'</span><span class="sr-only">'+(v?t('Included','Incluido'):t('Not included','No incluido'))+'</span></td>').join('')+'</tr>').join('')+'</tbody></table></details>';
 const courseReviewKeys=approvedMediaKeys('course_review',10);
 const courseReviews=courseReviewKeys.length?'<section class="section course-approved-reviews"><div class="section-inner"><h2>'+loc('Student reviews','Opiniones de alumnas','Відгуки учениць')+'</h2><div class="course-review-track">'+courseReviewKeys.map(key=>'<figure class="course-review-frame">'+approvedMedia('course_review',key,'course-review-image')+'</figure>').join('')+'</div></div></section>':'';

 const accordion=groups.map(([key,label])=>{
  const items=courseLessons.filter(l=>groupOf(l)===key);if(!items.length)return '';
  return '<details class="course-curriculum-group course-program-group" data-accordion-group="'+key+'" '+(key==='tutorial'?'open':'')+'><summary><strong>'+esc(label)+'</strong><small>'+lessonCount(items.length)+'</small><span class="lab-disclosure" aria-hidden="true"></span></summary><div class="course-program-items">'+items.map(l=>{
   const clip=publicClip(l),art=lessonArtwork(l);
   const visual=clip?'<video controls playsinline preload="none" data-curriculum-preview-src="'+esc(clip)+'" '+(art?'data-curriculum-preview-poster="'+esc(art)+'"':'')+' aria-label="'+titleOf(l)+'"></video>':art?'<img data-lesson-artwork src="'+esc(art)+'" loading="lazy" decoding="async" alt="">':'';
   const thumb='<span class="lab-lesson-thumb">'+icon('play',18)+(art?lazyPublicLessonArtwork(art):'')+'</span>';
   return '<details class="course-curriculum-lesson"><summary>'+thumb+'<span class="lab-lesson-copy"><small>'+(l.free?(l.playback_ready===false?loc('Not available yet','Aún no disponible','Поки недоступно'):freeLabel):loc('Lesson','Clase','Урок')+' '+String(courseLessons.indexOf(l)+1).padStart(2,'0'))+'</small><strong>'+titleOf(l)+'</strong></span><small class="lab-lesson-duration">'+durationLabel(l.duration)+'</small><span class="course-curriculum-expand" aria-hidden="true"></span></summary><div class="course-curriculum-body'+(visual?'':' no-preview')+'">'+(visual?'<div class="course-curriculum-preview">'+visual+'</div>':'')+'<div>'+(l.description?'<p>'+esc(l.description)+'</p>':'')+(l.equipment?'<p class="meta">'+esc(l.equipment)+'</p>':'')+(l.free&&l.playback_ready!==false?'<a class="btn btn-outline btn-small" href="'+(state.user?.role==='student'?'#/study/':'#/lesson/')+Number(l.id)+'">'+loc('Open lesson','Abrir clase','Відкрити урок')+'</a>':'')+'</div></div></details>'
  }).join('')+'</div></details>';
 }).join('');
 const faqItems=[
  ['Do I need to be flexible?','No. Start at a comfortable range of motion. The course focuses on technique and control.'],
  ['Do I need a pole?','Some lessons use a pole or stable support. Equipment is listed with each class.'],
  ['How do I access the lessons?','After purchase confirmation, the lessons appear in My Library in your account.'],
  ['Can I send homework?','The Guru format includes homework submission and teacher feedback.'],
  ['What is the refund policy?','Review the refund terms before payment or contact the school about your order.']
 ];
 const heroAside=heroMedia||freeLesson?'<div class="lab-hero-aside">'+heroMedia+demoCard()+'</div>':'';
 layout('<div class="lab-landing"><section class="ref-course-hero legwork-signature-hero lab-hero"><div class="ref-wrap"><div class="course-hero-layout'+(heroAside?'':' no-course-media')+'"><div class="course-hero-copy"><p class="lab-course-identity" data-no-i18n>'+esc(c.title)+'</p>'+(customKicker&&customKicker.toLowerCase()!==esc(c.title).toLowerCase()?'<p class="lab-editorial-kicker" data-no-i18n>'+customKicker+'</p>':'')+'<h1 data-no-i18n>'+outcomeHeadline+'</h1><p class="lab-description" data-no-i18n>'+creatorLine+'</p>'+(courseDescription?'<p class="lab-owner-description" data-no-i18n>'+courseDescription+'</p>':'')+'<p class="lab-course-meta">'+countInfo+'</p><div class="course-hero-actions">'+primaryLink(primaryLabel)+'</div></div>'+heroAside+'</div></div></section>'+
 outcomeSection+teacherSection+
 (accordion?section(loc('Program','Programa','Програма'),'<div id="courseProgramAccordion" class="course-curriculum">'+accordion+'</div>','','lab-section lab-program'):'')+freeSection+courseReviews+
  '<section class="section course-pricing-section" id="prices"><div class="section-inner"><h2>'+chooseLabel+'</h2><p class="course-pricing-intro">'+loc('Both plans include the full course. Independent certificates require completion and school approval; Guru additionally includes homework review and requires approved assignments.','Ambos planes incluyen el curso completo. El certificado Independent requiere completar el curso y aprobación de la escuela; Guru incluye revisión y requiere tareas aprobadas.','Обидва тарифи включають повний курс. Для сертифіката Independent потрібне завершення курсу та підтвердження школи; Guru включає перевірку завдань і вимагає їх схвалення.')+' '+loc('In your lesson space, use a practice timer, count repetitions and keep personal notes.','En tu espacio de clase, usa un temporizador, cuenta repeticiones y guarda notas personales.','У просторі уроку користуйся таймером, рахуй повторення та веди особисті нотатки.')+'</p><div class="ref-prices"><div class="price-card"><h3>Independent</h3><p class="course-package-subtitle">'+t('Independent study','Estudio independiente')+'</p><p class="price">'+price+' <small>USD</small></p><ul class="course-includes"><li>'+loc('Full course library','Biblioteca completa','Повна бібліотека курсу')+'</li><li>'+loc('Learn at your own pace','Aprende a tu ritmo','Навчання у власному темпі')+'</li><li>'+loc('Track your progress','Sigue tu progreso','Відстеження прогресу')+'</li><li>'+loc('Certificate after school approval','Certificado tras aprobación de la escuela','Сертифікат після підтвердження школою')+'</li></ul>'+planButton('self',loc('Choose Independent','Elegir Independent','Обрати Independent'),c.price)+'</div><div class="price-card featured"><h3>Guru</h3><p class="course-package-subtitle">'+t('Personal guidance','Orientación personal')+'</p><p class="price">'+guruPrice+' <small>USD</small></p><ul class="course-includes"><li>'+loc('Everything in Independent','Todo lo de Independent','Усе з Independent')+'</li><li>'+loc('Submit homework','Entrega de tareas','Надсилання домашніх завдань')+'</li><li>'+loc('Get teacher feedback','Comentarios de la profesora','Відгуки викладачки')+'</li><li>'+loc('Certificate after approved assignments','Certificado tras aprobar las tareas','Сертифікат після схвалення завдань')+'</li></ul>'+(guruPeriodText(c)?'<p class="meta guru-period-context">'+guruPeriodText(c)+'</p>':'')+planButton('guru',loc('Choose Guru','Elegir Guru','Обрати Guru'),c.guru_price,Number(c.guru_feedback_days)||0)+'</div></div><details class="course-promo-disclosure"><summary>'+t('Promo code','Código promocional')+'</summary><label class="promo-entry">'+t('Promo code','Código promocional')+'<input class="field" id="coursePromoCode" maxlength="40" autocomplete="off"></label></details><p class="course-pricing-note">'+t('Access is granted after payment confirmation.','El acceso se concede tras confirmar el pago.')+'</p>'+comparePlans+'</div></section>'+

 section(loc('Frequently asked questions','Preguntas frecuentes','Поширені запитання'),editableFaq('course',faqItems),'','course-faq lab-section')+
 (state.courses.some(other=>other.id!==c.id)?section(t('Explore more courses','Explora más cursos'),btn(t('All courses','Todos los cursos'),'courses','btn-outline'),'','lab-section'):'')+
 sticky+'</div>');
}
// Enrollment tiers are presentation checks only. The existing order and study
// endpoints still authorize every purchase, upgrade and protected lesson.
function coursePlanAccess(id,plan){
 const user=state.user;
 if(!user||user.role!=='student')return 'available';
 const access=state.catalogAccess;
 if(access?.user!==user||!(access.courses instanceof Set)||!(access.courseTiers instanceof Map)||!Number.isSafeInteger(id)||!['self','guru'].includes(plan))return 'unknown';
 if(!access.courses.has(id))return 'available';
 const tier=access.courseTiers.get(id);
 if(tier==='guru'||(tier==='self'&&plan==='self'))return 'owned';
 if(tier==='self'&&plan==='guru')return 'available';
 return 'unknown';
}
function coursePlanAction(course,plan,purchaseMarkup,buttonClass){
 const status=coursePlanAccess(Number(course.id),plan);
 if(status==='owned')return '<p class="meta">'+publicLoc('Included in your current access','Incluido en tu acceso actual','Входить у ваш поточний доступ')+'</p><a class="btn '+buttonClass+'" data-course-owned-plan="'+plan+'" href="#/account?tab=lessons">'+publicLoc('Open library','Abrir biblioteca','Відкрити бібліотеку')+'</a>';
 if(status==='unknown')return '<p class="meta" role="status">'+publicLoc('Course access could not be verified','No se pudo verificar el acceso al curso','Не вдалося перевірити доступ до курсу')+'</p><button type="button" class="btn btn-outline" data-course-tier-retry="'+plan+'">'+publicLoc('Retry access check','Volver a comprobar el acceso','Перевірити доступ ще раз')+'</button>';
 return purchaseMarkup;
}
// The dashboard confirms presentation only. The learning endpoint still authorizes every lesson.
function catalogOwned(l){
 const access=state.catalogAccess;
 return !!(state.user&&access?.user===state.user&&l&&!l.free&&(access.courses?.has(Number(l.course_id))||access.lessons?.has(Number(l.id))));
}
const catalogAccessUnknown=()=>state.user?.role==='student'&&state.catalogAccess?.user===state.user&&state.catalogAccess.status==='unknown';
// Presentation only: a configured public teaser is not full lesson access.
// Never infer nonownership from missing/stale access data.
function knownPaidPreview(item,clip=publicClip(item)){
 if(!clip||item.free||item.sale_paused===1||item.playback_ready!==true||!Number.isSafeInteger(item.price)||item.price<=0)return false;
 if(!state.user)return true;
 const access=state.catalogAccess;
 return state.user.role==='student'&&access?.user===state.user&&access.status!=='unknown'&&access.courses instanceof Set&&access.lessons instanceof Set&&!catalogOwned(item);
}

const catalogAccessLabel=()=>state.lang==='uk'?'Доступ не підтверджено':t('Access not verified','Acceso sin verificar');
const catalogAccessMessage=()=>state.lang==='uk'?'Не вдалося перевірити доступ до покупок. Спробуйте ще раз або відкрийте свою бібліотеку.':t('We could not verify your class access. Retry before purchasing or open your library.','No pudimos comprobar tu acceso a las clases. Reintenta antes de comprar o abre tu biblioteca.');
const catalogAccessNotice=()=>catalogAccessUnknown()?'<div class="notice catalog-access-warning" role="status"><p>'+esc(catalogAccessMessage())+'</p><button type="button" class="btn btn-outline btn-small" data-route-retry>'+esc(state.lang==='uk'?'Перевірити доступ':t('Retry access check','Volver a comprobar el acceso'))+'</button> <a class="btn btn-outline btn-small" href="#/account?tab=lessons">'+esc(state.lang==='uk'?'Моя бібліотека':t('My library','Mi biblioteca'))+'</a></div>':'';
async function loadCatalogAccess(user,isCurrent){
 if(!isCurrent())return;
 state.catalogAccess=user?.role==='student'?{user,status:'unknown'}:null;
 if(user?.role!=='student')return;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2500);
 try{
  const response=await fetch('/api/dashboard',{credentials:'same-origin',cache:'no-store',signal:controller.signal});
  if(!response.ok)return;
  const data=await response.json();
  if(!isCurrent()||state.user!==user||!Array.isArray(data?.enrollments)||!data.enrollments.every(c=>Number.isSafeInteger(c?.id)&&c.id>0)||!Array.isArray(data?.lessonAccess)||!data.lessonAccess.every(id=>Number.isSafeInteger(id)&&id>0))return;
  const courseTiers=new Map();
  for(const row of data.enrollments){
   const tier=['self','guru'].includes(row.tier)?row.tier:null;
   courseTiers.set(row.id,courseTiers.has(row.id)&&courseTiers.get(row.id)!==tier?null:tier);
  }
  state.catalogAccess={user,courses:new Set(data.enrollments.map(c=>c.id)),lessons:new Set(data.lessonAccess),courseTiers};
 }catch{}finally{clearTimeout(timer)}
}
// Explicit covers win; public video artwork is served using the lesson record ID only.
const adminLessonArtwork=l=>l?.cover_url||(l?.video_url&&Number.isSafeInteger(Number(l.id))&&Number(l.id)>0?'/api/admin/lessons/'+Number(l.id)+'/thumbnail':lessonArtwork(l));
const lessonArtwork=l=>l?.cover_url||(l?.thumbnail_available&&Number.isSafeInteger(Number(l.id))&&Number(l.id)>0?'/api/lessons/'+Number(l.id)+'/thumbnail':'');
document.addEventListener('error',ev=>{
 const img=ev.target;if(!(img instanceof HTMLImageElement)||!img.matches('[data-lesson-artwork]'))return;
 const host=img.closest('.lesson-cover,.course-program-visual,.lesson-detail-media,.bundle-cover,.bundle-detail-cover,.cart-item-cover,.bundle-detail-lesson,.student-library-cover,.student-explore-cover');
 img.hidden=true;host?.classList.add('artwork-unavailable');if(host?.classList.contains('lesson-cover'))host.classList.remove('has-image');
 // The approved image occupies a stable 16:9 frame. A missing/broken
 // image is decorative, never a fake video player or fake access claim.
 const overview=img.closest('.student-overview .overview-hero-media');if(overview){overview.querySelector('.overview-hero-placeholder').hidden=false;}
 if(host?.matches('.lesson-landing .lesson-detail-media:not(.lesson-teaser-player)')){
  setLessonCoverArtwork(host,false);
 }

},true);
function setLessonCoverArtwork(host,ready){
 const cover=host.querySelector('.lesson-landing-cover'),image=cover?.querySelector('img[data-lesson-artwork]'),placeholder=cover?.querySelector('.lesson-landing-placeholder');
 if(!cover||!image||!placeholder)return;
 const mediaAction=cover.querySelector('.lesson-landing-play'),wasFocused=mediaAction?.contains(document.activeElement);
 image.hidden=!ready;placeholder.hidden=ready;if(mediaAction)mediaAction.hidden=!ready;
 cover.classList.toggle('is-placeholder',!ready);host.classList.toggle('has-placeholder',!ready);if(ready)host.classList.remove('artwork-unavailable');
 if(!ready&&wasFocused)host.closest('.lesson-detail-layout')?.querySelector('.lesson-detail-purchase .btn')?.focus({preventScroll:true});
}
document.addEventListener('load',ev=>{
 const img=ev.target;if(!(img instanceof HTMLImageElement)||!img.matches('[data-lesson-artwork]'))return;
 const host=img.closest('.lesson-landing .lesson-detail-media:not(.lesson-teaser-player)');
 if(host&&img.naturalWidth>0)setLessonCoverArtwork(host,true);
 const overview=img.closest('.student-overview .overview-hero-media');if(overview&&img.naturalWidth>0){img.hidden=false;overview.querySelector('.overview-hero-placeholder').hidden=true;}
},true);
// Show only supplied catalog metadata, keeping labels independently translatable.
function publicLessonMetadata(l,preview=false,leading=''){
 const parts=[l.level,durationLabel(l.duration),l.equipment].map(value=>String(value??'').trim()).filter(Boolean);
 if(leading)parts.unshift(leading);
 if(preview)parts.push(explicitCopy(state.lang,'Preview available','Vista previa disponible','Доступне прев’ю'));
 return '<p class="meta lesson-catalog-meta">'+parts.map(value=>'<span>'+esc(translateText(value,state.lang))+'</span>').join('<span aria-hidden="true"> · </span>')+'</p>';
}
function lessonCard(l,studyMode=false){
 studyMode=studyMode===true;
 const destination=studyMode===true?'study':'lesson';
 const artwork=lessonArtwork(l),cover=artwork?'<img data-lesson-artwork class="lesson-cover-image" loading="lazy" decoding="async" src="'+esc(artwork)+'" alt="">':'';
 const done=studyMode&&!!state.dashboard?.progress?.some(row=>Number(row.lesson_id)===Number(l.id)&&(row.completed===1||row.completed===true));
 const owned=!studyMode&&catalogOwned(l),accessUnknown=!studyMode&&!l.free&&catalogAccessUnknown();
 const accessLabel=studyMode?'<span class="lesson-library-status">'+(done?t('COMPLETED','COMPLETADA'):t('IN YOUR LIBRARY','EN TU BIBLIOTECA'))+'</span>':(l.free?t('FREE','GRATIS'):owned?'<span class="lesson-library-status" data-catalog-owned="1">'+t('IN YOUR LIBRARY','EN TU BIBLIOTECA')+'</span>':money(l.price));
 if(!studyMode&&l.sale_paused===1&&!owned)return '';
 if(!studyMode&&l.playback_ready===false){
  const unavailable=state.lang==='uk'?'Відео поки недоступне':t('Video not available yet','Vídeo aún no disponible');
  return '<article class="card lesson-card is-public-product" data-catalog-unavailable><div class="lesson-cover '+(cover?'has-image':'')+'">'+(cover||'<span class="lesson-cover-top">'+esc(l.category||'LEGWORK')+'</span>')+'</div><div class="card-body"><h3>'+esc(l.title)+'</h3>'+publicLessonMetadata(l)+'<div class="row"><span class="meta">'+esc(unavailable)+'</span></div></div></article>';
 }
 if(!studyMode){
  const direct=false;
  const href='#/lesson/'+Number(l.id),label=t('View lesson','Ver clase');
  const popup='';
  
  return '<article class="card lesson-card is-public-product"><a class="lesson-cover '+(cover?'has-image':'')+'" href="'+href+'"'+popup+' aria-label="'+esc(l.title)+'">'+(cover||'<span class="lesson-cover-top">'+esc(l.category||'LEGWORK')+'</span>')+'</a><div class="card-body"><h3><a href="'+href+'"'+popup+'>'+esc(l.title)+'</a></h3>'+publicLessonMetadata(l)+'<div class="row"><b class="lesson-catalog-price">'+(l.free?t('FREE','GRATIS'):owned?'<span class="lesson-library-status" data-catalog-owned="1">'+t('IN YOUR LIBRARY','EN TU BIBLIOTECA')+'</span>':accessUnknown?esc(catalogAccessLabel()):money(l.price))+'</b><a class="btn btn-small btn-outline" href="'+href+'"'+popup+' aria-label="'+esc(label)+'">'+icon(direct?'play':'arrow-right',17)+'</a></div></div></article>';
 }
 const action=studyMode
  ?'<a class="btn btn-small btn-outline" href="#/study/'+l.id+'">'+(done?'Revisit':'Study')+'</a>'
  :l.free
   ?'<a class="btn btn-small btn-outline" href="#/lesson/'+l.id+'">View lesson</a>'
   :owned?'<a class="btn btn-small btn-outline" href="#/study/'+l.id+'">'+t('Study','Estudiar')+'</a>'
   :'<button class="btn btn-small btn-dark" type="button" data-cart="'+l.id+'">Add to bag</button>';
 return '<article class="card lesson-card'+(!studyMode?' is-public-product':'')+(done?' is-complete':'')+'"><a class="lesson-cover '+(cover?'has-image':'')+'" href="#/'+destination+'/'+l.id+'" aria-label="'+esc(t('View ','Ver ')+l.title)+'">'+cover+(studyMode?'':previewBadge(l))+'<span class="lesson-cover-top">'+esc(l.category||'LEGWORK')+'</span><span class="lesson-cover-index">'+(l.free?t('FREE CLASS','CLASE GRATIS'):t('LESSON ','CLASE ')+String(l.sort_order||l.id).padStart(2,'0'))+'</span></a><div class="card-body"><h3><a href="#/'+destination+'/'+l.id+'">'+esc(l.title)+'</a></h3><p class="meta">'+[l.level?translateText(l.level,state.lang):'',durationLabel(l.duration)].filter(Boolean).map(esc).join(' · ')+'</p>'+(l.teacher&&!/^svitlana\s+yurchak$/i.test(l.teacher.trim())?'<p class="lesson-card-teacher">'+esc(l.teacher)+'</p>':'')+'<div class="row"><b>'+accessLabel+'</b>'+(studyMode?action:'<div class="catalog-card-actions">'+action+savedButton(l.id,true)+'</div>')+'</div>'+(studyMode?'<div class="practice-card-actions">'+savedButton(l.id,true):'<div class="practice-card-actions" hidden>')+(studyMode&&practice().has('review',Number(l.id))?'<span class="practice-repeat-label">'+t('Repeat','Repasar')+'</span>':'')+(studyMode&&ratingText(practice().rating(Number(l.id)))?'<span class="practice-rating-label">'+esc(ratingText(practice().rating(Number(l.id))))+'</span>':'')+'</div>'+(!studyMode?quickPreviewButton(l):'')+'</div></article>';
}
function bundleArtwork(bundle){
 const covers=bundle.lesson_ids.map(id=>state.lessons.find(l=>Number(l.id)===Number(id))).filter(l=>lessonArtwork(l)).slice(0,4);
 return covers.length?'<span class="bundle-collage count-'+covers.length+'">'+covers.map(l=>lazyPublicLessonArtwork(lessonArtwork(l))).join('')+'</span>':mediaInline('shop_bundle','bundle-cover-image','<span class="bundle-cover-stack" aria-hidden="true"><i></i><i></i><i></i></span>');
}
function bundleComparison(bundle){
 return bundlePriceComparison(bundle,state.lessons,{owns:catalogOwned});
}
function bundlePage(route){
 const id=Number(route.split('/')[1]),b=state.bundles.find(x=>x.id===id);
 if(!b)return layout(publicState(t('Bundle unavailable','Paquete no disponible'),t('This bundle is no longer available.','Este paquete ya no está disponible.'),btn(t('Back to classes','Volver a clases'),'shop','btn-dark')));
 const members=b.lesson_ids.map(id=>state.lessons.find(l=>Number(l.id)===Number(id)));
 const lessons=members.filter(Boolean),duration=totalListedMinutes(members);
 const comparison=bundleComparison(b),savings=comparison?.savings||0;
 const complete=bundlePlayable(b),accessUnknown=complete&&catalogAccessUnknown(),owned=state.user?.role==='student'&&!accessUnknown&&complete&&b.lesson_ids.every(id=>{const lesson=state.lessons.find(l=>Number(l.id)===Number(id));return lesson&&(lesson.free||catalogOwned(lesson))});
 const metadataText=value=>typeof value==='string'?value.trim():'';
 const kinds=[...new Set(lessons.map(l=>metadataText(l.kind)).filter(Boolean).map(kind=>translateText(kind,state.lang)))];
 const memberMetadata=l=>[l.kind,l.level].map(metadataText).filter(Boolean).map(value=>esc(translateText(value,state.lang))).concat(durationLabel(l.duration)).join(' · ');
 const cover=bundleArtwork(b);
 layout('<section class="section lesson-detail bundle-detail bundle-public-product"><div class="section-inner"><div class="lesson-detail-layout"><div class="bundle-detail-content"><div class="bundle-detail-cover">'+cover+'<span class="bundle-detail-count">'+b.lesson_ids.length+' '+t('classes','clases')+'</span></div><h2>'+t('Included classes','Clases incluidas')+'</h2><div class="bundle-detail-lessons">'+lessons.map((l,i)=>'<a class="bundle-detail-lesson" href="#/lesson/'+l.id+'"><span class="bundle-lesson-index">'+String(i+1).padStart(2,'0')+'</span>'+(lessonArtwork(l)?'<img data-lesson-artwork src="'+esc(lessonArtwork(l))+'" alt="" loading="lazy">':'<span class="bundle-lesson-placeholder" aria-hidden="true">'+icon('play',18)+'</span>')+'<span><strong>'+esc(l.title)+'</strong><small>'+memberMetadata(l)+'</small></span></a>').join('')+'</div></div><div class="lesson-detail-purchase"><h1>'+esc(b.title)+'</h1><p class="lesson-detail-meta">'+b.lesson_ids.length+' '+t('classes','clases')+' · '+durationLabel(duration)+(kinds.length?' · '+esc(kinds.join(' / ')):'')+'</p>'+(complete&&!accessUnknown&&!owned?'<div class="bundle-detail-price"><p class="price">'+money(b.price)+'</p>'+(savings?'<s>'+money(comparison.separate)+'</s><span class="bundle-saving">'+t('Save ','Ahorra ')+money(savings)+'</span>':'')+'</div>':'')+'<p>'+esc(b.description||'')+'</p>'+(accessUnknown?catalogAccessNotice():owned?'<p class="notice">'+t('In your library','En tu biblioteca')+'</p>'+btn(t('My library','Mi biblioteca'),'account?tab=lessons','btn-dark'):complete?'<button type="button" class="btn btn-red" data-catalog-purchase="bundle:'+b.id+'">'+t('Buy now','Comprar ahora')+'</button>':'<p class="notice">'+t('Some included classes are unavailable. Try again later.','Algunas clases no están disponibles. Inténtalo más tarde.')+'</p>')+(complete&&!accessUnknown&&!owned?'<p class="description">'+t('All included classes become available in your account after payment is confirmed.','Todas las clases incluidas estarán disponibles en tu cuenta tras confirmar el pago.')+'</p>':'')+catalogBackLink(t('Explore more classes','Explorar más clases'),true)+'</div></div></div></section>');
}
let shopSearchTimer=null,catalogScrollTimer=null,catalogOrigin=null,pendingCatalogOrigin=null,pendingCatalogReturn=null;
let pendingHomeProgramDestination=null;
const catalogKey=()=>currentRoute().split('?')[0]==='shop'?'#/'+currentRoute():null;
const validCatalogView=value=>value&&typeof value.hash==='string'&&/^#\/shop(?:\?|$)/.test(value.hash)&&Number.isFinite(value.y)&&value.y>=0&&value.y<=10000000?{hash:value.hash,y:value.y}:null;
const saveCatalogPosition=()=>{
 const hash=catalogKey();
 if(!hash||!$('#shopSearch')||document.body.classList.contains('cart-open')||document.body.classList.contains('shop-filters-open'))return null;
 const view={hash,y:Math.max(0,window.scrollY)};
 try{history.replaceState({...history.state,legworkCatalog:view},'')}catch{}
 return view;
};
const catalogBackLink=(label=t('Classes','Clases'),arrow=false,style='')=>'<a'+(style?' class="'+esc(style)+'"':'')+' href="'+esc(catalogOrigin?.hash||(state.user?.role==='student'&&new URLSearchParams(location.hash.split('?')[1]||'').get('from')==='explore'?'#/account?tab=explore':'#/shop'))+'"'+(catalogOrigin?' data-catalog-return="1"':'')+'>'+(arrow?icon('arrow-left',17):'')+esc(label)+'</a>';
// The hash owns filters; history owns scroll. Nothing is shared across tabs or sent to the server.
if('scrollRestoration' in history)history.scrollRestoration='manual';
window.addEventListener('scroll',()=>{
 if(!catalogKey()||!$('#shopSearch'))return;
 clearTimeout(catalogScrollTimer);catalogScrollTimer=setTimeout(saveCatalogPosition,180);
},{passive:true});
window.addEventListener('pagehide',saveCatalogPosition);
// Commit catalog context in the destination history entry, not after an async
// route render. Reload/back/forward may occur before the hash listener runs.
function pushCatalogNavigation(event,href,destinationState){
 if(href===location.hash)return false;
 const oldURL=location.href;
 try{history.pushState(destinationState,'',href)}catch{return false}
 pendingCatalogOrigin=null;pendingCatalogReturn=null;
 event.preventDefault();
 // pushState does not emit hashchange. Use the same route lifecycle as a native
 // hash navigation, including the shared header and cleanup listeners.
 window.dispatchEvent(new HashChangeEvent('hashchange',{oldURL,newURL:location.href}));
 return true;
}
app.addEventListener('click',event=>{
 const anchor=event.target.closest?.('a[href]');
 if(!anchor||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||(anchor.target&&anchor.target!=='_self')||anchor.hasAttribute('download'))return;
 const href=anchor.getAttribute('href');
 if(href===location.hash&&/^#\/(?:lesson|bundle)\/\d+$/.test(href))return;
 
 if(event.detail===0&&anchor.hasAttribute('data-home-program-entry'))pendingHomeProgramDestination=href;
 if(catalogKey()){
  if(anchor.hasAttribute('data-shop-category')){event.preventDefault();refreshShopFilter(new URLSearchParams(href.split('?')[1]||''),anchor);return}
  const input=$('#shopSearch'),params=new URLSearchParams(location.hash.split('?')[1]||'');
  if(input){const term=input.value.trim().slice(0,120);if(term!==(params.get('q')||'')){clearTimeout(shopSearchTimer);if(term)params.set('q',term);else params.delete('q');history.replaceState(null,'','#/shop'+(params.size?'?'+params.toString():''));}}
  const view=saveCatalogPosition();
  if(view&&/^#\/(?:lesson|bundle)\/\d+$/.test(href)){
   const origin={target:href,view};
   if(!pushCatalogNavigation(event,href,{legworkCatalogOrigin:origin}))pendingCatalogOrigin=origin;
  }
 }else if(anchor.hasAttribute('data-catalog-return')&&catalogOrigin?.hash===href){
  if(!pushCatalogNavigation(event,href,{legworkCatalog:catalogOrigin}))pendingCatalogReturn=catalogOrigin;
 }else if(catalogOrigin&&/^#\/(?:lesson|bundle)\/\d+$/.test(href)){
  const origin={target:href,view:catalogOrigin};
  if(!pushCatalogNavigation(event,href,{legworkCatalogOrigin:origin}))pendingCatalogOrigin=origin;
 }
},{capture:true});
function refreshShopFilter(params,control,{clearSearch=false,replace=false,focusSearch=false}={}){
 clearTimeout(shopSearchTimer);
 const input=$('#shopSearch');
 if(!input||!catalogKey())return;
 const term=clearSearch?'':input.value.trim().slice(0,120);
 if(term)params.set('q',term);else params.delete('q');
 if(clearSearch)input.value='';
 const next='#/shop'+(params.toString()?'?'+params.toString():'');
 if(next!==location.hash){
  saveCatalogPosition();
  history[replace?'replaceState':'pushState'](null,'',next);
  shop(true);
  saveCatalogPosition();
 }
 syncShopSearchClear();
 if(focusSearch)input.focus({preventScroll:true});
}
function syncShopSearchClear(){
 const input=$('#shopSearch'),clear=$('#shopSearchClear');
 if(input&&clear)clear.hidden=!input.value;
}
function applyShopSearch(value,restoreFocus=false){
 const input=$('#shopSearch');
 if(!input||!catalogKey())return;
 if(input.value!==value)input.value=value;
 refreshShopFilter(new URLSearchParams(location.hash.split('?')[1]||''),input,{replace:true,focusSearch:restoreFocus});
}
const shopFacetKeys=['category','kind','equipment','level','focus','teacher','duration','free','cost'];
// Single published program: purchase options live with the lessons, not on a separate landing page.
function publicCatalogCard(item,bundle=false){
 if(!bundle&&item.sale_paused===1)return '';
 const loc=publicLoc,id=Number(item.id),kind=bundle?'bundle':'lesson',free=!bundle&&!!item.free,unavailable=bundle?(!item.lesson_ids.length||item.lesson_ids.some(id=>!state.lessons.some(l=>Number(l.id)===Number(id)&&l.playback_ready!==false))):item.playback_ready===false;
 const owned=state.user?.role==='student'&&(bundle?item.lesson_ids.length>0&&item.lesson_ids.every(id=>{const l=state.lessons.find(l=>Number(l.id)===Number(id));return l&&(l.free||catalogOwned(l))}):catalogOwned(item));
 const accessUnknown=catalogAccessUnknown()&&!free&&!unavailable;
 const purchaseAttr=accessUnknown?'':' data-catalog-purchase="'+kind+':'+id+'"';
 const title=stripFreeDemoSuffix(String(item.title||'')),art=bundle?'':lessonArtwork(item),href='#/'+kind+'/'+id;
 const media=bundle?bundleArtwork(item):'<span class="public-catalog-fallback ux-class-placeholder"><small>LEGWORK</small><strong>'+esc(title)+'</strong></span>'+(art?lazyPublicLessonArtwork(art):'');
 const level=bundle?item.lesson_ids.length+' '+loc('classes','clases','уроків'):'';
 const action=unavailable||accessUnknown?'':owned||free?'<a class="public-catalog-action" href="'+href+'" data-catalog-purchase="'+kind+':'+id+'" aria-label="'+(bundle?loc('Open bundle','Abrir paquete','Відкрити комплект'):loc('Open class','Abrir clase','Відкрити урок'))+': '+esc(title)+'">'+icon('play',19)+'</a>':'<button type="button" class="public-catalog-action" '+(bundle?'data-cart-bundle':'data-cart')+'="'+id+'" data-catalog-title="'+esc(title)+'" aria-label="'+loc('Add to bag','Añadir a la cesta','Додати в кошик')+': '+esc(title)+'">'+icon('shopping-bag',19)+'</button>';
 const coverClass='public-catalog-cover lesson-cover'+(art||bundle?' has-image':'');
 const parent=!bundle&&state.courses.find(c=>Number(c.id)===Number(item.course_id));
 const meta=bundle?'':publicLessonMetadata(item,knownPaidPreview(item));
 const membership=parent?'<p class="ux-card-membership">'+loc('Part of','Parte de','Частина курсу')+' <a href="#/'+courseRoute(parent)+'">'+esc(parent.title)+'</a></p>':'';
 const link=unavailable?'<div class="'+coverClass+'">':'<a class="'+coverClass+'" href="'+href+'"'+purchaseAttr+' aria-label="'+esc(title)+'">';
 return '<article class="public-catalog-card'+(unavailable?' is-unavailable':'')+'"><div class="public-catalog-visual">'+link+media+(level?'<span class="public-catalog-level">'+level+'</span>':'')+(unavailable?'</div>':'</a>')+(!bundle&&!unavailable?savedButton(id,true,title):'')+'</div><div class="public-catalog-copy">'+(unavailable?'<h3>'+esc(title)+'</h3>':'<h3><a href="'+href+'"'+purchaseAttr+'>'+esc(title)+'</a></h3>')+meta+membership+'<div class="public-catalog-price-row"><span class="public-catalog-price'+(free?' is-free':'')+'">'+(unavailable?loc('Not available yet','Aún no disponible','Поки недоступно'):accessUnknown?esc(catalogAccessLabel()):owned?loc('In your library','En tu biblioteca','У бібліотеці'):free?loc('Free','Gratis','Безкоштовно'):money(item.price))+'</span>'+action+'</div></div></article>';
}

// Catalog cards use approved artwork only. Missing imagery leaves an honest
// neutral icon, without repeating the product title or inventing a thumbnail.
function shopCatalogCard(item,bundle=false){
 const loc=publicLoc,id=Number(item.id),kind=bundle?'bundle':'lesson',free=!bundle&&(item.free===1||item.free===true);
 const members=bundle?item.lesson_ids.map(id=>state.lessons.find(l=>Number(l.id)===Number(id))):[];
 const ready=bundle?members.length>0&&members.every(l=>l&&l.playback_ready===true):item.playback_ready===true;
 const owned=state.user?.role==='student'&&(bundle?ready&&members.every(l=>l.free||catalogOwned(l)):catalogOwned(item));
 const unknown=!free&&!owned&&catalogAccessUnknown(),validPrice=Number.isSafeInteger(item.price)&&item.price>=0;
 const unavailable=!ready||(!free&&!owned&&!validPrice);
 const title=stripFreeDemoSuffix(String(item.title||'')),href='#/'+kind+'/'+id;
 const images=bundle?members.filter(Boolean).map(lessonArtwork).filter(Boolean).slice(0,1):[lessonArtwork(item)].filter(Boolean);
 const cover='<span class="public-catalog-fallback ux-class-placeholder" aria-hidden="true">'+icon(bundle?'book-open':'image',26)+'</span>'+(images.length?'<img data-lesson-artwork class="lesson-cover-image" loading="lazy" decoding="async" src="'+esc(images[0])+'" alt="">':'');
 const duration=bundle?totalListedMinutes(members):Number(item.duration);
 const metadata=[bundle?members.length+' '+loc('classes','clases','уроків'):'',Number.isFinite(duration)&&duration>0?duration+' '+loc('min','min','хв'):'',!bundle?esc(translateText(String(item.equipment||'').trim(),state.lang)):''].filter(Boolean);
 const coverClass='public-catalog-cover lesson-cover'+(images.length?' has-image':'');
 const link=unavailable?'<div class="'+coverClass+'">':'<a class="'+coverClass+'" href="'+href+'" data-no-i18n aria-label="'+esc(title)+'">';
 const short=(glyph,label)=>icon(glyph,18)+'<span class="public-catalog-action-label">'+label+'</span>';
 const actionLink=(target,glyph,full,label)=>'<a class="public-catalog-action" data-no-i18n href="'+target+'" aria-label="'+full+': '+esc(title)+'" title="'+full+': '+esc(title)+'">'+short(glyph,label)+'</a>';
 let action='';
 if(unavailable)action='<span class="public-catalog-action is-disabled" aria-hidden="true">'+icon('lock',18)+'</span>';
 else if(unknown)action=actionLink(href,'arrow-right',loc('View details','Ver detalles','Детальніше'),loc('Details','Detalles','Деталі'));
 else if(owned||free)action=actionLink(bundle?href:state.user?.role==='student'?'#/study/'+id:href,'play',bundle?loc('Open bundle','Abrir paquete','Відкрити комплект'):loc('Open class','Abrir clase','Відкрити урок'),owned?loc('Study','Estudiar','Вчитися'):loc('Watch','Ver','Дивитись'));
 else action='<button class="public-catalog-action" type="button" '+(bundle?'data-cart-bundle':'data-cart')+'="'+id+'" data-catalog-title="'+esc(title)+'" data-no-i18n aria-label="'+loc('Add to bag','Añadir a la cesta','Додати в кошик')+': '+esc(title)+'">'+short('shopping-bag',loc('Add','Añadir','Додати'))+'</button>';
 const price=unavailable?loc('Not available yet','Aún no disponible','Поки недоступно'):unknown?esc(catalogAccessLabel()):owned?loc('In your library','En tu biblioteca','У бібліотеці'):free?loc('Free','Gratis','Безкоштовно'):money(item.price);
 return '<article class="public-catalog-card'+(unavailable?' is-unavailable':'')+'" data-shop-card="'+kind+':'+id+'"><div class="public-catalog-visual">'+link+cover+(unavailable?'</div>':'</a>')+'</div><div class="public-catalog-copy">'+(unavailable?'<h3 data-no-i18n><span class="public-catalog-title">'+esc(title)+'</span></h3>':'<h3 data-no-i18n><a href="'+href+'"><span class="public-catalog-title">'+esc(title)+'</span></a></h3>')+(metadata.length?'<p class="meta lesson-catalog-meta" data-no-i18n>'+metadata.map(v=>'<span>'+v+'</span>').join('<span aria-hidden="true"> · </span>')+'</p>':'')+'<div class="public-catalog-price-row"><span class="public-catalog-price'+(free&&!unavailable?' is-free':'')+'" data-no-i18n>'+price+'</span>'+action+'</div></div></article>';
}
function shop(update=false){
 const loc=publicLoc,q=new URLSearchParams(location.hash.split('?')[1]||'');
 const selected=(key,value)=>q.getAll(key).includes(value),facet=(key,value)=>!q.getAll(key).some(Boolean)||q.getAll(key).includes(value);
 const query={search:q.get('q')||'',category:q.get('category')||'',level:q.get('level')||'',kind:q.get('kind')||'',teacher:q.get('teacher')||'',equipment:q.get('equipment')||'',focus:q.get('focus')||'',duration:q.get('duration')||'',free:q.get('free')==='1'?'1':'',cost:q.get('cost')==='paid'?'paid':''};
 const sellingLessons=state.lessons.filter(l=>l.sale_paused!==1),readyLessons=sellingLessons.filter(l=>l.playback_ready===true);
 const {categories,teachers,equipment,focuses,kinds,levels,durations}=compactCatalogFacets(sellingLessons,state.bundles,state.lang,state.lessons);
 const sortOptions={recommended:loc('Recommended','Recomendado','Рекомендовані'),price_low:loc('Price: low to high','Precio: menor a mayor','Ціна: від нижчої'),price_high:loc('Price: high to low','Precio: mayor a menor','Ціна: від вищої'),duration:loc('Shortest classes','Clases más cortas','Найкоротші уроки'),title:loc('Title A–Z','Título A–Z','Назва А–Я')};
 const sort=Object.hasOwn(sortOptions,q.get('sort'))?q.get('sort'):'recommended';
 const matches=catalogSearch(query.search);
 const nFilters=shopFacetKeys.reduce((n,key)=>n+q.getAll(key).filter(Boolean).length,0),active=!!(query.search||nFilters||sort!=='recommended');
 const lessons=sellingLessons.filter(l=>{
  const words=[l.title,l.category,l.kind,l.level,l.tags,l.teacher,l.equipment,l.focus].filter(Boolean).join(' ');
  return matches(words,l.tags)&&facet('category',l.category)&&facet('level',l.level)&&facet('kind',l.kind)&&facet('teacher',l.teacher)&&facet('equipment',l.equipment)&&(!q.has('focus')||q.getAll('focus').some(v=>exactCatalogFacet(l.focus,v)))&&matchesPracticeBudget(l,query.duration)&&(!query.free||((l.free===1||l.free===true)&&l.playback_ready===true))&&(!query.cost||!l.free);
 });
 const bundles=state.bundles.filter(b=>facet('category',b.direction)&&facet('kind','Bundle')&&matches(b.title+' '+b.description+' '+b.direction,'')&&!query.level&&!query.teacher&&!query.equipment&&!query.focus&&!query.duration&&!query.free);
 let entries=[...lessons.map(item=>({type:'lesson',item})),...bundles.map(item=>({type:'bundle',item}))];
 const comparators={price_low:(a,b)=>a.item.price-b.item.price,price_high:(a,b)=>b.item.price-a.item.price,title:(a,b)=>a.item.title.localeCompare(b.item.title,state.lang)};
 if(sort==='duration')entries=sortCatalogByDuration(entries,state.lessons);
 else if(comparators[sort])entries.sort(comparators[sort]);
 else if(entries.some(({type,item})=>type==='lesson'&&item.playback_ready!==true)){const rank=({type,item})=>type!=='lesson'?1:item.playback_ready!==true?2:isFeaturedDemo(item)?0:1;entries.sort((a,b)=>rank(a)-rank(b));}
 const filterNames={cost:loc('Price','Precio','Ціна'),free:loc('Access','Acceso','Доступ'),category:loc('Direction','Disciplina','Напрям'),kind:loc('Type','Tipo','Тип'),equipment:loc('Equipment','Equipo','Обладнання'),level:loc('Level','Nivel','Рівень'),focus:loc('Focus','Enfoque','Фокус'),teacher:loc('Teacher','Docente','Викладач'),duration:loc('Duration','Duración','Тривалість')};
 const valueLabel=(key,value)=>key==='free'?loc('Free','Gratis','Безкоштовно'):key==='cost'?loc('Paid','De pago','Платні'):key==='duration'?esc(value)+' '+loc('min','min','хв'):esc(translateText(value,state.lang));
 const option=(key,value)=>'<button type="button" class="shop-filter-option '+(selected(key,value)?'is-selected':'')+'" data-shop-filter="'+key+'" data-shop-value="'+esc(value)+'" aria-pressed="'+(selected(key,value)?'true':'false')+'"><span class="shop-check" aria-hidden="true"></span><span>'+valueLabel(key,value)+'</span></button>';
 // Category tabs already express free and bundle selection; avoid repeating
 // those in the advanced panel, but keep old or mixed URL selections removable.
 const isBundleTab=q.getAll('kind').length===1&&selected('kind','Bundle');
 const tabOnly=(key,value)=>(key==='free'&&value==='1')||(key==='kind'&&value==='Bundle'&&isBundleTab);
 const advancedValues=key=>q.getAll(key).filter(value=>value&&!tabOnly(key,value));
 const advancedCount=shopFacetKeys.reduce((n,key)=>n+advancedValues(key).length,0);
 const hints=[];
 const filterGroup=(heading,key,values)=>{const options=[...new Set([...values,...advancedValues(key)])];if(!options.length)return '';hints.push(heading);return '<fieldset class="shop-filter-group"><legend>'+heading+'</legend><div class="shop-option-list">'+options.map(v=>option(key,v)).join('')+'</div></fieldset>'};
 const priceOptions=advancedValues('cost').length?option('cost','paid'):'';
 const filterMarkup=filterGroup(filterNames.category,'category',categories)+filterGroup(loc('Lesson type','Tipo de clase','Тип уроку'),'kind',kinds)+filterGroup(filterNames.equipment,'equipment',equipment)+filterGroup(filterNames.level,'level',levels)+filterGroup(loc('Training focus','Enfoque de entrenamiento','Фокус тренування'),'focus',focuses)+filterGroup(filterNames.teacher,'teacher',teachers)+filterGroup(loc('Max. duration','Duración máxima','Макс. тривалість'),'duration',durations)+(priceOptions?'<fieldset class="shop-filter-group"><legend>'+filterNames.cost+'</legend><div class="shop-option-list">'+priceOptions+'</div></fieldset>':'');
 if(priceOptions)hints.push(filterNames.cost);
 const filterHint=hints.join(' · '),hasAdvancedFilters=!!filterMarkup;
 const resultLabel=loc('View results','Ver resultados','Показати результати')+' ('+entries.length+')',resetLabel=loc('Clear all filters','Borrar filtros','Скинути фільтри');
 const filterLabel=loc('Filters','Filtros','Фільтри');
 const sidebar='<aside class="shop-sidebar" id="shopFilterPanel" hidden inert aria-labelledby="shopFilterTitle"><div class="shop-filter-panel-head"><strong id="shopFilterTitle">'+filterLabel+' <span class="shop-filter-count" '+(advancedCount?'':'hidden')+'>'+advancedCount+'</span></strong><button id="shopFiltersClose" type="button" aria-label="'+loc('Close filters','Cerrar filtros','Закрити фільтри')+'">'+icon('x',20)+'</button></div><div class="shop-filter-options">'+filterMarkup+'</div><div class="shop-filter-footer"><button type="button" class="shop-reset-filters" data-shop-clear="1" '+(advancedCount?'':'hidden')+'>'+resetLabel+'</button><button id="shopFiltersResults" type="button" class="btn btn-red">'+resultLabel+'</button></div></aside>';
 const activeChips=(query.search?'<button type="button" class="shop-active-chip" data-shop-search-clear="1" aria-label="'+loc('Remove search term','Quitar búsqueda','Видалити пошуковий запит')+': '+esc(query.search)+'">'+loc('Search','Buscar','Пошук')+': '+esc(query.search)+' <span aria-hidden="true">'+icon('x',14)+'</span></button>':'')+Object.entries(filterNames).flatMap(([key,label])=>advancedValues(key).map(value=>'<button type="button" class="shop-active-chip" data-shop-filter="'+key+'" data-shop-value="'+esc(value)+'" aria-label="'+loc('Remove filter','Quitar filtro','Видалити фільтр')+': '+label+' '+valueLabel(key,value)+'">'+label+': '+valueLabel(key,value)+' <span aria-hidden="true">'+icon('x',14)+'</span></button>')).join('');
 const categoryHref=(key,value)=>{const p=new URLSearchParams(q);for(const k of ['free','cost','kind','category','level'])p.delete(k);if(key)p.set(key,value);return '#/shop'+(p.size?'?'+p.toString():'')};
 const noResults=query.search?'<div class="shop-empty"><h3>'+loc('No matching classes for this search','No hay clases que coincidan con tu búsqueda','За цим запитом уроків не знайдено')+'</h3><p>'+loc('Try a shorter search, or clear the search to keep browsing with your current filters.','Prueba una búsqueda más corta o bórrala para seguir explorando con los filtros actuales.','Спробуй коротший запит або очисть пошук, щоб зберегти фільтри.')+'</p><button type="button" class="btn btn-outline" data-shop-search-clear="1">'+loc('Clear search','Borrar búsqueda','Очистити пошук')+'</button></div>':advancedCount?'<div class="shop-empty"><h3>'+loc('No matching classes','No hay clases coincidentes','Відповідних уроків не знайдено')+'</h3><button type="button" class="btn btn-outline" data-shop-clear="1">'+resetLabel+'</button></div>':nFilters?'<div class="shop-empty"><h3>'+loc('No matching classes','No hay clases coincidentes','Відповідних уроків не знайдено')+'</h3><a class="btn btn-outline" data-shop-category="" href="'+esc(categoryHref('',''))+'">'+loc('View all classes','Ver todas las clases','Переглянути всі уроки')+'</a></div>':'<div class="shop-empty"><h3>'+loc('No video lessons to show','No hay videoclases para mostrar','Відеоуроків поки немає')+'</h3></div>';
 const categoryLink=(key,value,label,isActive)=>'<a href="'+esc(categoryHref(key,value))+'" data-shop-category="'+key+'"'+(key==='level'?' class="ux-beginner-link"':'')+(isActive?' aria-current="page"':'')+'>'+label+'</a>';
 const categoryActive=!!(query.free||selected('kind','Bundle')||query.category||query.level);
 const beginner=levels.find(level=>/^(beginner|basic)$/i.test(String(level)));
 const categoryMarkup=categoryLink('','',loc('All classes','Todas las clases','Усі уроки'),!categoryActive)+categoryLink('free','1',loc('Free classes','Clases gratuitas','Безкоштовні уроки'),!!query.free)+categoryLink('kind','Bundle',loc('Bundles','Paquetes','Комплекти'),selected('kind','Bundle'))+(beginner?categoryLink('level',beginner,loc('For beginners','Para principiantes','Для початківців'),selected('level',beginner)):'');
 const recent=active?[]:practice().list('recent').map(id=>sellingLessons.find(l=>Number(l.id)===id&&l.playback_ready===true)).filter(Boolean).slice(0,4);
 const recentShelf=recent.length?'<section class="ux-recent"><h2>'+loc('Recently viewed','Vistas recientemente','Нещодавно переглянуті')+'</h2><div class="ux-saved-grid">'+recent.map(l=>shopCatalogCard(l)).join('')+'</div></section>':'';
 const count=entries.length+' '+loc('results','resultados','результатів');
 const chipsMarkup=activeChips+(advancedCount?'<button type="button" class="shop-clear" data-shop-clear="1">'+resetLabel+'</button>':'');
 const renderCards=()=>entries.map(({type,item})=>shopCatalogCard(item,type==='bundle')).join('')||noResults;
 if(update&&$('#shopSearch')){
  // Retain the actual search input, focus, sidebar, and all unchanged cards.
  const panel=$('#shopFilterPanel'),options=panel.querySelector('.shop-filter-options'),prevFocus=document.activeElement;
  const focusedFilter=prevFocus?.closest('[data-shop-filter]'),filterKey=focusedFilter?.dataset.shopFilter,filterValue=focusedFilter?.dataset.shopValue,filterInPanel=panel.contains(prevFocus);
  const panelY=options.scrollTop;
  if(options.dataset.rendered!==filterMarkup){options.innerHTML=filterMarkup;options.dataset.rendered=filterMarkup;options.scrollTop=panelY}
  panel.querySelector('.shop-reset-filters').hidden=!advancedCount;$('#shopFiltersResults').textContent=resultLabel;
  const countNode=$('.shop-catalog-count');countNode.textContent=count;
  for(const countBadge of app.querySelectorAll('.shop-filter-count')){countBadge.hidden=!advancedCount;countBadge.textContent=advancedCount}
  const toggle=$('#shopFiltersToggle');toggle.hidden=!hasAdvancedFilters;$('#shopFilterHint').textContent=filterHint;if(filterHint)toggle.setAttribute('aria-describedby','shopFilterHint');else toggle.removeAttribute('aria-describedby');
  toggle.setAttribute('aria-label',filterLabel.replace(/&amp;/g,'&')+(advancedCount?' ('+advancedCount+')':''));
  if(!hasAdvancedFilters&&panel.classList.contains('is-open'))closeShopFilters(false);
  const nav=$('.shop-category-links'),navX=nav.scrollLeft,focusedCategory=prevFocus?.closest('[data-shop-category]')?.dataset.shopCategory;
  if(nav.dataset.rendered!==categoryMarkup){nav.innerHTML=categoryMarkup;nav.dataset.rendered=categoryMarkup;nav.scrollLeft=navX}
  const chips=$('.shop-active-filters');chips.innerHTML=chipsMarkup;chips.hidden=!chipsMarkup;
  const grid=$('.shop-results-grid'),existing=new Map([...grid.children].map(el=>[el.dataset.shopCard,el]));
  if(entries.length){const fragment=document.createDocumentFragment();for(const {type,item} of entries){const key=type+':'+item.id,card=existing.get(key);if(card)fragment.append(card);else{const template=document.createElement('template');template.innerHTML=shopCatalogCard(item,type==='bundle');fragment.append(template.content)}}grid.replaceChildren(fragment)}else grid.innerHTML=noResults;
  const recentHost=$('#shopRecent');recentHost.innerHTML=recentShelf;
  $('#shopSort').value=sort;syncBagButtons();syncShopSearchClear();
  if(!prevFocus?.isConnected||prevFocus.hidden||prevFocus.closest('[hidden]')){
   const controls=filterInPanel?options:chips,match=[...controls.querySelectorAll('[data-shop-filter]')].find(el=>el.dataset.shopFilter===filterKey&&el.dataset.shopValue===filterValue);
   const category=focusedCategory!=null?[...nav.querySelectorAll('[data-shop-category]')].find(el=>el.dataset.shopCategory===focusedCategory):null;
   (match||category||(filterInPanel&&hasAdvancedFilters?$('#shopFiltersResults'):$('#shopSearch')))?.focus({preventScroll:true});
  }
  return;
 }
 const sortControl='<label class="shop-sort-label">'+icon('arrow-down',16)+'<span class="sr-only">'+loc('Sort by','Ordenar por','Сортувати за')+'</span><select id="shopSort" class="field">'+Object.entries(sortOptions).map(([key,label])=>'<option value="'+key+'"'+(sort===key?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
 layout('<section class="shop-heading public-catalog-heading"><div class="section-inner shop-title-row"><h1 data-no-i18n>'+esc(catalogSeo('/shop',state.lang).heading)+'</h1><p data-no-i18n>'+loc('Choose a class or a bundle.','Elige una clase o un paquete.','Обери урок або комплект.')+'</p></div></section>'+
  '<section class="shop-main public-catalog"><div class="shop-layout"><div class="shop-filter-shade" id="shopFilterShade" hidden></div>'+sidebar+
  '<div class="shop-catalog"><div class="shop-search-row"><div class="catalog-search-field">'+icon('search',20)+'<label class="sr-only" for="shopSearch">'+loc('Search classes by name or hashtag','Buscar clases por nombre o etiqueta','Шукати уроки за назвою чи хештегом')+'</label><input data-unstyled-field class="field" id="shopSearch" type="search" maxlength="120" placeholder="'+loc('Search classes','Buscar clases','Пошук уроків')+'" value="'+esc(query.search)+'"><button type="button" id="shopSearchClear" data-shop-search-clear="1" '+(query.search?'':'hidden')+' aria-label="'+loc('Clear search','Borrar búsqueda','Очистити пошук')+'">'+icon('x',18)+'</button></div><button type="button" id="shopFiltersToggle" '+(hasAdvancedFilters?'':'hidden ')+'aria-controls="shopFilterPanel" aria-haspopup="dialog" '+(filterHint?'aria-describedby="shopFilterHint" ':'')+'aria-expanded="false" aria-label="'+filterLabel+(advancedCount?' ('+advancedCount+')':'')+'">'+icon('sliders-horizontal',20)+'<span class="shop-filter-label">'+filterLabel+'</span><span class="shop-filter-count" '+(advancedCount?'':'hidden')+'>'+advancedCount+'</span></button></div><p class="catalog-filter-hint sr-only" id="shopFilterHint">'+filterHint+'</p>'+
  '<nav class="shop-category-links" aria-label="'+loc('Class directions','Disciplinas de clase','Категорії уроків')+'">'+categoryMarkup+'</nav><div class="shop-catalog-tools"><span class="shop-catalog-count" role="status">'+count+'</span>'+sortControl+'</div><div class="shop-active-filters" '+(chipsMarkup?'':'hidden')+'>'+chipsMarkup+'</div>'+
  catalogAccessNotice()+'<div class="shop-results-grid">'+renderCards()+'</div><div id="shopRecent">'+recentShelf+'</div><section class="shop-faq"><h2>'+loc('Good to know','Conviene saber','Варто знати')+'</h2>'+editableFaq('shop',[
   [explicitCopy(state.lang,'How do I access a class?','¿Cómo accedo a una clase?','Як отримати доступ до уроку?'),explicitCopy(state.lang,'Purchased lessons appear in your account after payment has been verified.','Las clases compradas aparecen en tu cuenta tras confirmar el pago.','Придбані уроки з’являться у твоєму акаунті після підтвердження оплати.')],
   [explicitCopy(state.lang,'Do I need a pole?','¿Necesito una barra?','Чи потрібен пілон?'),explicitCopy(state.lang,'Each lesson lists its equipment. Some can be done on the floor or with another stable support.','Cada clase indica su equipo. Algunas pueden hacerse en el suelo o con otro soporte estable.','Обладнання вказано для кожного уроку. Деякі вправи можна виконувати на підлозі або з іншою стійкою опорою.')],
   [explicitCopy(state.lang,'Can I buy a bundle instead?','¿Puedo comprar un paquete?','Чи можна придбати комплект?'),explicitCopy(state.lang,'Yes. Available bundles group individual lessons into one purchase.','Sí. Los paquetes disponibles agrupan clases individuales en una sola compra.','Так. Доступні комплекти об’єднують окремі уроки в одну покупку.')]])+'</section></div></div></section>');
 if($('#shopFilterPanel')){$('#shopFilterPanel .shop-filter-options').dataset.rendered=filterMarkup;$('.shop-category-links').dataset.rendered=categoryMarkup}
}
function openQuickLesson(preselectedCourse=null){
 if(state.user?.role!=='admin'||document.querySelector('#quickLessonDialog'))return;
 const owner=state.user,trigger=document.activeElement,dialog=document.createElement('dialog');
 dialog.id='quickLessonDialog';dialog.className='quick-lesson-dialog';dialog.setAttribute('aria-labelledby','quickLessonHeading');
 const availableCourses=($('#adminMount')?state.admin?.courses||state.courses:state.courses).filter(c=>c.active!==2);
 dialog.innerHTML='<div class="quick-lesson-head"><h2 id="quickLessonHeading">'+t('Add lesson','Añadir clase')+'</h2><button type="button" class="studio-icon-button" data-close-quick-lesson aria-label="'+t('Close','Cerrar')+'">' + icon('x',20) + '</button></div><form class="form" id="quickLessonForm"><div class="quick-lesson-body"><label>'+t('Lesson title','Título de la clase')+'<input class="field" name="title" required maxlength="120" placeholder="'+t('Enter lesson title','Introduce el título')+'"></label><label>'+t('Course','Curso')+'<select class="field" required name="course_id"><option value="">'+t('Choose course','Seleccionar curso')+'</option>'+availableCourses.map(c=>'<option value="'+Number(c.id)+'" '+(availableCourses.length===1?'selected':'')+'>'+esc(c.title)+'</option>').join('')+'</select></label><label>'+t('Video link','Enlace de vídeo')+'<input class="field" name="video_url" type="url" required maxlength="1000" placeholder="https://youtube.com/…"></label><label>'+t('Description','Descripción')+'<textarea class="field" name="description" maxlength="8000" rows="3" placeholder="'+t('Describe the lesson…','Describe la clase…')+'"></textarea></label><div class="quick-lesson-grid quick-lesson-price"><label>'+t('Price (USD)','Precio (USD)')+'<input class="field" name="price" type="number" min="0" max="1000000" step="0.01" required></label><label class="quick-lesson-free"><input type="checkbox" name="free"> '+t('Free lesson','Clase gratuita')+'</label></div><details class="quick-lesson-advanced"><summary>'+t('Additional settings','Configuración adicional')+'' + icon('chevron-down',16) + '</summary><div class="quick-lesson-grid"><label>'+t('Duration (minutes)','Duración (minutos)')+'<input class="field" name="duration" type="number" min="1" max="600" value="12" required></label><label>'+t('Level','Nivel')+'<select class="field" name="level"><option value="Beginner">'+t('Beginner','Principiante')+'</option><option value="Intermediate">'+t('Intermediate','Intermedio')+'</option><option value="Advanced">'+t('Advanced','Avanzado')+'</option></select></label><label>'+t('Category','Categoría')+'<input class="field" name="category" value="Legwork" maxlength="50" required></label><label>'+t('Type','Tipo')+'<select class="field" name="kind"><option value="Element">'+t('Element','Elemento')+'</option><option value="Warm-up">'+t('Warm-up','Calentamiento')+'</option><option value="Preparation">'+t('Preparation','Preparación')+'</option></select></label></div></details><section class="studio-quick-cover"><h3>'+t('Cover','Portada')+'</h3><div class="studio-quick-cover-preview"><img data-quick-cover-image alt="" hidden><span data-quick-cover-placeholder>'+icon('image',24)+'</span></div><p class="meta" data-quick-cover-status role="status"></p><button type="button" class="btn btn-outline btn-small" data-preview-youtube>'+t('Preview YouTube cover','Vista previa de portada de YouTube')+'</button><label>'+t('Cover URL (optional)','URL de portada (opcional)')+'<input class="field" name="cover_url" maxlength="1000"></label><label>'+t('Upload cover','Subir portada')+'<input class="field" name="upload_image" type="file" accept="image/jpeg,image/png,image/webp"></label></section><p class="quick-lesson-draft-hint">'+t('The lesson will be saved as a draft.','La clase se guardará como borrador.')+'</p><p role="alert" class="auth-form-error" hidden></p></div><div class="quick-lesson-footer"><button type="button" class="btn btn-outline" data-cancel-quick-lesson>'+t('Cancel','Cancelar')+'</button><button class="btn btn-red" type="submit">'+t('Create lesson','Crear clase')+'</button></div></form>';
 translatePage(dialog,state.lang);app.append(dialog);const form=dialog.querySelector('form'),submit=form.querySelector('[type=submit]'),error=form.querySelector('[role=alert]');if(preselectedCourse!=null&&[...form.elements.course_id.options].some(o=>o.value===String(preselectedCourse)))form.elements.course_id.value=String(preselectedCourse);if(availableCourses.length===1){form.elements.course_id.value=String(availableCourses[0].id);form.elements.course_id.closest('label').hidden=true;}let pending=false,dirty=false;
 form.addEventListener('input',()=>{dirty=true;error.hidden=true});
 const coverImage=form.querySelector('[data-quick-cover-image]'),coverStatus=form.querySelector('[data-quick-cover-status]'),coverBlank=form.querySelector('[data-quick-cover-placeholder]');
 let coverRevision=0;
 const displayCover=src=>{if(src){coverImage.src=src;coverImage.hidden=false;coverBlank.hidden=true}else{coverImage.removeAttribute('src');coverImage.hidden=true;coverBlank.hidden=false}};
 coverImage.onerror=()=>{displayCover('');coverStatus.textContent=t('Cover preview unavailable','Vista previa no disponible')};
 const safeCover=value=>{try{if(/^\/media\/[a-zA-Z0-9/_-]+(?:\.webp)?$/.test(value))return value;const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u.href:''}catch{return ''}};
 async function previewCover(){const revision=++coverRevision,file=form.elements.upload_image.files?.[0],url=form.elements.cover_url.value.trim(),video=form.elements.video_url.value.trim();displayCover('');coverStatus.textContent='';
  if(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<16||file.size>6*1024*1024){coverStatus.textContent=t('Choose a JPEG, PNG or WebP under 6 MB.','Elige JPEG, PNG o WebP de menos de 6 MB.');return}const reader=new FileReader();reader.onload=()=>{if(revision===coverRevision&&dialog.isConnected)displayCover(String(reader.result))};reader.readAsDataURL(file);return}
  if(url){const safe=safeCover(url);if(safe)displayCover(safe);else coverStatus.textContent=t('Enter a valid HTTPS image URL','Introduce una URL HTTPS válida');return}
  if(!video||!form.elements.video_url.validity.valid)return;
  coverStatus.textContent=t('Loading cover…','Cargando portada…');
  try{const d=await api('/admin/lesson-cover-preview','POST',{video_url:video});if(revision!==coverRevision||!dialog.isConnected)return;displayCover(typeof d.image==='string'&&/^data:image\/jpeg;base64,/.test(d.image)?d.image:'');coverStatus.textContent=d.image?t('YouTube preview · a separate cover can be uploaded','Vista previa de YouTube · puedes subir otra portada'):t('No YouTube cover available','No hay portada de YouTube')}catch(err){if(revision===coverRevision&&dialog.isConnected)coverStatus.textContent=err.message}
 }
 form.elements.video_url.addEventListener('change',previewCover);form.elements.cover_url.addEventListener('change',previewCover);form.elements.upload_image.addEventListener('change',previewCover);form.querySelector('[data-preview-youtube]').onclick=previewCover;
 form.elements.free.addEventListener('change',()=>{form.elements.price.disabled=form.elements.free.checked;if(form.elements.free.checked)form.elements.price.value='0'});
 const close=()=>{if(pending)return false;if(dirty&&!askConfirmation(t('Discard the unsaved lesson?','¿Descartar la clase sin guardar?')))return false;dialog.close();return true};
 dialog._hasPendingQuickLesson=()=>pending||dirty;
 dialog._closeQuickLesson=close;
 dialog.querySelector('[data-close-quick-lesson]').onclick=close;
 dialog.querySelector('[data-cancel-quick-lesson]').onclick=close;
 form.addEventListener('invalid',event=>{const details=event.target.closest('details');if(details)details.open=true},true);
 dialog.addEventListener('cancel',event=>{event.preventDefault();close()});
 dialog.addEventListener('close',()=>{dialog.remove();if(trigger?.isConnected)trigger.focus({preventScroll:true})},{once:true});
 form.addEventListener('submit',async event=>{
  event.preventDefault();event.stopPropagation();if(pending||state.user!==owner)return;
  pending=true;submit.disabled=true;submit.setAttribute('aria-busy','true');error.hidden=true;
  const data=Object.fromEntries(new FormData(form)),free=form.elements.free.checked,file=form.elements.upload_image.files?.[0],controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
  const controls=[...form.querySelectorAll('input,textarea,select,button')].filter(control=>control!==submit&&!control.disabled);
  for(const control of controls)control.disabled=true;
  try{if(file?.size)data.cover_url=await uploadPublicImage(file);delete data.upload_image;const result=await api('/admin/lessons','POST',{...data,course_id:Number(data.course_id),duration:Number(data.duration),price:free?0:Math.round(Number(data.price)*100),free,draft:true},{signal:controller.signal});
   if(!Number.isSafeInteger(Number(result?.id))||Number(result.id)<1)throw Error(t('Creation could not be confirmed. Check Admin Studio before retrying.','No se pudo confirmar la creación. Revisa Admin Studio antes de reintentar.'));
   dirty=false;if(dialog.isConnected)dialog.close();if(state.user===owner){notice(t('Draft lesson created. Open Admin Studio to publish.','Borrador creado. Abre Admin Studio para publicarlo.'));if($('#adminMount')&&!dirtyAdminEditors().length)void adminPanel()}
  }catch(e){error.textContent=controller.signal.aborted?t('The request timed out. Check Admin Studio before retrying; the draft may have been created.','La solicitud tardó demasiado. Revisa Admin Studio antes de reintentar; el borrador puede haberse creado.'):e.message;error.hidden=false}
  finally{clearTimeout(timer);pending=false;for(const control of controls)control.disabled=false;submit.disabled=false;submit.removeAttribute('aria-busy')}
 });
 dialog.showModal();if(preselectedCourse!=null)form.elements.title.focus({preventScroll:true});
}
function redirectLockedLesson(id){
 location.replace('#/lesson/'+Number(id));
}
// Preserve known detail metadata without inserting a missing-duration label.
function lessonDetailMetadata(item){
 const duration=Number(item.duration),loc=publicLoc;
 const parts=[esc(translateText(String(item.level||'').trim(),state.lang)),Number.isFinite(duration)&&duration>0?duration+' '+loc('min','min','хв'):'',esc(translateText(String(item.equipment||'').trim(),state.lang))].filter(Boolean);
 return parts.length?'<p class="meta lesson-catalog-meta" data-no-i18n>'+parts.map(v=>'<span>'+v+'</span>').join('<span aria-hidden="true"> · </span>')+'</p>':'';
}
function lessonLanding(route){
 const item=state.lessons.find(l=>Number(l.id)===getId(route));
 if(!item||item.playback_ready===false){
  const title=!item?t('Lesson not found','Clase no encontrada'):t('Video not available yet','Vídeo aún no disponible');
  return layout(publicState(title,item?.title||t('This class is no longer available.','Esta clase ya no está disponible.'),catalogBackLink(t('Back to classes','Volver a clases'),true,'btn btn-dark')));
 }
 const art=lessonArtwork(item),owned=catalogOwned(item),available=item.free||owned,accessUnknown=catalogAccessUnknown()&&!item.free,paused=item.sale_paused===1&&!owned,clip=publicClip(item),id=Number(item.id),validPrice=Number.isSafeInteger(item.price)&&item.price>=0;
 const loc=publicLoc;
 const course=state.courses.find(c=>Number(c.id)===Number(item.course_id));
 const title=stripFreeDemoSuffix(item.title);
 if(!paused)practice().visit('recent',id);
 const accessLabel=state.user?loc('Open lesson','Abrir clase','Відкрити урок'):loc('Get free access','Acceso gratuito','Отримати безкоштовний доступ');
 const mediaAction=available&&state.user?'<a class="lesson-landing-play" hidden href="#/study/'+id+'" aria-label="'+accessLabel+'">'+icon('play',26)+'</a>':item.free?'<button class="lesson-landing-play" hidden type="button" data-landing-unlock="'+id+'" aria-label="'+accessLabel+'">'+icon('lock',24)+'</button>':'';
 const placeholder='<span class="lesson-landing-placeholder" aria-hidden="true">'+icon('image',26)+'</span>';
 const media=clip?'<video controls playsinline preload="none" '+(art?'poster="'+esc(art)+'" ':'')+'src="'+esc(clip)+'" aria-label="'+loc('Public preview','Vista previa pública','Публічне прев’ю')+'"></video>':'<div class="lesson-landing-cover is-placeholder">'+placeholder+(art?'<img data-lesson-artwork src="'+esc(art)+'" alt="" decoding="async" hidden>'+mediaAction:'')+'</div>';
 const mediaBlock='<div class="lesson-detail-media'+(clip?' lesson-teaser-player':' has-placeholder')+'">'+media+(clip?'<p class="lesson-landing-note">'+(knownPaidPreview(item,clip)?loc('Class preview · full lesson requires access','Vista previa de la clase · la clase completa requiere acceso','Прев’ю уроку · для повного уроку потрібен доступ'):loc('Preview','Vista previa','Прев’ю'))+'</p>':'')+'</div>';
 const action=accessUnknown?catalogAccessNotice():paused?'<p class="lesson-landing-note">'+loc('This lesson is not sold separately at the moment.','Esta clase no se vende por separado en este momento.','Цей урок зараз не продається окремо.')+'</p>'+btn(loc('View course','Ver curso','Переглянути курс'),course?.slug?(course.slug==='legwork-lab'?'course':'course/'+encodeURIComponent(course.slug)):'courses','btn-dark'):!available&&!validPrice?'<p class="lesson-landing-note" role="status">'+loc('Price not available yet','Precio aún no disponible','Ціна поки недоступна')+'</p>':available&&state.user?'<a class="btn btn-red" href="#/study/'+id+'">'+accessLabel+'</a>':'<button class="btn btn-red" type="button" '+(item.free&&!state.user?'data-landing-unlock="'+id+'"':'data-catalog-purchase="lesson:'+id+'"')+'>'+(available?accessLabel:loc('Buy now','Comprar ahora','Купити зараз'))+'</button>';
 const accessNote=item.free&&!state.user?'<p class="lesson-landing-note">'+loc('Free account. No payment required.','Cuenta gratuita. No se requiere pago.','Безкоштовний акаунт. Без оплати.')+'</p>':'';
 const signIn=!state.user&&!paused?'<p class="lesson-landing-signin">'+loc('Already have an account?','¿Ya tienes una cuenta?','Вже маєш акаунт?')+' <button type="button" class="lesson-signin-link" data-landing-sign-in="'+id+'">'+loc('Log in','Iniciar sesión','Увійти')+'</button></p>':'';
 const prep=approvedPrerequisites(item,state.lessons),prepMarkup=prep.length?'<section class="ux-lesson-membership" aria-labelledby="lessonPreparationTitle"><h2 id="lessonPreparationTitle">'+loc('Suggested preparation','Preparación recomendada','Рекомендована підготовка')+'</h2><p class="meta">'+loc('Classes recommended by the school.','Clases recomendadas por la escuela.','Уроки, рекомендовані школою.')+'</p>'+prep.map(l=>'<a href="#/lesson/'+Number(l.id)+'">'+esc(l.title)+'</a>').join('')+'</section>':'';
 const related=state.lessons.filter(l=>Number(l.id)!==id&&!prep.some(p=>Number(p.id)===Number(l.id))&&l.sale_paused!==1&&l.playback_ready===true&&Number(l.course_id)===Number(item.course_id)).sort((a,b)=>Number(a.category===item.category)-Number(b.category===item.category)).reverse().slice(0,4);
 const bundles=state.bundles.filter(b=>b.lesson_ids?.includes(id));
 const more=(course||bundles.length)?'<section class="ux-lesson-membership lesson-membership" aria-labelledby="lessonMembershipTitle"><h2 id="lessonMembershipTitle">'+loc('Also included in','También incluida en','Також входить до')+'</h2>'+(course?'<a data-no-i18n href="#/'+courseRoute(course)+'"><span>'+esc(course.title)+'</span>'+icon('arrow-up-right',16)+'</a>':'')+bundles.map(b=>'<a data-no-i18n href="#/bundle/'+Number(b.id)+'"><span>'+esc(b.title)+'</span>'+icon('arrow-up-right',16)+'</a>').join('')+'</section>':'';
 const relatedMarkup=related.length?'<section class="ux-recent public-catalog lesson-related-catalog" aria-labelledby="lessonRelatedTitle"><h2 id="lessonRelatedTitle">'+loc('Related classes','Clases relacionadas','Схожі уроки')+'</h2><div class="ux-saved-grid">'+related.map(l=>shopCatalogCard(l)).join('')+'</div></section>':'';
 const info=item.free?loc('Free lesson','Clase gratis','Безкоштовний урок'):owned?loc('In your library','En tu biblioteca','У твоїй бібліотеці'):'';
 const description=String(item.description||'').trim();
 layout('<section class="section lesson-detail lesson-landing"><div class="section-inner"><nav class="lesson-breadcrumbs" aria-label="'+loc('Lesson navigation','Navegación de la clase','Навігація уроку')+'">'+catalogBackLink(explicitCopy(state.lang,'Classes','Clases','Уроки'),true)+'</nav><div class="lesson-detail-layout has-lesson-media">'+mediaBlock+'<div class="lesson-detail-purchase"><h1 data-no-i18n>'+esc(title)+'</h1>'+(info?'<p class="lesson-landing-context">'+info+'</p>':'')+lessonDetailMetadata(item)+(description?'<p class="lesson-description" data-no-i18n>'+esc(description)+'</p>':'')+(!available&&!paused&&!accessUnknown&&validPrice?'<p class="price">'+money(item.price)+'</p>':'')+action+accessNote+signIn+'</div></div>'+prepMarkup+more+relatedMarkup+'</div></section>');
}
// Keep a guest's draft only in memory during the sign-in flow, not in browser storage.
let mentorshipDraft=null;
const validLoginReturn=hash=>typeof hash==='string'&&/^#\/(?:checkout(?:\?buy=(?:lesson|bundle):[1-9]\d*)?|account(?:\?tab=(?:overview|lessons|explore|homework|reviews|achievements|orders|profile)(?:&package=(?:Basic|Deep))?)?|shop(?:\?program=1)?|study\/[1-9]\d*|payment\/[1-9]\d*|course(?:\/[a-z0-9-]+)?(?:#prices)?)$/.test(hash);
const validCoursePlan=value=>value&&Number.isSafeInteger(value.id)&&value.id>0&&['self','guru'].includes(value.plan)&&typeof value.hash==='string'&&/^#\/course(?:\/[a-z0-9-]+)?#prices$/.test(value.hash)&&Number.isFinite(value.expires)&&value.expires>Date.now();
let loginDestination=null;
try{
 const hash=sessionStorage.getItem('legwork_login_return'),plan=JSON.parse(sessionStorage.getItem('legwork_login_plan')||'null');
 if(validLoginReturn(hash))loginDestination={hash,...(validCoursePlan(plan)&&plan.hash===hash?{plan:{id:plan.id,plan:plan.plan,expires:plan.expires}}:{})};
 else sessionStorage.removeItem('legwork_login_plan');
}catch{}
function rememberLoginReturn(hash){try{if(validLoginReturn(hash))sessionStorage.setItem('legwork_login_return',hash);else sessionStorage.removeItem('legwork_login_return');const plan=JSON.parse(sessionStorage.getItem('legwork_login_plan')||'null');if(!validCoursePlan(plan)||plan.hash!==hash)sessionStorage.removeItem('legwork_login_plan')}catch{}}
function rememberCoursePlan(destination){
 try{const plan={...destination?.plan,hash:destination?.hash};if(validCoursePlan(plan))sessionStorage.setItem('legwork_login_plan',JSON.stringify(plan));else sessionStorage.removeItem('legwork_login_plan')}catch{}
}
async function refreshCurrentCourseOffers(current){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);
 try{
  const response=await fetch('/api/courses',{cache:'no-store',credentials:'same-origin',signal:controller.signal});
  if(!response.ok)throw Error('Course offers unavailable');
  const data=await response.json();
  if(!Array.isArray(data?.courses)||data.courses.some(c=>!Number.isSafeInteger(c?.id)||c.id<=0||typeof c.slug!=='string'||typeof c.title!=='string'||!Number.isSafeInteger(c.price)||c.price<0||!Number.isSafeInteger(c.guru_price)||c.guru_price<0))throw Error('Invalid course offers');
  if(!current())return 'stale';
  state.courses=data.courses;publicLoaded.add('courses');state.courseServiceIssue=false;return 'ready';
 }catch{
  if(!current())return 'stale';
  state.courses=[];publicLoaded.delete('courses');state.courseServiceIssue=true;return 'unavailable';
 }finally{clearTimeout(timer)}
}
function showCourseOfferUnavailable(){
 layout(publicState(t('Current program offers unavailable','Ofertas actuales no disponibles'),t('We could not verify the current program price and terms. Try again before submitting a purchase request.','No pudimos verificar el precio y las condiciones vigentes. Reintenta antes de enviar una solicitud de compra.'),'<button type="button" class="btn btn-outline" data-route-retry>'+t('Retry checks','Volver a comprobar')+'</button>',true));
}
function resolveCoursePlan(destination){
 const plan=destination?.plan,course=plan&&state.courses.find(c=>Number(c.id)===plan.id&&'#/'+courseRoute(c)+'#prices'===destination.hash);
 if(!course||!['self','guru'].includes(plan.plan)||!Number.isFinite(plan.expires)||plan.expires<=Date.now())return null;
 const price=plan.plan==='guru'?course.guru_price:course.price;
 return Number.isSafeInteger(price)&&price>=0?{course,plan:plan.plan,price}:null;
}
const purchaseReturnValid=hash=>typeof hash==='string'&&/^#\/(?:checkout\?buy=(?:lesson|bundle):[1-9]\d*|study\/[1-9]\d*)$/.test(hash);
function saveVerificationReturn(user,hash){if(user?.role!=='student'||!purchaseReturnValid(hash))return;try{localStorage.setItem('legwork_verify_return_'+user.id,JSON.stringify({hash,expires:Date.now()+86400000}))}catch{}}
function verificationControls(canResend,compact=false){
 const loc=publicLoc;
 return '<div class="verification-controls" data-verification-controls data-no-i18n'+(compact?' data-no-action-icon':'')+'>'+(canResend?'<button type="button" id="resendVerification" class="btn btn-outline btn-small">'+(compact?loc('Send link','Enviar enlace','Надіслати посилання'):loc('Request verification link','Solicitar enlace de confirmación','Запросити посилання для підтвердження'))+'</button> ':'')+'<button type="button" data-check-verification class="btn btn-outline btn-small">'+(compact?loc('Check status','Comprobar estado','Перевірити статус'):loc('Check confirmation status','Comprobar estado de confirmación','Перевірити статус підтвердження'))+'</button><p data-verification-status role="status" class="description" hidden></p></div>';
}
function overviewVerificationMarkup(status){
 const loc=publicLoc,known=typeof status?.verified==='boolean'&&typeof status?.verification_required==='boolean';
 if(status?.verified===true||status?.verification_required===false)return '';
 const enabled=known&&status.delivery_enabled===true;
 const heading=known?loc('Confirm your email','Confirma tu correo','Підтвердьте пошту'):loc('Email status unavailable','Estado de correo no disponible','Статус пошти недоступний');
 const message=!known?loc('Check your current email status before purchasing or requesting mentorship.','Comprueba el estado de tu correo antes de comprar o solicitar mentoría.','Перевірте статус пошти перед покупкою або запитом на менторство.'):enabled?loc('Purchases and mentorship require email confirmation. Check your inbox.','Las compras y la mentoría requieren confirmar tu correo. Revisa tu bandeja.','Для покупок і менторства потрібне підтвердження. Перевірте свою пошту.'):loc('Your free lessons are available. Purchases require confirmation; contact the school for help.','Tus clases gratuitas están disponibles. Las compras requieren confirmación; contacta con la escuela.','Безкоштовні уроки доступні. Для покупок потрібне підтвердження; зверніться до школи.');
 return '<section class="overview-verification notice" role="status" data-no-i18n><div class="overview-verification-head"><span class="overview-verification-icon" aria-hidden="true">'+icon('mail',18)+'</span><div><h2>'+heading+'</h2><p>'+message+'</p></div></div>'+verificationControls(enabled,true)+'</section>';
}
function verificationReturn(user){if(user?.role!=='student')return null;try{const key='legwork_verify_return_'+user.id,v=JSON.parse(localStorage.getItem(key)||'null');if(v&&v.expires>Date.now()&&purchaseReturnValid(v.hash))return v.hash;localStorage.removeItem(key)}catch{}return null}
function clearVerificationReturn(user){if(user?.id)try{localStorage.removeItem('legwork_verify_return_'+user.id)}catch{}}
let selectedCoursePlan=null;
function beginLogin(destination,register=false){
 if(destination?.plan)destination={...destination,plan:{...destination.plan,expires:Date.now()+30*60000}};
 mentorshipDraft=null;removeUi(uiSession,'legwork_return_to_bag');
 loginDestination=destination;rememberLoginReturn(destination?.hash);rememberCoursePlan(destination);location.hash=register?'#/register':'#/login';
}
function mentorship(){
 const loc=publicLoc;
 const offerRecord=pack=>state.mentorshipOffers.find(o=>o?.package===pack);
 const offerFor=pack=>{const o=offerRecord(pack);return o?.published===true&&Number.isSafeInteger(o.price_usd_cents)&&o.price_usd_cents>=100&&Number.isSafeInteger(o.turnaround_business_days)&&o.turnaround_business_days>=1&&o.turnaround_business_days<=60?o:null};
 const sharedRequest=['Basic','Deep'].every(pack=>offerRecord(pack)?.published===false);
 const requestTerms=loc('Price and turnaround confirmed by the school','Precio y plazo por confirmar','Ціну й термін підтвердить школа');
 const linkFor=pack=>'#/account?tab=reviews&package='+pack;
 const photo=publicPromo('mentorship_hero_video','mentorship_hero_poster','mentor-public-photo','')||mediaPicture('mentorship_portrait','mentor-public-photo',mediaFigure('portrait','mentor-public-photo'));
 const exampleMedia=publicPromo('mentorship_example_video','mentorship_example','mentor-example-screen','');
 const reviewKeys=approvedMediaKeys('mentorship_review',4);
 const reviewBlock=reviewKeys.length?'<section class="mentor-public-section"><h2>'+loc('Student reviews','Opiniones de alumnas','Відгуки учениць')+'</h2><div class="mentor-review-track">'+reviewKeys.map(key=>'<figure class="mentor-review-frame">'+approvedMedia('mentorship_review',key,'mentor-review-image')+'</figure>').join('')+'</div></section>':'';
 const plan=(pack,items,description)=>{
  const offer=offerFor(pack),id='mentor-plan-'+pack.toLowerCase(),terms=offer?esc(offer.turnaround_business_days)+' '+loc('business days after payment','días hábiles tras el pago','робочих днів після оплати'):requestTerms;
  const termsId=sharedRequest?'mentor-shared-terms':id+'-terms';
  const feature=(key,label,contents)=>'<section class="mentor-plan-attribute" data-mentor-attribute="'+key+'" aria-label="'+esc(pack)+' · '+label+'"><h4'+(pack==='Deep'?' aria-hidden="true"':'')+'>'+label+'</h4><ul>'+contents.map(x=>'<li>'+x+'</li>').join('')+'</ul></section>';
  return '<article class="mentor-public-plan'+(pack==='Deep'?' is-featured':'')+'" aria-labelledby="'+id+'-title" data-offer-state="'+(offer?'published':'on-request')+'"><div class="mentor-public-plan-head"><h3 id="'+id+'-title">'+pack+'</h3><strong class="mentor-plan-price">'+(offer?money(offer.price_usd_cents):loc('On request','A consultar','За запитом'))+'</strong>'+(!sharedRequest?'<small class="mentor-plan-terms" id="'+termsId+'">'+terms+'</small>':'')+'<p>'+description+'</p></div>'+feature('submit',loc('What to submit','Qué debes enviar','Що потрібно надіслати'),items.slice(0,1))+feature('receive',loc('What you will receive','Qué recibirás','Що ти отримаєш'),items.slice(1))+'<a class="btn '+(pack==='Deep'?'btn-red':'btn-outline')+'" href="'+linkFor(pack)+'" data-mentor-entry="'+pack+'" aria-describedby="'+termsId+'">'+loc('Choose '+pack,'Elegir '+pack,'Обрати '+pack)+'</a></article>';
 };
 const sharedTerms=sharedRequest?'<p class="mentor-public-shared-terms" id="mentor-shared-terms">'+icon('info',17)+'<span>'+requestTerms+'</span></p>':'';
 layout('<div class="mentor-public"><section class="mentor-public-hero">'+photo+'<div><p class="mentor-public-kicker">'+loc('Personal video review','Revisión personal de vídeo','Персональний розбір відео')+'</p><h1 data-no-i18n>'+editorial('mentorship','headline')+'</h1><p data-no-i18n>'+editorial('mentorship','intro')+'</p><a class="btn btn-red" href="#/mentorship#request">'+loc('Choose your package','Elige tu paquete','Обрати пакет')+'</a></div></section>'+
 '<section class="mentor-public-section" id="request"><h2>'+loc('Choose a review','Elige una revisión','Обери формат розбору')+'</h2><div class="mentor-public-plans">'+plan('Basic',[loc('One video link','Un enlace de vídeo','Одне відеопосилання'),loc('Personal written feedback','Comentarios escritos personales','Персональний письмовий відгук')],loc('Focused technique feedback and practical next steps.','Comentarios sobre técnica y próximos pasos.','Розбір техніки та практичні рекомендації.'))+plan('Deep',[loc('One video link and expanded questionnaire','Un enlace y cuestionario ampliado','Відеопосилання та розширена анкета'),loc('Detailed personal analysis','Análisis personal detallado','Детальний персональний аналіз'),loc('Priorities for your next practices','Prioridades para tus prácticas','Пріоритети для наступних тренувань')],loc('A detailed breakdown adapted to your experience and goals.','Análisis adaptado a tu experiencia y objetivos.','Детальний розбір з урахуванням досвіду та цілей.'))+sharedTerms+'</div></section>'+
 '<section class="mentor-public-section"><h2>'+loc('How it works','Cómo funciona','Як це працює')+'</h2><div class="mentor-public-steps">'+[[loc('Choose','Elige','Обери'),loc('Select Basic or Deep.','Selecciona Basic o Deep.','Обери Basic або Deep.')],[loc('Submit','Envía','Надішли'),loc('Share your video and goals, then confirm payment.','Comparte tu vídeo y objetivos, y confirma el pago.','Додай відео й цілі та підтвердь оплату.')],[loc('Review','Revisa','Отримай розбір'),loc('Svitlana reviews your video personally.','Svitlana revisa tu vídeo personalmente.','Світлана особисто розбирає відео.')],[loc('Practice','Practica','Практикуй'),loc('Read feedback in your account and practise.','Lee los comentarios y practica.','Прочитай відгук у кабінеті та практикуй.')]].map(([title,desc],i)=>'<div><span>'+String(i+1).padStart(2,'0')+'</span><div><h3>'+title+'</h3><p>'+desc+'</p></div></div>').join('')+'</div></section>'+
 (exampleMedia?'<section class="mentor-public-section"><h2>'+loc('Example review','Ejemplo de revisión','Приклад розбору')+'</h2>'+exampleMedia+'</section>':'')+
 '<section class="mentor-public-section"><div class="mentor-public-teacher">'+mediaPicture('mentorship_portrait','mentor-public-portrait',mediaFigure('portrait','mentor-public-portrait'))+'<div><h2>Svitlana Yurchak</h2><p>'+loc('Exotic pole artist, coach and creator of the Flexi Legs technique.','Artista y profesora de exotic pole, creadora de la técnica Flexi Legs.','Артистка exotic pole, тренерка та авторка техніки Flexi Legs.')+'</p><a href="#/about">'+loc('About Svitlana','Sobre Svitlana','Про Світлану')+'</a></div></div></section>'+
 reviewBlock+'<section class="mentor-public-section"><h2>'+loc('FAQ','Preguntas frecuentes','Поширені запитання')+'</h2>'+editableFaq('mentorship',[['Which video links work?','Use an HTTPS link from a video platform that lets Svitlana view the video. Check its sharing permissions first.'],['Can I upload a file directly?','Submit an accessible video link. Direct video file upload is not available.'],['When will I receive feedback?','Your response time and exact price are confirmed before payment.'],['Who can see my video?','Authorized school staff can view the submitted link. The hosting platform has its own sharing settings.'],['Where will I receive the review?','The written review appears in your personal account after Svitlana responds.']])+'</section></div>');
}
function authLayout(title,content){layout('<section class="auth-workspace auth-minimal"><div class="auth-workspace-main"><a href="#/" class="auth-back-link">'+icon('arrow-left',18)+'<span>'+esc(state.lang==='uk'?'До школи':t('Back to school','Volver a la escuela'))+'</span></a><h1>'+title+'</h1>'+content+'</div></section>')}
function authPage(register=false){
 if(loginDestination?.hash)rememberLoginReturn(loginDestination.hash);
 if(register&&state.registrationOpen!==true){
  authLayout((state.lang==='uk'?'Створи акаунт.':t('Create an account.','Crea una cuenta.')),'<div class="auth-panel"><p class="description" role="status">'+(state.registrationOpen===false?t('New accounts are temporarily unavailable. Please try again later or log in to your existing account.','Las cuentas nuevas no están disponibles temporalmente. Inténtalo más tarde o inicia sesión.'):t('We could not verify whether registration is available. Retry the check or log in to your existing account.','No pudimos verificar si el registro está disponible. Vuelve a comprobarlo o inicia sesión.'))+'</p>'+(state.registrationOpen===null?'<button type="button" class="btn btn-outline" data-route-retry>'+t('Retry checks','Volver a comprobar')+'</button>':'')+'<a class="btn btn-dark" href="#/login">'+t('LOG IN','INICIAR SESIÓN')+'</a></div>',t('YOUR PERSONAL LEARNING SPACE','TU ESPACIO DE APRENDIZAJE'),'muted-section');return;
 }
 const code=new URLSearchParams(location.hash.split('?')[1]||'').get('ref')||'';
 const destination=/^#\/study\/(\d+)$/.exec(loginDestination?.hash||'');
 const freeClass=destination&&state.lessons.find(item=>Number(item.id)===Number(destination[1])&&item.free&&item.playback_ready!==false);
 const buy=/^#\/checkout\?buy=(lesson|bundle):([1-9]\d*)$/.exec(loginDestination?.hash||''),selectedItem=buy&&(buy[1]==='lesson'?state.lessons:state.bundles).find(item=>Number(item.id)===Number(buy[2]));
 const mentorSelection=/^#\/account\?tab=reviews&package=(Basic|Deep)$/.exec(loginDestination?.hash||'');
 const selectedPlan=resolveCoursePlan(loginDestination);
 const continuation=selectedPlan?'<div class="notice auth-continuation"><strong>'+t('Your selected program','Tu programa seleccionado')+'</strong><p>'+esc(selectedPlan.course.title)+' · '+(selectedPlan.plan==='guru'?'Guru':'Independent')+' · '+money(selectedPlan.price)+' USD</p><small>'+t('Sign in to return to this plan. No purchase is submitted automatically.','Inicia sesión para volver a este plan. No se envía ninguna compra automáticamente.')+'</small></div>':mentorSelection?'<div class="notice auth-continuation"><strong>'+t('Your selected mentorship','Tu mentoría seleccionada')+'</strong><p>'+esc(mentorSelection[1])+'</p></div>':selectedItem?'<div class="notice auth-continuation"><strong>'+t('Your selected class','Tu clase seleccionada')+'</strong><p>'+esc(selectedItem.title)+'</p><small>'+t('Sign in or create an account to continue to checkout.','Inicia sesión o crea una cuenta para continuar al pago.')+'</small></div>':freeClass?'<div class="notice auth-continuation"><strong>'+t('Your free lesson is ready','Tu clase gratuita está lista')+'</strong><p>'+esc(freeClass.title)+'</p><small>'+t('Create an account or sign in to continue directly to the lesson. No payment required.','Crea una cuenta o inicia sesión para continuar directamente a la clase. No necesitas pagar.')+'</small></div>':'';
 const verifyEmail=register&&state.emailDelivery===true&&state.emailVerificationRequired===true;
 authLayout(register?(state.lang==='uk'?'Створи акаунт.':t('Create an account.','Crea una cuenta.')):(state.lang==='uk'?'З поверненням.':t('Welcome back.','Bienvenida.')),'<div class="auth-panel"><p class="auth-intro">'+(register?(state.lang==='uk'?'Створи свій особистий простір для навчання.':t('Create your personal learning space.','Crea tu espacio de aprendizaje.')):(state.lang==='uk'?'Увійди, щоб продовжити навчання.':t('Log in to continue your learning.','Inicia sesión para continuar aprendiendo.')))+'</p>'+continuation+'<form class="form" id="authForm"><input type="hidden" name="mode" value="'+(register?'register':'login')+'">'+(register?'<label>'+t('Full name','Nombre completo')+'<input class="field" required name="name" maxlength="80" autocomplete="name"></label>':'')+'<div class="auth-email-field"><label for="authEmail">'+t('Email','Correo electrónico')+'</label><input class="field" id="authEmail" required name="email" '+(register?'type="email"':'type="text" inputmode="email"')+' maxlength="254" autocomplete="username" autocapitalize="none" spellcheck="false"'+(verifyEmail?' aria-describedby="authEmailHint"':'')+'>'+(verifyEmail?'<small class="auth-field-hint" id="authEmailHint">'+t('We’ll send a confirmation link to this address.','Enviaremos un enlace de confirmación a esta dirección.')+'</small>':'')+'</div><div class="auth-password-field"><label class="auth-password-label" for="authPassword">'+t('Password','Contraseña')+'</label><span class="auth-password-wrap"><input class="field" id="authPassword" required type="password" name="password" minlength="'+(register?12:1)+'" maxlength="128" autocomplete="'+(register?'new-password':'current-password')+'"'+(register?' aria-describedby="authPasswordHint"':'')+'><button type="button" class="auth-password-toggle" aria-label="'+esc(t('Show password','Mostrar contraseña'))+'" aria-pressed="false">'+icon('eye',20)+'</button></span>'+(register?'<small class="auth-field-hint auth-password-hint" id="authPasswordHint">'+t('Use at least 12 characters.','Usa al menos 12 caracteres.')+'</small>':'<a class="auth-password-recovery" href="#/forgot-password">'+t('Forgot password?','¿Olvidaste tu contraseña?')+'</a>')+'</div>'+(register?(state.features?.referrals?'<label>'+t('Invitation code (optional)','Código de invitación (opcional)')+'<input class="field" name="referral_code" maxlength="28" value="'+esc(code)+'" autocomplete="off"></label>':''):'<details class="auth-otp-disclosure"><summary><span>'+t('Authenticator or recovery code (if enabled)','Código de autenticador o recuperación (si está activado)')+'</span>'+icon('chevron-down',16)+'</summary><label><span class="sr-only">'+t('Authenticator or recovery code (if enabled)','Código de autenticador o recuperación (si está activado)')+'</span><input class="field" name="otp" maxlength="30" autocomplete="one-time-code" placeholder="'+t('Optional','Opcional')+'"></label></details>')+''+(register&&typeof state.documents?.terms?.[editorialLang()]==='string'&&state.documents.terms[editorialLang()].trim()?'<label class="auth-terms"><input type="checkbox" required name="terms_accepted" value="yes"><span>'+t('I agree to the ','Acepto las ')+'<a href="#/policy/terms" target="_blank" rel="noopener">'+t('Terms of service','Condiciones')+'</a></span></label>':'')+'<p class="auth-form-error" role="alert" hidden></p><button class="btn btn-red" type="submit">'+(register?t('Create account','Crear cuenta'):t('LOG IN','INICIAR SESIÓN'))+'</button><p class="description">'+(register?t('Already have an account?','¿Ya tienes cuenta?')+' <a href="#/login">'+t('Log in','Iniciar sesión')+'</a>':t('New to the school?','¿Nueva en la escuela?')+' <a href="#/register">'+t('Create an account','Crear cuenta')+'</a>')+'</p></form></div>',t('YOUR PERSONAL LEARNING SPACE','TU ESPACIO DE APRENDIZAJE'),'muted-section');
 const form=$('#authForm'),password=form.elements.password,toggle=form.querySelector('.auth-password-toggle');
 toggle.addEventListener('click',()=>{const show=password.type==='password';password.type=show?'text':'password';toggle.innerHTML=icon(show?'eye-off':'eye',20);toggle.setAttribute('aria-pressed',String(show));toggle.setAttribute('aria-label',show?t('Hide password','Ocultar contraseña'):t('Show password','Mostrar contraseña'))});
 form.addEventListener('input',()=>{const error=form.querySelector('.auth-form-error');error.hidden=true;error.textContent=''});
}
function forgotPasswordPage(){
 authLayout((state.lang==='uk'?'Відновлення пароля.':t('Reset your password.','Restablece tu contraseña.')),'<div class="auth-panel"><p class="description">'+(state.emailDelivery===false?t('Password reset by email is temporarily unavailable. Please contact the school for account assistance.','El restablecimiento por correo no está disponible temporalmente. Contacta con la escuela.'):state.emailDelivery===true?t('Enter your account email. If the address is registered, we will send a secure reset link. The link expires in 30 minutes.','Introduce tu correo. Si está registrado, enviaremos un enlace seguro que caduca en 30 minutos.'):t('We could not verify password-reset availability. Retry the check before requesting a link.','No pudimos verificar la disponibilidad del restablecimiento. Vuelve a comprobarlo antes de solicitar un enlace.'))+'</p><form id="forgotPasswordForm" class="form"><label>'+t('Email address','Correo electrónico')+'<input class="field" type="email" name="email" autocomplete="email" autocapitalize="none" spellcheck="false" required></label><p class="auth-form-error" role="alert" hidden></p><p class="auth-recovery-status" role="status" hidden></p><button type="submit" class="btn btn-red" '+(state.emailDelivery!==true?'disabled':'')+'>'+t('SEND RESET LINK','ENVIAR ENLACE')+'</button>'+(state.emailDelivery===null?'<button type="button" class="btn btn-outline" data-route-retry>'+t('Retry checks','Volver a comprobar')+'</button>':'')+'<a href="#/login">'+t('Back to login','Volver al inicio de sesión')+'</a></form></div>',t('ACCOUNT RECOVERY','RECUPERACIÓN DE CUENTA'),'muted-section');
}
function resetPasswordPage(token){
 if(!/^[a-f0-9]{64}$/.test(token))return authLayout('INVALID RESET LINK','<p>This password reset link is invalid.</p>'+btn('REQUEST A NEW LINK','forgot-password'));
 const resetField=(id,name,label,show,hide)=>'<div class="auth-password-field"><label class="auth-password-label" for="'+id+'">'+esc(label)+'</label><span class="auth-password-wrap"><input class="field" id="'+id+'" type="password" name="'+name+'" autocomplete="new-password" minlength="12" maxlength="128" required><button type="button" class="auth-password-toggle" aria-pressed="false" aria-controls="'+id+'" aria-label="'+esc(show)+'" data-password-show-label="'+esc(show)+'" data-password-hide-label="'+esc(hide)+'">'+icon('eye',20)+'</button></span></div>';
 authLayout((state.lang==='uk'?'Новий пароль.':t('Choose a new password.','Elige una contraseña nueva.')),'<div class="auth-panel"><form id="resetPasswordForm" class="form">'+resetField('resetPassword','password',t('New password (at least 12 characters)','Contraseña nueva (al menos 12 caracteres)'),t('Show new password','Mostrar contraseña nueva'),t('Hide new password','Ocultar contraseña nueva'))+resetField('resetConfirmPassword','confirm_password',t('Confirm new password','Confirmar contraseña nueva'),t('Show confirmation password','Mostrar contraseña de confirmación'),t('Hide confirmation password','Ocultar contraseña de confirmación'))+'<p class="auth-form-error" role="alert" hidden></p><button type="submit" class="btn btn-red">'+t('RESET PASSWORD','RESTABLECER CONTRASEÑA')+'</button><a href="#/login">'+t('Back to login','Volver al inicio de sesión')+'</a></form></div>',t('SECURE ACCOUNT RECOVERY','RECUPERACIÓN SEGURA DE CUENTA'),'muted-section');
 const resetForm=$('#resetPasswordForm');
 for(const toggle of resetForm.querySelectorAll('.auth-password-toggle')){
  const password=toggle.closest('.auth-password-wrap').querySelector('input');
  toggle.addEventListener('click',()=>{const show=password.type==='password';password.type=show?'text':'password';toggle.innerHTML=icon(show?'eye-off':'eye',20);toggle.setAttribute('aria-pressed',String(show));toggle.setAttribute('aria-label',show?toggle.dataset.passwordHideLabel:toggle.dataset.passwordShowLabel)});
 }
 resetForm.addEventListener('input',()=>{const error=resetForm.querySelector('.auth-form-error');error.hidden=true;error.textContent=''});
}
const verificationRequests=new Map();
async function verifyEmailPage(token,isCurrent=()=>true){
 const expectedHash=location.hash,current=()=>isCurrent()&&location.hash===expectedHash;
 if(!/^[a-f0-9]{64}$/.test(token))return layout(section('INVALID VERIFICATION LINK','<p>The link is invalid.</p>'+btn('MY ACCOUNT','account')));
 layout(skeletonMarkup('status',t('Checking your confirmation link…','Comprobando tu enlace de confirmación…')));
 try{
  let request=verificationRequests.get(token);
  if(!request){request=authApi('/auth/verify-email',{token});verificationRequests.set(token,request)}
  const r=await request;
  if(!current())return;
  if(r?.ok!==true||typeof r.message!=='string')throw Error(t('The confirmation result could not be verified.','No se pudo comprobar el resultado de confirmación.'));
  const demo=featuredFreeLesson(state.lessons);
  const destination=state.user?.role==='student'?'study':'lesson';
  const selected=verificationReturn(state.user);
  if(selected&&state.user?.role==='student')clearVerificationReturn(state.user);
  const next=selected?'<a class="btn btn-dark" href="'+esc(selected)+'">'+t('Continue to your selected class','Continúa con tu clase seleccionada')+'</a> ':demo?'<a class="btn btn-dark" href="#/'+destination+'/'+Number(demo.id)+'">'+t('Continue to your free lesson','Continúa con tu clase gratuita')+'</a> ':'';
  layout(section(t('EMAIL CONFIRMED','CORREO CONFIRMADO'),'<p class="description">'+esc(r.message)+' '+t('You can access free lessons and, once payments are available, purchase courses and request mentorship.','Puedes acceder a clases gratuitas y, cuando estén disponibles los pagos, comprar cursos y solicitar mentoría.')+'</p>'+next+btn('GO TO MY ACCOUNT','account'),'WELCOME TO LEGWORK','muted-section'));
 }catch(e){if(!current())return;layout(section(t('Verification unavailable','Confirmación no disponible'),'<p class="description">'+esc(e.message)+'</p>'+(state.user?.role==='student'?verificationControls(false)+btn('MY ACCOUNT','account'):'<p>'+t('Log in to check your own account confirmation status.','Inicia sesión para comprobar el estado de confirmación de tu cuenta.')+'</p>'+btn('LOG IN','login')),'EMAIL CONFIRMATION','muted-section'))}
}

function unsubscribePage(token){
 if(!/^[a-f0-9]{64}$/.test(token))return layout(section('INVALID UNSUBSCRIBE LINK','<p>This email preference link is invalid.</p>'+btn('Back to school',''),'EMAIL PREFERENCES','muted-section'));
 layout(section('EMAIL PREFERENCES','<div class="auth-panel"><p>Unsubscribe from the mailing list connected to this link. This does not delete your course account or purchases.</p><form class="form" id="unsubscribeForm"><input type="hidden" name="token" value="'+esc(token)+'"><button type="submit" class="btn btn-red">Unsubscribe</button></form></div>','YOUR CHOICE','muted-section'));
}
// Shared native controls for student sheets and filtered list states.
// Labels are already escaped by the renderer; markers/IDs/classes are fixed UI literals.
function studentDialogClose(escapedLabel,marker){
 return '<button type="button" class="student-explore-icon" '+marker+' aria-label="'+escapedLabel+'" title="'+escapedLabel+'">'+icon('x',22)+'</button>';
}
function studentFilterEmpty(escapedMessage,{className='',id='',announce=false}={}){
 return '<p'+(id?' id="'+id+'"':'')+' class="'+(className?className+' ':'')+'student-filter-empty"'+(announce?' role="status"':'')+' hidden>'+escapedMessage+'</p>';
}
function purchaseState(o,attempts,config,ledgerAvailable){
 const related=attempts.filter(a=>Array.isArray(a.order_ids)&&a.order_ids.map(Number).includes(Number(o.id)));
 const active=related.find(a=>a.status==='review_required')||related.find(a=>a.status==='pending'),confirmed=related.find(a=>a.status==='approved');
 const paid=['approved','paid'].includes(o.status),pending=o.status==='pending';
 const blocked=!!active||!!confirmed||!ledgerAvailable;
 return {category:paid?'paid':pending?'pending':['cancelled','refunded','failed'].includes(o.status)?'cancelled':'other',active,confirmed,related,paid,pending,canPay:pending&&!blocked&&config?.enabled===true&&Number.isSafeInteger(o.amount)&&o.amount>0,canCancel:pending&&!blocked,canResume:pending&&ledgerAvailable&&config?.enabled===true&&!confirmed&&active?.status==='pending'&&active.order_epoch>0&&Date.now()/1000-active.order_epoch<(active.provider==='stripe'?79200:86400)};
}
const matchesPurchaseTab=(key,category)=>key==='all'||category===key||key==='cancelled'&&category==='other';
function studentPurchasesMarkup(d,courseNames,model,attempts,config,ledgerAvailable){
 const loc=(en,es,uk)=>esc(state.lang==='uk'?uk:state.lang==='es'?es:en);
 const paymentReview=commerceReview('payment');
 const records=(d.orders||[]).map(o=>({o,p:purchaseState(o,attempts,config,ledgerAvailable)})).sort((a,b)=>Number(b.p.pending)-Number(a.p.pending)||Number(b.o.id)-Number(a.o.id));
 const tabs=[['all',loc('All','Todos','Усі')],['pending',loc('Pending','Pendientes','Очікують')],['paid',loc('Paid','Pagados','Оплачені')],['cancelled',loc('Other','Otros','Інші'),loc('Cancelled / refunded / failed / unknown status','Cancelados / reembolsados / fallidos / estado desconocido','Скасовані / повернені / невдалі / невідомий статус')]];
 const countFor=key=>records.filter(x=>matchesPurchaseTab(key,x.p.category)).length;
 const dateLabel=value=>{
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}(?:$|[T ])/.test(value))return '';
  const date=value.slice(0,10),timestamp=Date.parse(date+'T00:00:00Z');
  if(!Number.isFinite(timestamp)||new Date(timestamp).toISOString().slice(0,10)!==date)return '';
  return esc(new Intl.DateTimeFormat(state.lang==='uk'?'uk-UA':state.lang==='es'?'es-ES':'en-US',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(timestamp));
 };
 const describe=o=>{
  const id=Number(o.item_id),lesson=state.lessons.find(l=>Number(l.id)===id)||d.archived_lessons?.find(l=>Number(l.id)===id),bundle=state.bundles.find(b=>Number(b.id)===id),mentor=d.mentorships.find(m=>Number(m.order_id)===Number(o.id)||Number(m.id)===id);
  const kind=o.kind,title=kind==='course'?courseNames.get(id):kind==='lesson'?lesson?.title:kind==='bundle'?bundle?.title:kind==='mentorship'&&mentor?mentor.package+' '+loc('mentorship','mentoría','менторство'):'';
  const type=kind==='course'?(o.plan==='guru'?'Guru':'Independent')+' '+loc('program','programa','програма'):kind==='lesson'?loc('Video class','Videoclase','Відеоурок'):kind==='bundle'?loc('Bundle','Paquete','Комплект'):kind==='mentorship'?loc('Mentorship','Mentoría','Менторство'):loc('Purchase','Compra','Покупка');
  const accessible=model.purchased||[],ownedLesson=kind==='lesson'?accessible.find(l=>Number(l.id)===id&&l.playback_ready!==false):null;
  const target=kind==='mentorship'?'#/account?tab=reviews':ownedLesson?'#/study/'+id:'#/account?tab=lessons';
  return {title:title||type,type,target,canReviewMentorship:kind==='mentorship'&&!!mentor,canOpenLesson:!!ownedLesson,openLabel:kind==='mentorship'?loc('View mentorship','Ver mentoría','Переглянути менторство'):ownedLesson?loc('Open lesson','Abrir clase','Відкрити урок'):kind==='course'?loc('Open my program','Abrir mi programa','Відкрити програму'):loc('Open my library','Abrir biblioteca','Відкрити бібліотеку')};
 };
 const status=(o,p)=>p.pending?(p.confirmed||p.active?.status==='review_required'?loc('Payment under review','Pago en revisión','Оплата на перевірці'):p.active?loc('Payment pending','Pago pendiente','Оплата обробляється'):!ledgerAvailable?loc('Status unavailable','Estado no disponible','Статус недоступний'):loc('Awaiting payment','Pendiente de pago','Очікує оплати')):p.category==='other'?loc('Unknown status','Estado desconocido','Невідомий статус'):({approved:loc('Paid','Pagado','Оплачено'),paid:loc('Paid','Pagado','Оплачено'),cancelled:loc('Cancelled','Cancelado','Скасовано'),refunded:loc('Refunded','Reembolsado','Повернено'),failed:loc('Failed','Fallido','Не вдалося')})[o.status];
 const pay=(o,p)=>paymentReview?'':p.canPay?'<button type="button" class="btn btn-red purchase-pay" data-pay-single="'+Number(o.id)+'">'+loc('Pay now','Pagar ahora','Оплатити')+'</button>':p.canResume?'<button type="button" class="btn btn-red purchase-pay" data-resume-payment="'+Number(p.active.id)+'">'+loc('Continue payment','Continuar pago','Продовжити оплату')+(p.active.order_ids.length>1?' · '+money(p.active.usd_cents):'')+'</button>':'';
 const hasAmount=o=>Number.isSafeInteger(o.amount)&&o.amount>=0;
 const amount=o=>hasAmount(o)?esc(money(o.amount)):'—';
 const guidance=(o,p)=>p.pending?(p.confirmed||p.active?.status==='review_required'?loc('Do not pay again until the school resolves this payment.','No vuelvas a pagar hasta que la escuela resuelva el pago.','Не сплачуйте повторно до з’ясування статусу школою.'):p.active&&!p.canResume?loc('Check payment status before paying again.','Consulta el estado antes de volver a pagar.','Перевірте статус перед повторною оплатою.'):!ledgerAvailable?loc('Refresh before paying.','Actualiza antes de pagar.','Оновіть сторінку перед оплатою.'):!config?.enabled?loc('Online payment is currently unavailable.','El pago online no está disponible.','Онлайн-оплата наразі недоступна.'):''):'';
 const statusMarkup=(o,p)=>'<span class="purchase-status '+p.category+'">'+(p.pending?icon('clock',15):p.paid?icon('check',15):'')+status(o,p)+'</span>';
 const row=({o,p})=>{
  const x=describe(o),date=dateLabel(o.created_at),meta=x.type+(date?' · '+date:'');
  const body=p.pending?'<div class="purchase-order-top">'+statusMarkup(o,p)+'<strong class="purchase-price">'+amount(o)+'</strong></div><div class="purchase-copy"><strong>'+esc(x.title)+'</strong><small>'+meta+'</small></div>'+(guidance(o,p)?'<p class="purchase-row-guidance">'+icon('info',15)+'<span>'+guidance(o,p)+'</span></p>':'')+'<button type="button" class="purchase-open purchase-pending-open" data-no-action-icon data-purchase-open="'+Number(o.id)+'" aria-label="'+loc('Order details','Detalles del pedido','Деталі замовлення')+' · '+esc(x.title)+'"><span>'+loc('Order details','Detalles del pedido','Деталі замовлення')+'</span>'+icon('arrow-right',18)+'</button>'+pay(o,p):'<button type="button" class="purchase-open purchase-history-open" data-no-action-icon data-purchase-open="'+Number(o.id)+'"><span class="purchase-copy"><small>'+(date?date+' · ':'')+x.type+'</small><strong>'+esc(x.title)+'</strong></span><span class="purchase-history-amount"><strong class="purchase-price">'+amount(o)+'</strong>'+statusMarkup(o,p)+'</span>'+icon('chevron-right',18)+'</button>'+(p.paid&&x.canOpenLesson?'<a class="purchase-quick-open" href="'+x.target+'" data-no-action-icon>'+icon('play',15)+x.openLabel+'</a>':'');
  return '<article class="purchase-row'+(p.pending?' is-pending':'')+'" data-purchase-category="'+p.category+'">'+body+'</article>';
 };
 const group=(items,key,title)=>items.length?'<section class="purchase-ledger-group" data-purchase-group="'+key+'"><h3>'+title+' <small data-purchase-group-count>'+items.length+'</small></h3><div class="purchase-group-rows">'+items.map(row).join('')+'</div></section>':'';
 const detail=({o,p})=>{const x=describe(o),date=dateLabel(o.created_at);
 const priceRow=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>';
 return '<div class="purchase-sheet-body" data-purchase-detail="'+Number(o.id)+'" hidden><div class="purchase-total"><div><small>'+loc('Order amount','Importe del pedido','Сума замовлення')+'</small><b>'+amount(o)+(hasAmount(o)?' <small>USD</small>':'')+'</b></div>'+statusMarkup(o,p)+'</div><div class="purchase-detail-product"><h3>'+esc(x.title)+'</h3><small>'+x.type+'</small></div><dl class="purchase-detail-totals">'+priceRow(loc('Order','Pedido','Замовлення'),'#'+Number(o.id))+priceRow(loc('Order date','Fecha de pedido','Дата замовлення'),date||'—')+'</dl>'+(guidance(o,p)?'<p class="description">'+guidance(o,p)+'</p>':'')+pay(o,p)+(p.paid?'<a class="btn btn-dark purchase-pay" href="'+x.target+'">'+x.openLabel+'</a>':'')+(p.pending&&x.canReviewMentorship?'<a class="btn btn-outline purchase-pay" href="'+x.target+'">'+x.openLabel+'</a>':'')+(p.canCancel&&o.kind!=='mentorship'?'<button type="button" class="purchase-cancel" data-cancel-order="'+Number(o.id)+'">'+loc('Cancel request','Cancelar solicitud','Скасувати запит')+'</button>':'')+(p.related.length?'<details class="purchase-attempts"><summary>'+loc('Payment details','Detalles de pago','Деталі оплати')+'</summary>'+paymentHistoryMarkup(p.related,{...config,enabled:false},schoolPublicLinks())+'</details>':'')+'</div>'};
 return '<section class="student-purchases" id="studentPurchases"><div class="student-explore-heading"><h2>'+loc('Purchases','Compras','Покупки')+'</h2></div>'+(paymentReview?'<div class="notice" role="alert"><p>'+loc('We could not confirm a previous payment request. Review the current payment statuses before trying again.','No pudimos confirmar una solicitud de pago anterior. Revisa los estados actuales antes de volver a intentarlo.','Не вдалося підтвердити попередній платіжний запит. Перевірте поточні статуси перед повторною спробою.')+'</p>'+(ledgerAvailable&&Array.isArray(attempts)&&Array.isArray(d.orders)?'<button type="button" class="btn btn-outline btn-small" data-acknowledge-payment-review>'+loc('I reviewed the statuses','He revisado los estados','Статуси перевірено')+'</button>':'')+'</div>':'')+(records.length?'<nav class="purchase-tabs" aria-label="'+loc('Purchase status','Estado de compra','Статус покупки')+'">'+tabs.map(([key,label,full])=>'<button type="button" data-no-action-icon data-purchase-tab="'+key+'" aria-pressed="'+(key==='all')+'" aria-label="'+label+(full?' · '+full:'')+' · '+countFor(key)+'"><span>'+label+'</span> <small>'+countFor(key)+'</small></button>').join('')+'</nav><div class="purchase-list">'+group(records.filter(x=>x.p.pending),'pending',loc('Pending','Pendientes','Очікують'))+group(records.filter(x=>!x.p.pending),'history',loc('Purchase history','Historial de compras','Історія покупок'))+'</div>'+studentFilterEmpty(loc('No purchases in this view.','No hay compras en esta vista.','У цьому розділі немає покупок.'),{className:'purchase-empty description',announce:true})+'<dialog class="purchase-detail-sheet" id="purchaseDetailSheet" aria-label="'+loc('Purchase details','Detalles de compra','Деталі покупки')+'"><div class="purchase-grip"></div><header><h2>'+loc('Purchase details','Detalles de compra','Деталі покупки')+'</h2>'+studentDialogClose(loc('Close','Cerrar','Закрити'),'data-purchase-close')+'</header>'+records.map(detail).join('')+'</dialog>' +(!paymentReview&&ledgerAvailable&&config?.enabled&&records.filter(x=>x.p.canPay).length>1?'<details class="purchase-batch"><summary>'+loc('Pay multiple orders','Pagar varios pedidos','Оплатити кілька замовлень')+'</summary>'+orderSelectionMarkup(records.filter(x=>x.p.canPay).map(x=>x.o),config,attempts,o=>describe(o).title)+'</details>':''):'<div class="purchase-first"><span>'+icon('shopping-bag',32)+'</span><h3>'+loc('No purchases yet','Aún no hay compras','Поки немає покупок')+'</h3><a class="btn btn-dark" href="#/account?tab=explore">'+loc('Explore classes','Explorar clases','Переглянути уроки')+'</a></div>')+'</section>';
}
function bindStudentPurchases(root){
 if(!root)return;
 const dialog=root.querySelector('#purchaseDetailSheet');let trigger;
 root.addEventListener('click',event=>{const b=event.target.closest('button');if(!b)return;if(b.dataset.purchaseTab){let count=0;root.querySelectorAll('[data-purchase-tab]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));root.querySelectorAll('[data-purchase-category]').forEach(x=>{x.hidden=!matchesPurchaseTab(b.dataset.purchaseTab,x.dataset.purchaseCategory);if(!x.hidden)count++});root.querySelectorAll('[data-purchase-group]').forEach(group=>{const n=group.querySelectorAll('[data-purchase-category]:not([hidden])').length;group.hidden=!n;group.querySelector('[data-purchase-group-count]').textContent=String(n)});root.querySelector('.purchase-empty').hidden=count>0}
 if(b.dataset.purchaseOpen&&dialog){trigger=b;dialog.querySelectorAll('[data-purchase-detail]').forEach(x=>{x.hidden=x.dataset.purchaseDetail!==b.dataset.purchaseOpen;if(!x.hidden)x.scrollTop=0});dialog.showModal()}
 if(b.hasAttribute('data-purchase-close')&&!paymentRequestPending)dialog?.close()});
 dialog?.addEventListener('cancel',event=>{if(paymentRequestPending)event.preventDefault()});dialog?.addEventListener('close',()=>trigger?.focus({preventScroll:true}));
}
function mentorshipRecommendations(m){
 if(!Array.isArray(m.recommendations)||m.status!=='answered')return '';
 const items=m.recommendations.flatMap(ref=>{const product=(ref.kind==='bundle'?state.bundles:state.lessons).find(item=>Number(item.id)===Number(ref.id));return product?[{...ref,product}]:[]});
 if(!items.length)return '';
 return '<section class="mentor-recommended"><h4>'+t('Recommended for your next practice','Recomendaciones para tu próxima práctica')+'</h4><div class="mentor-recommended-list">'+items.map(({kind,product})=>'<a class="mentor-recommended-item" href="#/'+(kind==='bundle'?'bundle':'lesson')+'/'+Number(product.id)+'"><span class="mentor-recommended-art">'+(kind==='bundle'?bundleArtwork(product):product.cover_url?'<img src="'+esc(product.cover_url)+'" alt="" loading="lazy" decoding="async">':'<span aria-hidden="true">'+icon('play',18)+'</span>')+'</span><span><strong>'+esc(product.title)+'</strong><small>'+(kind==='bundle'?t('Bundle','Paquete'):t('Class','Clase'))+' · '+(product.free?t('Free','Gratis'):money(product.price))+'</small></span><span aria-hidden="true">↗</span></a>').join('')+'</div></section>';
}
function studentMentorshipCard(m){
 const loc=(en,es,uk)=>esc(state.lang==='uk'?uk:state.lang==='es'?es:en);
 const finished=['answered','reviewed'].includes(m.status),cancelled=m.status==='cancelled',paid=m.status==='paid',awaiting=m.status==='awaiting_payment',orderId=Number(m.order_id),paymentReady=awaiting&&Number.isSafeInteger(orderId)&&orderId>0&&m.order_status==='pending';
 const statuses={awaiting_payment:paymentReady?loc('Awaiting payment','Pendiente de pago','Очікує оплати'):loc('Waiting for school confirmation','Esperando confirmación de la escuela','Очікує підтвердження школою'),paid:loc('In review','En revisión','На розгляді'),answered:loc('Feedback ready','Comentarios disponibles','Відгук готовий'),reviewed:loc('Feedback ready','Comentarios disponibles','Відгук готовий'),cancelled:loc('Cancelled','Cancelada','Скасовано')};
 const stage=finished?3:paid?2:awaiting?1:null,steps=[loc('Submitted','Enviada','Надіслано'),awaiting&&!paymentReady?loc('School confirmation','Confirmación de la escuela','Підтвердження школи'):loc('Payment','Pago','Оплата'),loc('Review','Revisión','Розбір'),loc('Feedback','Comentarios','Відгук')];
 const track=cancelled||stage===null?'':'<div class="mentor-progress-track">'+steps.map((label,i)=>'<div class="mentor-progress-step'+(i<stage||finished?' is-done':i===stage?' is-current':'')+'"'+(i===stage?' aria-current="step"':'')+'><span>'+icon(i<stage||finished?'check':i===stage?'clock':'circle',14)+'</span><small>'+label+'</small></div>').join('')+'</div>';
 const date=String(m.created_at||'').slice(0,10),title=String(m.goals||'').trim().split('\n')[0].slice(0,85)||loc('Personal video review','Revisión personal de vídeo','Персональний розбір відео');
 const days=Number(m.turnaround_business_days),quoted=Number.isSafeInteger(orderId)&&orderId>0&&Number.isSafeInteger(m.quoted_price_cents)&&m.quoted_price_cents>=0;
 const turnaround=Number.isSafeInteger(days)&&days>0?esc(days)+' '+loc('business days after payment confirmation','días hábiles tras confirmar el pago','робочих днів після підтвердження оплати'):'';
 const quote=quoted?money(m.quoted_price_cents)+' USD'+(turnaround?' · '+turnaround:''):loc('Price and response time to be confirmed by the school','Precio y plazo por confirmar','Ціну й термін підтвердить школа');
 const next=awaiting?(paymentReady?(quoted?quote:loc('Open Purchases to review your request details.','Abre Compras para revisar los detalles de tu solicitud.','Перейдіть до покупок, щоб перевірити деталі запиту.')):loc('The school will confirm the quote and response time.','La escuela confirmará el precio y el plazo.','Школа підтвердить ціну та термін.')):paid&&turnaround?turnaround:'';
 let link='';try{const url=new URL(m.video_url);if(url.protocol==='https:'&&!url.username&&!url.password)link='<a class="mentor-detail-link" href="'+esc(url.href)+'" target="_blank" rel="noopener noreferrer">'+icon('play',18)+loc('Your video','Tu vídeo','Ваше відео')+icon('external-link',16)+'</a>'}catch{}
 return '<details class="mentor-request-card" data-mentor-status="'+(finished||cancelled?'completed':'active')+'" data-mentor-request-id="'+Number(m.id)+'"><summary><div class="mentor-request-top"><small>'+esc(m.package)+' · #'+Number(m.id)+'</small><span class="mentor-state '+(finished?'is-ready':paid?'is-review':'')+'">'+(statuses[m.status]||esc(m.status))+'</span></div><div class="mentor-request-row"><span class="mentor-video-thumb">'+icon('play',22)+'</span><span class="mentor-request-copy"><strong>'+esc(title)+'</strong>'+(date?'<small>'+loc('Submitted on','Enviada el','Надіслано')+' '+esc(date)+'</small>':'')+'</span>'+icon('chevron-down',18)+'</div>'+track+(next?'<p class="meta mentor-next-action">'+next+'</p>':'')+'</summary><div class="mentor-request-detail">'+(!next||finished||cancelled?'<p class="meta">'+quote+'</p>':'')+link+(m.goals?'<p class="mentor-goals">'+esc(m.goals)+'</p>':'')+(paymentReady?'<a class="btn btn-red mentor-pay" href="#/account?tab=orders">'+loc('Continue to payment','Continuar al pago','Перейти до оплати')+'</a>':'')+(awaiting?'<button type="button" class="mentor-cancel" data-cancel-mentorship="'+Number(m.id)+'">'+loc('Cancel request','Cancelar solicitud','Скасувати запит')+'</button>':'')+(finished&&m.feedback?'<div class="student-mentor-response"><h4>'+loc('Feedback from Svitlana','Comentarios de Svitlana','Відгук від Світлани')+'</h4><p>'+esc(m.feedback)+'</p></div>':'')+mentorshipRecommendations(m)+'</div></details>';
}
function studentMentorshipMarkup(requests,offers,preview=false){
 const loc=(en,es,uk)=>esc(state.lang==='uk'?uk:state.lang==='es'?es:en);
 const title=loc('New mentorship','Nueva mentoría','Нове менторство'),list=Array.isArray(requests)?requests:[],active=list.some(m=>!['answered','reviewed','cancelled'].includes(m.status));
 const available=['Basic','Deep'].map(pack=>({pack,offer:(offers||[]).find(o=>o.package===pack&&o.published)}));
 const plans=available.map(({pack,offer},i)=>'<label class="mentor-package-option"><input type="radio" name="package" value="'+pack+'" '+(!i?'checked':'')+'><span><strong>'+pack+'</strong><small>'+(pack==='Basic'?loc('Personal written feedback on your technique','Comentarios escritos sobre tu técnica','Персональний письмовий розбір техніки'):loc('Detailed analysis and personalised recommendations','Análisis detallado y recomendaciones','Детальний аналіз та персональні рекомендації'))+'</small><small class="mentor-plan-price">'+(offer?money(offer.price_usd_cents)+' USD · '+esc(offer.turnaround_business_days)+' '+loc('business days after payment','días hábiles tras el pago','робочих днів після оплати'):loc('Price and response time confirmed by school','Precio y plazo por confirmar','Ціну й термін підтвердить школа'))+'</small></span></label>').join('');
 const form='<form id="studentMentorshipForm" class="mentor-new-form"><fieldset><legend>'+loc('Choose your feedback','Elige tus comentarios','Оберіть формат розбору')+'</legend>'+plans+'</fieldset><label>'+loc('Your practice video','Tu vídeo de práctica','Ваше відео практики')+'<input class="field" type="url" name="video_url" required maxlength="1000" placeholder="https://" autocomplete="url" aria-describedby="mentorVideoHint mentorFormError"></label><small id="mentorVideoHint">'+loc('Use an HTTPS video link your mentor can access.','Usa un enlace HTTPS que tu mentora pueda abrir.','Використовуйте HTTPS-посилання, доступне викладачці.')+'</small><label>'+loc('What would you like to improve?','¿Qué quieres mejorar?','Що хочете покращити?')+'<textarea class="field" name="goals" rows="3" maxlength="1500"></textarea></label><div class="mentor-deep-fields" hidden><label>'+loc('Your dance experience','Tu experiencia','Ваш досвід')+'<textarea class="field" name="experience" rows="2" maxlength="500"></textarea></label><label>'+loc('Training frequency','Frecuencia de entrenamiento','Частота тренувань')+'<select class="field" name="training_frequency"><option value="">—</option><option value="Once a week">'+loc('Once a week','Una vez por semana','Раз на тиждень')+'</option><option value="2–3 times a week">'+loc('2–3 times a week','2–3 veces por semana','2–3 рази на тиждень')+'</option><option value="4+ times a week">'+loc('4+ times a week','4+ veces por semana','4+ рази на тиждень')+'</option></select></label><label>'+loc('Do you teach?','¿Enseñas?','Ви викладаєте?')+'<select class="field" name="teaching"><option value="">—</option><option value="No">'+loc('No','No','Ні')+'</option><option value="Yes">'+loc('Yes','Sí','Так')+'</option></select></label></div><label>'+loc('Instagram (optional)','Instagram (opcional)','Instagram (необов’язково)')+'<input class="field" name="instagram" maxlength="80" value="'+esc(state.user?.instagram||'')+'" placeholder="@username"></label><p class="mentor-form-note">'+loc('Submitting the request does not charge you. Payment and response time are confirmed separately.','Enviar la solicitud no realiza un cobro. El pago y el plazo se confirman por separado.','Надсилання запиту не списує кошти. Оплата та термін підтверджуються окремо.')+'</p><p id="mentorFormError" class="auth-form-error" role="alert" hidden></p><button type="submit" class="btn btn-red mentor-submit">'+loc('Continue','Continuar','Продовжити')+'</button></form>';
 return '<section id="studentMentorship" class="student-mentorship"><div class="student-explore-heading"><h2>'+loc('Mentorship','Mentoría','Менторство')+'</h2>'+(list.length?'<button class="mentor-new-button" type="button" data-mentor-new aria-label="'+title+'">'+icon('plus',22)+'</button>':'')+'</div>'+(list.length?'<nav class="library-tabs mentor-tabs" aria-label="'+loc('Request status','Estado de solicitud','Статус запиту')+'"><button type="button" data-mentor-tab="active" aria-pressed="'+active+'">'+loc('Active','Activas','Активні')+'</button><button type="button" data-mentor-tab="completed" aria-pressed="'+(!active)+'">'+loc('Completed','Completadas','Завершені')+'</button></nav><div class="mentor-request-list">'+list.map(studentMentorshipCard).join('')+'</div>'+studentFilterEmpty(loc('No requests in this view.','No hay solicitudes en esta vista.','Немає запитів у цьому розділі.'),{className:'mentor-empty-view',announce:true})+'<dialog class="mentor-new-dialog" id="mentorNewDialog" aria-label="'+title+'"><div class="mentor-new-heading"><h3>'+title+'</h3>'+studentDialogClose(loc('Close','Cerrar','Закрити'),'data-mentor-close')+'</div>'+form+'</dialog>':'<div class="mentor-first-request">'+form+'</div>')+'</section>';
}
function bindStudentMentorship(root){
 if(!root)return;
 const dialog=root.querySelector('#mentorNewDialog'),form=root.querySelector('#studentMentorshipForm');
 const selectTab=key=>{let shown=0;root.querySelectorAll('[data-mentor-status]').forEach(card=>{card.hidden=card.dataset.mentorStatus!==key;if(!card.hidden)shown++});root.querySelectorAll('[data-mentor-tab]').forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.mentorTab===key)));const empty=root.querySelector('.mentor-empty-view');if(empty)empty.hidden=shown>0};
 // A text field's change event can arrive between pointerdown and the
 // submit click on WebKit. Do not replace the button's child in that gesture.
 const sync=()=>{
  const pack=form.elements.package.value,fields=form.querySelector('.mentor-deep-fields'),submit=form.querySelector('.mentor-submit'),hidden=pack!=='Deep';
  const offer=state.mentorshipOffers.find(o=>o.package===pack&&o.published),label=offer?t('Continue to payment','Continuar al pago'):t('Send review request','Enviar solicitud de revisión');
  if(fields.hidden!==hidden)fields.hidden=hidden;
  if(submit.textContent!==label)submit.textContent=label;
 };
 const requested=new URLSearchParams(location.hash.split('?')[1]||'').get('package');if(['Basic','Deep'].includes(requested)){form.elements.package.value=requested;if(dialog&&!dialog.open)dialog.showModal();}
 form.addEventListener('input',()=>{if(form.dataset.resultUncertain==='true')return;const error=form.querySelector('#mentorFormError');if(error){error.hidden=true;error.textContent=''}form.elements.video_url.removeAttribute('aria-invalid')});
 form.addEventListener('change',event=>{if(event.target?.name==='package')sync()});sync();
 const snapshot=()=>JSON.stringify(Object.fromEntries(new FormData(form)));
 let baseline=snapshot(),baselinePackage=form.elements.package.value;
 const dirty=()=>snapshot()!==baseline;
 const pending=()=>form.dataset.sending==='true';
 const reset=()=>{form.reset();form.elements.package.value=baselinePackage;sync();baseline=snapshot()};
 form._hasUnsavedMentorshipRequest=()=>pending()||form.dataset.resultUncertain==='true'||dirty();
 form._markMentorshipSubmitted=()=>{baselinePackage=form.elements.package.value;baseline=snapshot()};
 const leave=()=>{
  if(pending()){notice(t('Please wait for your mentorship request to finish.','Espera a que termine tu solicitud de mentoría.'));return false}
  if(form.dataset.resultUncertain==='true'){
   if(!askConfirmation(t('The request may already have been received. Leave this draft and check your requests before submitting again?','Es posible que ya se haya recibido la solicitud. ¿Salir del borrador y revisar tus solicitudes antes de volver a enviar?')))return false;
   delete form.dataset.resultUncertain;form.querySelector('[data-mentorship-recovery]')?.remove();form.querySelector('button[type=submit]').disabled=false;
  }else if(dirty()&&!askConfirmation(t('Discard your unsent mentorship request?','¿Descartar tu solicitud de mentoría sin enviar?')))return false;
  reset();if(dialog?.open)dialog.close();return true;
 };
 form._confirmMentorshipLeave=leave;
 dialog?.addEventListener('cancel',event=>{event.preventDefault();leave()});
 const tab=root.querySelector('[data-mentor-tab][aria-pressed="true"]');if(tab)selectTab(tab.dataset.mentorTab);
 root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.mentorTab)selectTab(b.dataset.mentorTab);if(b.hasAttribute('data-mentor-new'))dialog?.showModal();if(b.hasAttribute('data-mentor-close'))leave()});
}
function homeworkCountLabel(n,lang=state.lang){
 if(lang==='uk')return n+' '+(n%10===1&&n%100!==11?'завдання':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'завдання':'завдань');
 return n+' '+(lang==='es'?(n===1?'tarea':'tareas'):(n===1?'task':'tasks'));
}
function studentHomeworkMarkup(model,reviews,courseNames){
 const loc=(en,es,uk)=>esc(state.lang==='uk'?uk:state.lang==='es'?es:en);
 const eligible=homeworkDisplayLessons(model,reviews);
 const byId=new Map(reviews.map(r=>[Number(r.lesson_id),r]));
 const courseKey=l=>Number.isSafeInteger(Number(l.course_id))&&Number(l.course_id)>0?String(Number(l.course_id)):'unknown';
 const courseTitle=key=>esc(String(courseNames.get(Number(key))||'').trim())||loc('Course title unavailable','Título del curso no disponible','Назва курсу недоступна');
 const rows=eligible.map(l=>{
  const id=Number(l.id),p=model.progress.get(id),review=byId.get(id),key=courseKey(l);
  const ordinal=key==='unknown'?0:(model.groups.get(Number(key))||[]).findIndex(x=>Number(x.id)===id)+1;
  return {l,p,review,key,ordinal,status:homeworkStatus(p,review)};
 });
 const tabs=[['todo',loc('To do','Por hacer','До виконання')],['review',loc('In review','En revisión','На перевірці')],['completed',loc('Completed','Completadas','Завершені')]];
 const chosen=tabs.some(([key])=>key===state.homeworkTab)?state.homeworkTab:tabs.find(([key])=>rows.some(x=>x.status===key))?.[0]||'todo';
 const hasFeedback=review=>typeof review?.feedback==='string'&&!!review.feedback.trim();
 const row=({l,p,review,status,key,ordinal})=>{
  const id=Number(l.id),revision=status==='todo'&&!!p?.homework_url&&!!review?.feedback,semantic=status==='completed'?'approved':status==='review'?'waiting':revision?'revision':'not-submitted';
  const label=status==='completed'?loc('Approved','Aprobada','Схвалено'):status==='review'?loc('Awaiting review','Pendiente de revisión','Очікує перевірки'):revision?loc('Needs revision','Necesita revisión','Потрібне доопрацювання'):loc('Not submitted','Sin entregar','Не надіслано');
  const feedback=hasFeedback(review)?'<span class="homework-feedback-available">'+(status==='review'?loc('Previous feedback available','Comentarios anteriores disponibles','Попередній відгук доступний'):loc('Feedback available','Comentarios disponibles','Відгук доступний'))+'</span>':'';
  return '<button type="button" class="homework-row" data-homework-id="'+id+'" data-homework-status="'+status+'" data-homework-course="'+esc(key)+'" data-homework-ordinal="'+Boolean(ordinal)+'">'+(ordinal?'<span class="homework-ordinal" aria-label="'+loc('Lesson','Clase','Урок')+' '+ordinal+'">'+String(ordinal).padStart(2,'0')+'</span>':'')+'<span class="homework-copy"><strong data-no-i18n>'+esc(l.title)+'</strong><small class="homework-state '+semantic+'">'+(semantic==='approved'?icon('circle-check',14):'')+'<span>'+label+'</span>'+(feedback?'<span aria-hidden="true">·</span>'+feedback:'')+'</small></span>'+icon('chevron-right',18)+'</button>';
 };
 const grouped=new Map();for(const entry of rows){if(!grouped.has(entry.key))grouped.set(entry.key,[]);grouped.get(entry.key).push(entry);}
 const courses=[...grouped.keys()];
 const filter=courses.length>1?'<details class="homework-filter"><summary aria-label="'+loc('Filter courses','Filtrar cursos','Фільтр курсів')+'">'+icon('sliders-horizontal',22)+'</summary><label>'+loc('Course','Curso','Курс')+'<select class="field" id="homeworkCourseFilter"><option value="">'+loc('All courses','Todos los cursos','Усі курси')+'</option>'+courses.map(key=>'<option value="'+esc(key)+'">'+courseTitle(key)+'</option>').join('')+'</select></label></details>':'';
 const eligibleRows=new Map(rows.map(entry=>[Number(entry.l.id),entry])),recent=[];
 // Keep the latest two actual feedback records from the existing ordered
 // response, without duplicate lessons or a fabricated reviewer identity.
 const seen=new Set();
 for(const r of reviews){const id=Number(r.lesson_id);if(seen.has(id)||!hasFeedback(r)||!eligibleRows.has(id))continue;seen.add(id);recent.push(r);if(recent.length===2)break;}
 const date=r=>{const timestamp=homeworkReviewTimestamp(r.reviewed_at);if(!Number.isFinite(timestamp))return '';const year=new Date(timestamp).getUTCFullYear()!==new Date().getUTCFullYear()?{year:'numeric'}:{};return esc(new Intl.DateTimeFormat(state.lang||'en',{day:'numeric',month:'short',...year,timeZone:'UTC'}).format(timestamp));};
 const feedbackAnchor=(r,i)=>{
  const entry=eligibleRows.get(Number(r.lesson_id)),when=date(r);
  return '<button class="homework-feedback-card" type="button" data-homework-feedback data-homework-id="'+Number(r.lesson_id)+'" data-homework-course="'+esc(entry.key)+'"><span class="homework-feedback-icon" aria-hidden="true">'+icon('message-circle',22)+'</span><span class="homework-feedback-copy"><small>'+(i===0?loc('Recent feedback','Comentarios recientes','Останній відгук'):loc('Earlier feedback','Comentarios anteriores','Попередній відгук'))+'</small><strong data-no-i18n>'+esc(entry.l.title||r.title||'')+'</strong>'+(when?'<small>'+when+'</small>':'')+'</span>'+icon('arrow-right',19)+'</button>';
 };
 const feedback=recent.length?'<section class="homework-recent" aria-label="'+loc('Recent feedback','Comentarios recientes','Останні відгуки')+'">'+recent.map(feedbackAnchor).join('')+'</section>':'';
 const groups=[...grouped].map(([key,entries])=>'<section class="homework-course-group" data-homework-group="'+esc(key)+'"><header class="homework-course-head"><h3 data-no-i18n>'+courseTitle(key)+'</h3><small data-homework-group-count></small></header>'+entries.map(row).join('')+'</section>').join('');
 return '<section class="student-homework" id="studentHomework"><div class="student-explore-heading"><h2>'+loc('Homework','Tareas','Домашні завдання')+'</h2>'+filter+'</div>'+(rows.length?'<nav class="homework-tabs" aria-label="'+loc('Assignment status','Estado de tarea','Статус завдання')+'">'+tabs.map(([key,label])=>'<button type="button" data-homework-tab="'+key+'" aria-pressed="'+(key===chosen)+'"><span>'+label+'</span><span class="homework-tab-count" data-homework-tab-count>'+rows.filter(r=>r.status===key).length+'</span></button>').join('')+'</nav>'+feedback+'<div class="homework-section-head"><h3>'+loc('Your assignments','Tus tareas','Ваші завдання')+'</h3><small id="homeworkCount" role="status"></small></div><div class="homework-list">'+groups+'</div>'+studentFilterEmpty(loc('No assignments in this view.','No hay tareas en esta vista.','У цьому розділі немає завдань.'),{id:'homeworkEmpty',className:'description'}):'<p class="description">'+loc('Homework review is available with eligible Guru courses.','La revisión de tareas está disponible en los cursos Guru correspondientes.','Перевірка домашніх завдань доступна в тарифі Guru.')+'</p>')+'<dialog class="homework-sheet" id="homeworkSheet" aria-label="'+loc('Homework','Tareas','Домашнє завдання')+'"><div id="homeworkSheetContent"></div></dialog></section>';
}
function bindStudentHomework(root,{model,reviews,isCurrent}){
 if(!root)return;
 const loc=(en,es,uk)=>esc(state.lang==='uk'?uk:state.lang==='es'?es:en);
 const dialog=root.querySelector('#homeworkSheet'),content=root.querySelector('#homeworkSheetContent'),eligible=new Set(homeworkDisplayLessons(model,reviews).map(l=>Number(l.id)));
 let seq=0,busy=false,trigger=null;
 const dirty=()=>{const form=content.querySelector('#homeworkQuickForm');return !!(form&&(form.elements.video_url.value.trim()||form.elements.practice_file.files?.length))};
 dialog._hasUnsavedHomework=()=>busy||dirty();
 const close=()=>{if(busy)return false;if(dirty()&&!askConfirmation(t('Discard the unsaved homework?','¿Descartar la tarea sin guardar?')))return false;dialog.close();return true};
 dialog._closeHomeworkSheet=close;
 const live=()=>isCurrent()&&root.isConnected;
 const apply=()=>{
  const tab=root.querySelector('[data-homework-tab][aria-pressed=true]')?.dataset.homeworkTab||'todo',course=root.querySelector('#homeworkCourseFilter')?.value||'';
  const counts={todo:0,review:0,completed:0},visibleIds=new Set();let count=0;
  for(const group of root.querySelectorAll('[data-homework-group]')){
   let visible=0;
   for(const row of group.querySelectorAll('[data-homework-status]')){
    const within=!course||row.dataset.homeworkCourse===course,status=row.dataset.homeworkStatus;
    if(within&&Object.hasOwn(counts,status))counts[status]++;
    row.hidden=!within||status!==tab;
    if(!row.hidden){visible++;count++;visibleIds.add(row.dataset.homeworkId)}
   }
   group.hidden=!visible;group.querySelector('[data-homework-group-count]').textContent=homeworkCountLabel(visible);
  }
  for(const button of root.querySelectorAll('[data-homework-tab]'))button.querySelector('[data-homework-tab-count]').textContent=counts[button.dataset.homeworkTab];
  // A feedback entry outside the current queue is an actionable shortcut;
  // when its own assignment is visible, the row itself opens the same sheet.
  const feedback=root.querySelector('.homework-recent');if(feedback){let shown=0;for(const button of feedback.querySelectorAll('[data-homework-feedback]')){button.hidden=visibleIds.has(button.dataset.homeworkId)||!!course&&button.dataset.homeworkCourse!==course;if(!button.hidden)shown++}feedback.hidden=!shown;}
  const n=root.querySelector('#homeworkCount'),empty=root.querySelector('#homeworkEmpty');if(n)n.textContent=homeworkCountLabel(count);if(empty)empty.hidden=count>0;
 };
 const top=title=>'<div class="homework-grip"></div><div class="homework-sheet-head"><small>'+loc('Homework','Tareas','Домашнє завдання')+'</small>'+studentDialogClose(loc('Close','Cerrar','Закрити'),'data-homework-close')+'</div><h2>'+esc(title)+'</h2>';
 const safeLink=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
 const open=async(id,button)=>{
  if(busy||!eligible.has(id)||!live())return;
  trigger=button;const ticket=++seq;const lesson=model.ordered.find(l=>Number(l.id)===id);content.innerHTML=top(lesson?.title||'')+'<p role="status">'+loc('Loading assignment…','Cargando tarea…','Завантаження завдання…')+'</p>';if(!dialog.open)dialog.showModal();
  const current=()=>live()&&dialog.open&&seq===ticket;
  try{
   const data=await api('/learning/'+id);if(!current())return;
   const l=data.lesson,c=data.course,review=reviews.find(r=>Number(r.lesson_id)===id),progress=model.progress.get(id),expired=Number.isFinite(c.guru_feedback_expires_at)&&c.guru_feedback_expires_at<=Date.now(),allowed=c.tier==='guru'&&!expired,privateFile=typeof l.homework_url==='string'&&/^\/api\/learning\/homework-files\/[1-9]\d*\/[1-9]\d*\/download$/.test(l.homework_url),link=safeLink(l.homework_url),status=homeworkStatus({...progress,homework_url:l.homework_url},{...review,approved:l.approved,feedback:l.teacher_feedback,reviewed_at:l.reviewed_at});
   const statusLabel=status==='completed'?loc('Approved','Aprobada','Схвалено'):status==='review'?loc('Awaiting review','Pendiente de revisión','Очікує перевірки'):l.homework_url&&(l.teacher_feedback||review?.feedback)?loc('Needs revision','Necesita revisión','Потребує доопрацювання'):loc('Not submitted','Sin entregar','Не надіслано');
   const reviewedAt=homeworkReviewTimestamp(l.reviewed_at||review?.reviewed_at),oldFeedback=Number.isFinite(reviewedAt)&&Number.isFinite(progress?.homework_submitted_at)&&reviewedAt+999<progress.homework_submitted_at;
   const deadline=Number.isFinite(c.guru_feedback_expires_at)&&c.guru_feedback_expires_at>Date.now()?loc('Guru submissions until ','Entregas Guru hasta ','Надсилання Guru до ')+esc(new Date(c.guru_feedback_expires_at).toLocaleDateString()):'';
   content.innerHTML=top(l.title)+'<div class="homework-sheet-body"><p class="meta homework-sheet-status">'+statusLabel+'</p>'+(deadline?'<p class="meta homework-sheet-deadline">'+deadline+'</p>':'')+(l.content?.homework?'<div class="homework-instructions"><h3>'+loc('Your assignment','Tu tarea','Ваше завдання')+'</h3><p>'+esc(l.content.homework)+'</p></div>':'')+'<a class="homework-detail-link" href="#/study/'+id+'?tab=homework">'+icon('play',22)+loc('Watch lesson','Ver clase','Переглянути урок')+icon('arrow-up-right',18)+'</a>'+(l.teacher_feedback?'<div class="homework-current-feedback"><strong>'+(oldFeedback?loc('Previous feedback from Svitlana','Comentarios anteriores de Svitlana','Попередній відгук від Світлани'):loc('Feedback from Svitlana','Comentarios de Svitlana','Відгук від Світлани'))+'</strong><p>'+esc(l.teacher_feedback)+'</p></div>':'')+(privateFile?'<a class="homework-detail-link" href="'+esc(l.homework_url)+'" download>'+icon('paperclip',20)+loc('Download submitted file','Descargar archivo enviado','Завантажити надісланий файл')+'</a>':link?'<a class="homework-detail-link" href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">'+icon('link',20)+loc('View submitted video','Ver vídeo enviado','Переглянути надіслане відео')+'</a>':'')+(allowed&&status!=='completed'?'<form id="homeworkQuickForm" class="homework-quick-form"><label>'+loc('Your practice video','Tu vídeo de práctica','Ваше відео практики')+'<input name="video_url" type="url" maxlength="1000" class="field" placeholder="https://" autocomplete="url"></label><label class="homework-file-label">'+icon('paperclip',20)+'<span>'+loc('Attach file','Adjuntar archivo','Додати файл')+'</span><input name="practice_file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"></label><small>'+loc('Choose a new HTTPS link or one PDF/image up to 1 MiB. A new submission replaces the previous one.','Elige un nuevo enlace HTTPS o un PDF/imagen de hasta 1 MiB. Una nueva entrega sustituye a la anterior.','Оберіть нове HTTPS-посилання або один PDF/зображення до 1 МіБ. Нова робота замінює попередню.')+'</small><p class="homework-save-status" role="status" hidden></p><button type="submit" class="btn btn-red">'+(l.homework_url?loc('Submit revised homework','Enviar tarea corregida','Надіслати виправлену роботу'):loc('Submit homework','Entregar tarea','Надіслати завдання'))+'</button></form>':expired?'<p class="description">'+loc('The Guru submission period has ended.','El plazo de entrega Guru ha terminado.','Термін надсилання Guru завершився.')+'</p>':'')+'</div>';
   const form=content.querySelector('#homeworkQuickForm');if(!form)return;
   form.addEventListener('submit',async ev=>{
    ev.preventDefault();ev.stopPropagation();if(busy||!current())return;
    const input=form.elements.video_url,raw=input.value.trim(),file=form.elements.practice_file.files?.[0],message=form.querySelector('.homework-save-status'),submit=form.querySelector('[type=submit]');
    const show=text=>{message.textContent=text;message.hidden=false};
    if((!!raw===!!file)||(raw&&(!safeLink(raw)||safeLink(raw)===link))){show(loc('Choose one new HTTPS link or one file.','Elige un nuevo enlace HTTPS o un archivo.','Оберіть одне нове HTTPS-посилання або один файл.'));return}
    if(file&&(file.size>1024*1024||!['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type))){show(loc('Only PDF, JPEG, PNG or WebP up to 1 MiB.','Solo PDF, JPEG, PNG o WebP de hasta 1 MiB.','Лише PDF, JPEG, PNG або WebP до 1 МіБ.'));return}
    const controls=[input,form.elements.practice_file,submit],prior=controls.map(control=>control.disabled);busy=true;controls.forEach(control=>control.disabled=true);form.setAttribute('aria-busy','true');show(loc('Submitting…','Enviando…','Надсилання…'));
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
    try{
     let result;if(file){const res=await fetch('/api/learning/'+id+'/homework-file',{method:'POST',credentials:'same-origin',headers:{'Content-Type':file.type},body:file,signal:controller.signal});result=await res.json();if(!res.ok)throw Error(apiErrorMessage({status:res.status,raw:result.error,method:'POST',url:'/learning/homework-files',lang:state.lang}));}else result=await api('/progress/'+id,'POST',{homework_url:raw},{signal:controller.signal});
     if(result?.ok!==true||typeof result.homework_url!=='string'||!result.homework_url)throw Error(loc('Submission could not be confirmed. Refresh before trying again.','No se pudo confirmar. Actualiza antes de reintentar.','Не вдалося підтвердити надсилання. Оновіть сторінку перед повторною спробою.'));
     if(current()){busy=false;state.homeworkTab='review';dialog.close();notice(loc('Homework submitted','Tarea entregada','Завдання надіслано'),'success');await account()}
    }catch(error){if(current())show(controller.signal.aborted?loc('Result uncertain. Refresh your account before resubmitting.','Resultado incierto. Actualiza antes de reenviar.','Результат невідомий. Оновіть акаунт перед повторним надсиланням.'):error.message)}
    finally{clearTimeout(timer);busy=false;controls.forEach((control,i)=>control.disabled=prior[i]);form.removeAttribute('aria-busy')}
   });
  }catch(error){if(current())content.innerHTML=top(lesson?.title||'')+'<p role="alert">'+esc(error.message)+'</p><button type="button" class="btn btn-outline" data-homework-retry="'+id+'">'+loc('Try again','Reintentar','Спробувати ще раз')+'</button>'}
 };
 root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.homeworkTab){state.homeworkTab=b.dataset.homeworkTab;root.querySelectorAll('[data-homework-tab]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));apply()}else if(b.dataset.homeworkId)void open(Number(b.dataset.homeworkId),b);else if(b.dataset.homeworkRetry)void open(Number(b.dataset.homeworkRetry),trigger);else if(b.hasAttribute('data-homework-close'))close()});
 root.querySelector('#homeworkCourseFilter')?.addEventListener('change',apply);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});dialog.addEventListener('close',()=>{seq++;trigger?.focus({preventScroll:true});content.replaceChildren()});apply();
}
function libraryProductGroups(model,orders,bundles){
 const programs=[...model.enrollments].map(([id,course])=>({id,title:course.title,lessons:model.groups.get(id)||[]}));
 const programIds=new Set(programs.flatMap(g=>g.lessons.map(l=>Number(l.id))));
 const approvedBundles=new Set((orders||[]).filter(o=>o.kind==='bundle'&&o.status==='approved').map(o=>Number(o.item_id)));
 const purchasedIds=new Set(model.purchased.map(l=>Number(l.id)));
 const accessible=new Map(model.ordered.map(l=>[Number(l.id),l]));
 const bundleGroups=(bundles||[]).filter(b=>approvedBundles.has(Number(b.id))).map(b=>({id:Number(b.id),title:b.title,lessons:[...new Set((b.lesson_ids||[]).map(Number))].filter(id=>purchasedIds.has(id)&&accessible.has(id)).map(id=>accessible.get(id))})).filter(b=>b.lessons.length);
 const bundleIds=new Set(bundleGroups.flatMap(g=>g.lessons.map(l=>Number(l.id))));
 const singles=model.purchased.filter(l=>!programIds.has(Number(l.id))&&!bundleIds.has(Number(l.id)));
 return {programs,bundles:bundleGroups,singles,free:model.previews};
}
// Public playback readiness is explicit. Authenticated archived records omit
// this flag, but their existing classroom entitlement must not be lost.
function libraryLessonAvailability(lesson,archivedIds){
 const id=Number(lesson.id);
 return lesson.playback_ready===true?'ready':lesson.playback_ready===false?'unavailable':archivedIds.has(id)?'archived':'unknown';
}
function studentLibraryVideo(l,model,archivedIds){
 const loc=publicLoc;
 const id=Number(l.id),done=[1,true].includes(model.progress.get(id)?.completed),purchased=model.purchased.some(x=>Number(x.id)===id),started=practice().has('studied',id);
 const availability=libraryLessonAvailability(l,archivedIds),ready=availability==='ready',open=ready||availability==='archived';
 const label=done?loc('Completed','Completada','Завершено'):started?loc('Started','Iniciada','Розпочато'):l.free&&!purchased?loc('Free class','Clase gratis','Безкоштовний урок'):loc('Not started','Sin empezar','Не розпочато');
 const limit=availability==='unavailable'?loc('Video unavailable','Vídeo no disponible','Відео недоступне'):loc('Video status unavailable','Estado del vídeo no disponible','Статус відео недоступний');
 const art=lessonArtwork(l),title=stripFreeDemoSuffix(String(l.title||'')),minutes=Number(l.duration);
 const meta=[l.level?esc(translateText(l.level,state.lang)):'',Number.isFinite(minutes)&&minutes>0?esc(minutes)+' '+loc('min','min','хв'):''].filter(Boolean).join(' · ');
 const contents='<span class="library-row-cover student-library-cover" aria-hidden="true">'+icon('image',20)+(art?'<img data-lesson-artwork src="'+esc(art)+'" alt="" loading="lazy" decoding="async">':'')+'</span><span class="library-row-copy"><strong data-no-i18n>'+esc(title)+'</strong>'+(meta?'<small>'+meta+'</small>':'')+(ready||done?'<small class="library-lesson-state'+(done?' is-done':'')+'">'+(done?icon('circle-check',15):'')+label+'</small>':'')+(!ready?'<small class="library-lesson-state library-unavailable">'+limit+'</small>':'')+'</span>'+(open?'<span class="library-row-arrow">'+icon('chevron-right',18)+'</span>':'');
 const row=open?'<a class="library-row-link" href="#/study/'+id+'" aria-label="'+loc('Open lesson','Abrir clase','Відкрити урок')+' '+esc(title)+(!ready?' · '+limit:'')+'">'+contents+'</a>':'<div class="library-row-link library-row-unavailable">'+contents+'</div>';
 return '<article class="library-lesson-row" data-library-availability="'+availability+'">'+row+savedButton(id,true,title)+'</article>';
}
function studentLibraryMarkup(model,progress,courseNames,orders=[],archivedIds=new Set()){
 const loc=(en,es,uk)=>esc(state.lang==='uk'?uk:state.lang==='es'?es:en);
 const category=state.libraryCategory||'all',filter=state.libraryFilter||'all',query=String(state.librarySearch||'').trim(),search=catalogSearch(query);
 const tabs=[['all',loc('All','Todo','Усі')],['programs',loc('Programs','Programas','Програми')],['classes',loc('Classes','Clases','Уроки')],['bundles',loc('Bundles','Paquetes','Комплекти')],['saved',loc('Saved','Guardadas','Збережені')]];
 const filters=[['all',loc('All statuses','Todos los estados','Усі статуси')],['unfinished',loc('To complete','Por completar','Не завершені')],['done',loc('Completed','Completadas','Завершені')],['purchased',loc('Purchased','Compradas','Придбані')],['free',loc('Free classes','Clases gratis','Безкоштовні')],['saved',loc('Saved','Guardadas','Збережені')],['repeat',loc('Repeat','Repasar','Повторити')],['challenging',loc('Needs practice','Necesita práctica','Потребують практики')]];
 const isDone=l=>[1,true].includes(model.progress.get(Number(l.id))?.completed),purchased=new Set(model.purchased.map(l=>Number(l.id)));
 const matchesStatus=l=>filter==='all'||filter==='unfinished'&&!isDone(l)||filter==='done'&&isDone(l)||filter==='purchased'&&purchased.has(Number(l.id))||filter==='free'&&Boolean(l.free)&&!purchased.has(Number(l.id))||filter==='saved'&&practice().has('saved',Number(l.id))||filter==='repeat'&&practice().has('review',Number(l.id))||filter==='challenging'&&['repeat','difficult'].includes(practice().rating(Number(l.id)));
 const matches=l=>{const fields=[l.title,l.category,l.level,l.kind,l.equipment,l.focus,l.tags,courseNames.get(Number(l.course_id))].filter(Boolean);return search([...fields,...fields.map(v=>translateText(v,state.lang))].join(' '),l.tags||'')};
 const groups=libraryProductGroups(model,orders,state.bundles);
 const shownIds=new Set();
 const list=rows=>rows.map(l=>studentLibraryVideo(l,model,archivedIds)).join('');
 const groupCard=(g,kind)=>{
  const groupMatch=query&&search(g.title||'',''),visible=g.lessons.filter(l=>matchesStatus(l)&&(groupMatch||matches(l)));
  if(!visible.length&&(g.lessons.length||query||filter!=='all'))return '';
  visible.forEach(l=>shownIds.add(Number(l.id)));
  const stats=learningProgress(g.lessons,progress),art=g.lessons.find(l=>lessonArtwork(l)),cover=art?lessonArtwork(art):'';
  const ready=visible.filter(l=>libraryLessonAvailability(l,archivedIds)==='ready'),next=ready.find(l=>!isDone(l))||ready[0],key=kind+':'+g.id;
  const label=stats.total?stats.completed+' / '+stats.total+' '+loc('lessons completed','clases completadas','уроків завершено'):loc('No lessons available yet','Aún no hay clases disponibles','Поки немає доступних уроків');
  const id='library-group-'+kind+'-'+g.id,forcedOpen=!!query||filter!=='all',title=esc(g.title||'');
  const head='<div class="library-group-head"><span class="library-row-cover student-library-cover" aria-hidden="true">'+icon(kind==='programs'?'book-open':'layers',22)+(cover?'<img data-lesson-artwork src="'+esc(cover)+'" alt="" loading="lazy" decoding="async">':'')+'</span><div class="library-row-copy"><h4 id="'+id+'" data-no-i18n>'+title+'</h4><small>'+label+'</small>'+(stats.total?'<span class="library-group-progress" role="progressbar" aria-label="'+loc('Learning progress','Progreso de aprendizaje','Прогрес навчання')+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+stats.percent+'"><i style="width:'+stats.percent+'%"></i></span>':'')+'</div></div>';
  const action=next?'<a class="library-continue" href="#/study/'+Number(next.id)+'" aria-label="'+(isDone(next)?loc('Review lesson','Repasar clase','Повторити урок'):loc('Continue learning','Continuar aprendiendo','Продовжити навчання'))+' · '+esc(stripFreeDemoSuffix(String(next.title||'')))+'">'+(isDone(next)?loc('Review lesson','Repasar clase','Повторити урок'):loc('Continue learning','Continuar aprendiendo','Продовжити навчання'))+icon('arrow-right',16)+'</a>':visible.length?'<p class="library-group-status">'+(visible.every(l=>libraryLessonAvailability(l,archivedIds)==='archived')?loc('Video status unavailable','Estado del vídeo no disponible','Статус відео недоступний'):loc('No playable lessons in this view','No hay clases reproducibles en esta vista','У цьому розділі немає уроків з доступним відео'))+'</p>':'';
  const details=visible.length?'<details class="library-product-group" data-library-group="'+key+'"'+(forcedOpen?' data-library-auto-open':'')+(forcedOpen||state.libraryGroups?.has(key)?' open':'')+'><summary class="library-group-summary" aria-label="'+loc('Lessons','Clases','Уроки')+' · '+visible.length+' · '+title+'"><span>'+loc('Lessons','Clases','Уроки')+' · '+visible.length+'</span><span class="library-row-arrow">'+icon('chevron-down',18)+'</span></summary><div class="library-group-content">'+list(visible)+'</div></details>':'';
  return '<article class="library-group-card" aria-labelledby="'+id+'">'+head+action+details+'</article>';
 };
 const section=(title,html)=>html?'<section class="library-section"><h3>'+title+'</h3>'+html+'</section>':'';
 let result='';
 if(category==='all'||category==='programs')result+=section(loc('My programs','Mis programas','Мої програми'),groups.programs.map(g=>groupCard(g,'programs')).join(''));
 if(category==='all'||category==='classes'){const singles=groups.singles.filter(l=>matchesStatus(l)&&matches(l)),free=groups.free.filter(l=>matchesStatus(l)&&matches(l));[...singles,...free].forEach(l=>shownIds.add(Number(l.id)));result+=section(loc('My classes','Mis clases','Мої уроки'),list(singles));if(free.length)result+=section(loc('Free classes','Clases gratis','Безкоштовні уроки'),list(free))}
 if(category==='all'||category==='bundles')result+=section(loc('My bundles','Mis paquetes','Мої комплекти'),groups.bundles.map(g=>groupCard(g,'bundles')).join(''));
 if(category==='saved'){
  const saved=new Set(practice().list('saved')),accessible=model.ordered.filter(l=>saved.has(Number(l.id))&&matches(l)&&matchesStatus(l));
  accessible.forEach(l=>shownIds.add(Number(l.id)));
  const discover=state.lessons.filter(l=>saved.has(Number(l.id))&&!model.ordered.some(v=>Number(v.id)===Number(l.id))&&l.sale_paused!==1&&matches(l)&&(filter==='all'||filter==='saved'));
  discover.forEach(l=>shownIds.add(Number(l.id)));
  result=section(loc('In your library','En tu biblioteca','У вашій бібліотеці'),list(accessible))+section(loc('Saved for later','Guardadas para después','Збережені на потім'),discover.length?'<div class="ux-saved-grid public-catalog">'+discover.map(l=>publicCatalogCard(l)).join('')+'</div>':'');
 }
 const active=category!=='all'||filter!=='all'||!!query;
 const tabsMarkup='<nav class="library-tabs" aria-label="'+loc('Library categories','Categorías de biblioteca','Категорії бібліотеки')+'">'+tabs.map(([key,label])=>'<button type="button" data-library-category="'+key+'" aria-pressed="'+(category===key)+'">'+label+'</button>').join('')+'</nav>';
 const filterMarkup='<dialog id="studentLibraryFilterDialog" class="student-explore-filter library-filter-dialog" aria-labelledby="studentLibraryFilterTitle"><div class="student-explore-filter-head"><h3 id="studentLibraryFilterTitle">'+loc('Filters','Filtros','Фільтри')+'</h3>'+studentDialogClose(loc('Close','Cerrar','Закрити'),'data-library-filter-close="1"')+'</div><div class="library-filter-options">'+filters.map(([key,label])=>'<button type="button" data-library-filter="'+key+'" aria-pressed="'+(filter===key)+'">'+label+(filter===key?icon('check',18):'')+'</button>').join('')+'</div></dialog>';
 return '<div class="library-heading student-explore-heading"><h2>'+loc('My library','Mi biblioteca','Моя бібліотека')+'</h2><div class="student-explore-actions"><button type="button" class="student-explore-icon" data-library-search-toggle="1" aria-controls="studentLibrarySearchPanel" aria-expanded="'+Boolean(state.librarySearch)+'" aria-label="'+loc('Search lessons','Buscar clases','Пошук уроків')+'">'+icon('search',22)+'</button><button type="button" class="student-explore-icon" data-library-filter-open="1" aria-haspopup="dialog" aria-controls="studentLibraryFilterDialog" data-filter-active="'+(filter!=='all')+'" aria-label="'+loc('Filters','Filtros','Фільтри')+'">'+icon('sliders-horizontal',22)+'</button></div></div><div class="library-search student-explore-search" id="studentLibrarySearchPanel"'+(state.librarySearch?'':' hidden')+'><input class="field" id="studentLibrarySearch" type="search" maxlength="120" placeholder="'+loc('Search lessons','Buscar clases','Пошук уроків')+'" aria-label="'+loc('Search lessons','Buscar clases','Пошук уроків')+'" value="'+esc(state.librarySearch||'')+'"></div>'+tabsMarkup+filterMarkup+'<p class="student-library-count library-count" role="status">'+shownIds.size+' '+loc('lessons','clases','уроків')+'</p><div id="studentLibraryResults">'+(result||'<div class="account-library-empty"><p>'+loc('No classes in this view.','No hay clases en esta vista.','У цьому розділі немає уроків.')+'</p>'+(active?'<button type="button" class="btn btn-outline" data-library-reset="1">'+loc('Show all classes','Ver todas las clases','Показати всі уроки')+'</button>':'<a class="btn btn-outline" href="#/account?tab=explore">'+loc('Explore classes','Explorar clases','Переглянути каталог')+'</a>')+'</div>')+'</div>';
}
function rememberLibraryDisclosure(group){
 if(!group?.matches?.('#studentLibraryResults details[data-library-group]:not([data-library-auto-open])')||
    !group.isConnected||!state.user||group.closest('#studentLibraryMount')?.dataset.libraryOwner!==String(state.user.id))return;
 const openGroups=state.libraryGroups??=new Set();
 if(group.open)openGroups.add(group.dataset.libraryGroup);else openGroups.delete(group.dataset.libraryGroup);
}
document.addEventListener('toggle',event=>rememberLibraryDisclosure(event.target),true);
function refreshStudentLibrary(focusFilter){
 const mount=$('#studentLibraryMount'),d=state.dashboard;if(!mount||!d||!state.user||mount.dataset.libraryOwner!==String(state.user.id))return;
 // Native <details> changes open immediately, but its toggle event is queued.
 // Read the outgoing manual groups before replacing them with filtered results.
 mount.querySelectorAll('#studentLibraryResults details[data-library-group]:not([data-library-auto-open])').forEach(rememberLibraryDisclosure);
 const lessons=[...new Map([...state.lessons,...(d.archived_lessons||[])].map(l=>[Number(l.id),l])).values()];
 const model=studentLearningModel(lessons,d,state.user.role),names=new Map([...state.courses,...d.enrollments].map(c=>[Number(c.id),c.title]));
 const fresh=document.createElement('div');fresh.innerHTML=studentLibraryMarkup(model,d.progress,names,d.orders,new Set((d.archived_lessons||[]).map(l=>Number(l.id))));
 const search=mount.querySelector('#studentLibrarySearch'),count=mount.querySelector('.student-library-count'),newCount=fresh.querySelector('.student-library-count'),results=mount.querySelector('#studentLibraryResults'),newResults=fresh.querySelector('#studentLibraryResults');
 if(!search||!count||!newCount||!results||!newResults){mount.replaceChildren(...fresh.childNodes);translatePage(mount,state.lang);return}
 if(search.value!==(state.librarySearch||''))search.value=state.librarySearch||'';
 if(focusFilter){
  const tabs=mount.querySelector('.library-tabs'),nextTabs=fresh.querySelector('.library-tabs'),fromTab=tabs?.contains(document.activeElement);
  if(tabs&&nextTabs)tabs.replaceWith(nextTabs);
  const dialog=mount.querySelector('#studentLibraryFilterDialog'),nextDialog=fresh.querySelector('#studentLibraryFilterDialog');
  if(dialog?.open)dialog.close();
  if(dialog&&nextDialog)dialog.replaceWith(nextDialog);
  const toggle=mount.querySelector('[data-library-filter-open]');if(toggle)toggle.dataset.filterActive=String((state.libraryFilter||'all')!=='all');
  if(fromTab)nextTabs?.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});else toggle?.focus({preventScroll:true});
 }
 count.textContent=newCount.textContent;results.replaceWith(newResults);translatePage(newResults,state.lang);
}
// Optional practice tools do not delay the account or public storefront.
function bindDeferredPracticeTools(root,{model,courseNames,isCurrent}){
 if(!root)return;
 const mounts=['dailyPracticeMount','practiceActivityMount','reviewMapMount'].map(id=>root.querySelector('#'+id));
 const live=()=>isCurrent()&&root.isConnected;
 let pending=false,ready=false;
 const load=async()=>{
  if(!root.open||pending||ready||!live())return;
  pending=true;
  const first=mounts[0];
  first.setAttribute('aria-busy','true');
  first.innerHTML=skeletonMarkup('panel',t('Loading practice tools','Cargando herramientas de práctica'));
  try{
   const [daily,review]=await Promise.all([import('./daily-practice.js?v=2'),import('./review-map.js?v=1')]);
   if(!live())return;
   for(const mount of mounts)mount.replaceChildren();
   const store=practice();
   daily.mountDailyPractice(first,{model,practice:store,t});
   const reminder=document.createElement('section');first.after(reminder);mountPracticeReminder(reminder,{owner:state.user.id,activity:store.activity,lang:state.lang,storage:uiLocal});
   mountPracticeActivity(mounts[1],{practice:store,t,lang:state.lang});
   review.mountReviewMap(mounts[2],{model,courseNames,practice:store,t});
   ready=true;
  }catch{
   if(!live())return;
   for(const mount of mounts)mount.replaceChildren();
   const message=document.createElement('p');message.setAttribute('role','status');message.className='description';
   message.textContent=state.lang==='uk'?'Не вдалося завантажити інструменти практики.':t('Practice tools could not be loaded.','No se pudieron cargar las herramientas de práctica.');
   const retry=document.createElement('button');retry.type='button';retry.className='btn btn-outline';retry.textContent=t('Try again','Reintentar');
   retry.onclick=()=>void load();
   first.append(message,retry);
  }finally{pending=false;if(live())first.removeAttribute('aria-busy')}
 };
 root.addEventListener('toggle',()=>void load());void load();
 if(root.open)void load();
}

// Session-local discovery context: never serialize student preferences or
// access to a URL/shared storage; a different authenticated user starts fresh.
let studentExploreView=null;
const exploreCategories=['all','classes','bundles','mentorship'];
function exploreViewFor(user){
 if(studentExploreView?.user!==user)studentExploreView={user,category:'all',query:'',searchOpen:false,facets:{},y:0};
 return studentExploreView;
}
function exploreDiscovery(model){
 const bought=new Set(model.purchased.map(l=>Number(l.id))),owned=new Set(model.ordered.map(l=>Number(l.id)));
 const lessons=state.lessons.filter(l=>l.sale_paused!==1||bought.has(Number(l.id)));
 const priceOK=item=>Number.isSafeInteger(item.price)&&item.price>=0;
 const sellable=lessons.filter(l=>l.playback_ready===true&&(l.free||owned.has(Number(l.id))||priceOK(l)));
 const byId=new Map(state.lessons.map(l=>[Number(l.id),l]));
 const bundleReady=b=>Array.isArray(b.lesson_ids)&&b.lesson_ids.length>0&&b.lesson_ids.every(id=>byId.get(Number(id))?.playback_ready===true);
 const bundleOwned=b=>Array.isArray(b.lesson_ids)&&b.lesson_ids.length>0&&b.lesson_ids.every(id=>owned.has(Number(id)));
 const bundles=state.bundles.filter(b=>Array.isArray(b.lesson_ids));
 const useful=compactCatalogFacets(sellable,[],state.lang);
 const bundleUseful=compactCatalogFacets([],bundles.filter(b=>bundleReady(b)&&(bundleOwned(b)||priceOK(b))),state.lang,state.lessons);
 return {lessons,bundles,owned,priceOK,bundleReady,bundleOwned,facets:{classes:{direction:useful.categories,level:useful.levels,equipment:useful.equipment},bundles:{direction:bundleUseful.categories}}};
}
const exploreFacetLabels=()=>({direction:publicLoc('Direction','Disciplina','Напрям'),level:publicLoc('Level','Nivel','Рівень'),equipment:publicLoc('Equipment','Equipo','Обладнання')});
const exploreFacetOptions=(facets,category)=>facets[category==='all'?'classes':category]||{};
function exploreFilterFields(options,chosen={}){
 const labels=exploreFacetLabels(),loc=publicLoc;
 const opts=key=>'<option value="">'+loc('All','Todo','Усі')+'</option>'+options[key].map(value=>'<option value="'+esc(value)+'"'+(chosen[key]===value?' selected':'')+'>'+esc(translateText(value,state.lang))+'</option>').join('');
 return (options.direction?.length?'<label>'+labels.direction+'<select class="field" id="studentExploreDirection" data-explore-facet-field="direction">'+opts('direction')+'</select></label>':'')+(options.level?.length?'<label>'+labels.level+'<select class="field" id="studentExploreLevel" data-explore-facet-field="level">'+opts('level')+'</select></label>':'')+(options.equipment?.length?'<label>'+labels.equipment+'<select class="field" id="studentExploreEquipment" data-explore-facet-field="equipment">'+opts('equipment')+'</select></label>':'');
}
function studentExploreMarkup(model){
 const loc=publicLoc,view=exploreViewFor(state.user),discovery=exploreDiscovery(model);
 const {owned,priceOK,bundleReady,bundleOwned}=discovery;
 const labels={all:loc('All','Todo','Усі'),classes:loc('Classes','Clases','Уроки'),bundles:loc('Bundles','Paquetes','Комплекти'),mentorship:loc('Mentorship','Mentoría','Менторство')};
 const thumbnail=(url,glyph)=>icon(glyph,22)+(url?'<img data-lesson-artwork src="'+esc(url)+'" alt="" loading="lazy" decoding="async">':'');
 const row=({kind,title,href,cover,meta='',status='',statusKind='',words=[],tags='',direction='',level='',equipment='',purchase='',ready=true,glyph='chevron-right',action=''})=>{
  const tile=['classes','bundles'].includes(kind),terms=[title,...words,...words.map(v=>translateText(v,state.lang))].filter(Boolean);
  const statusMarkup=status?'<strong class="student-explore-status" data-explore-status="'+statusKind+'">'+status+'</strong>':'';
  const titleMarkup='<h3 data-no-i18n><span class="student-explore-title">'+esc(title)+'</span></h3>';
  return '<a class="student-explore-row" href="'+esc(href)+'"'+(purchase?' data-explore-purchase="'+esc(purchase)+'" aria-haspopup="dialog"':'')+' data-explore-item="'+esc(terms.join(' '))+'" data-explore-kind="'+esc(kind)+'" data-explore-tags="'+esc(tags)+'" data-explore-direction="'+esc(direction)+'" data-explore-level="'+esc(level)+'" data-explore-equipment="'+esc(equipment)+'" data-explore-ready="'+ready+'"'+(tile?'':' aria-label="'+esc(title)+(action?' · '+action:'')+'"')+'><span class="student-explore-cover" aria-hidden="true">'+cover+'</span><div class="student-explore-copy">'+(kind==='course'?meta:'')+titleMarkup+(kind==='course'?'':meta)+(tile?'<div class="student-explore-card-footer">'+statusMarkup+'<span class="student-explore-card-action" aria-hidden="true">'+icon(glyph,19)+'</span></div>':statusMarkup)+'</div>'+(!tile?'<span class="student-explore-inline-action" aria-hidden="true">'+icon('arrow-right',20)+'</span>':'')+'</a>';
 };
 const listedReady=l=>l.playback_ready===true&&(l.free||owned.has(Number(l.id))||priceOK(l));
 const lessonRows=[...discovery.lessons].sort((a,b)=>Number(listedReady(b))-Number(listedReady(a))||Number(listedReady(b)&&!!b.free)-Number(listedReady(a)&&!!a.free)).map(l=>{
  const id=Number(l.id),hasAccess=owned.has(id),free=Boolean(l.free),ready=l.playback_ready===true,priced=priceOK(l),sell=ready&&!hasAccess&&!free&&priced&&l.sale_paused!==1;
  const statusKind=!ready?'unavailable':free?'free':hasAccess?'owned':priced?'price':'unavailable';
  return row({kind:'classes',title:stripFreeDemoSuffix(String(l.title||'')),href:ready&&(hasAccess||free)?'#/study/'+id:'#/lesson/'+id+'?from=explore',purchase:sell?'lesson:'+id:'',cover:thumbnail(lessonArtwork(l),'image'),meta:lessonDetailMetadata(l),status:!ready?loc('Video not available yet','Vídeo aún no disponible','Відео поки недоступне'):free?loc('Free','Gratis','Безкоштовно'):hasAccess?loc('In your library','En tu biblioteca','У бібліотеці'):priced?money(l.price):loc('Price unavailable','Precio no disponible','Ціна недоступна'),statusKind,words:[l.category,l.level,l.kind,l.equipment,l.focus].filter(Boolean),tags:l.tags||'',direction:l.category||'',level:l.level||'',equipment:l.equipment||'',ready:ready&&(hasAccess||free||sell),glyph:!ready||(!hasAccess&&!free&&!sell)?'lock':hasAccess||free?'play':'shopping-bag'});
 });
 const courseRows=state.courses.map(c=>{
  const enrolled=model.enrollments.has(Number(c.id)),art=state.lessons.find(l=>Number(l.course_id)===Number(c.id)&&lessonArtwork(l));
  return row({kind:'course',title:c.title,href:enrolled?'#/account?tab=lessons':'#/'+courseRoute(c),cover:thumbnail(art?lessonArtwork(art):'','book-open'),meta:'<small class="student-explore-program-label">'+loc('Complete program','Programa completo','Повна програма')+'</small>',status:enrolled?loc('In your library','En tu biblioteca','У бібліотеці'):'',statusKind:'owned',action:enrolled?loc('Open library','Abrir biblioteca','До бібліотеки'):loc('View program','Ver programa','Переглянути програму'),words:[c.description||'']});
 });
 const bundleRows=[...discovery.bundles].sort((a,b)=>Number(bundleReady(b))-Number(bundleReady(a))).map(b=>{
  const ready=bundleReady(b),hasAccess=bundleOwned(b),priced=priceOK(b),sell=ready&&!hasAccess&&priced,art=b.lesson_ids.map(id=>state.lessons.find(l=>Number(l.id)===Number(id))).find(l=>lessonArtwork(l));
  return row({kind:'bundles',title:b.title,href:hasAccess?'#/account?tab=lessons':'#/bundle/'+Number(b.id)+'?from=explore',purchase:sell?'bundle:'+Number(b.id):'',cover:thumbnail(art?lessonArtwork(art):'','layers')+(!art?mediaInline('shop_bundle','bundle-cover-image'):''),
   meta:'<p class="meta">'+esc(b.lesson_ids.length)+' '+loc('classes','clases','уроків')+'</p>',status:hasAccess?loc('In your library','En tu biblioteca','У бібліотеці'):!ready?loc('Video not available yet','Vídeo aún no disponible','Відео поки недоступне'):priced?money(b.price):loc('Price unavailable','Precio no disponible','Ціна недоступна'),statusKind:hasAccess?'owned':sell?'price':'unavailable',words:[b.direction,b.description].filter(Boolean),direction:b.direction||'',ready:ready&&(hasAccess||sell),glyph:hasAccess?'book-open':sell?'shopping-bag':'lock'});
 });
 const mentor=row({kind:'mentorship',title:state.lang==='uk'?'Персональний розбір':state.lang==='es'?'Revisión personal':'Personal feedback',href:'#/mentorship',cover:icon('user-round',22),meta:'<p class="meta">Basic · Deep</p>',words:['Mentorship Basic Deep']});
 const section=(kind,title,rows,viewAll=false)=>rows.length?'<section class="student-explore-section" data-explore-section="'+kind+'">'+(title?'<div class="student-explore-section-head"><h3>'+title+'</h3>'+(viewAll?'<button type="button" data-explore-category="'+kind+'">'+loc('View all','Ver todo','Усі')+icon('arrow-right',15)+'</button>':'')+'</div>':'')+'<div class="student-explore-list">'+rows.join('')+'</div></section>':'';
 const filterLabel=loc('Filters','Filtros','Фільтри'),searchLabel=loc('Search','Buscar','Пошук'),options=exploreFacetOptions(discovery.facets,view.category);
 return '<section class="student-explore" id="studentExplore"><div class="student-explore-heading"><h2>'+loc('Catalog','Catálogo','Каталог')+'</h2><div class="student-explore-actions"><button type="button" class="student-explore-icon" id="studentExploreSearchToggle" aria-label="'+searchLabel+'" aria-controls="studentExploreSearchPanel" aria-expanded="'+Boolean(view.searchOpen||view.query)+'">'+icon('search',22)+'</button><button type="button" class="student-explore-icon" id="studentExploreFilterToggle" aria-label="'+filterLabel+'" aria-haspopup="dialog" aria-controls="studentExploreFilter">'+icon('sliders-horizontal',22)+'</button></div></div><div class="student-explore-search" id="studentExploreSearchPanel"'+(view.searchOpen||view.query?'':' hidden')+'><input id="studentExploreSearch" class="field" type="search" maxlength="120" aria-label="'+searchLabel+'" placeholder="'+loc('Search classes, courses and bundles','Buscar clases, cursos y paquetes','Пошук уроків, курсів і комплектів')+'" value="'+esc(view.query)+'"></div><nav class="student-explore-tabs" aria-label="'+loc('Product categories','Categorías de productos','Категорії продуктів')+'">'+Object.entries(labels).filter(([key])=>key!=='bundles'||bundleRows.length).map(([key,label])=>'<button type="button" class="student-explore-tab" data-explore-category="'+key+'" aria-pressed="'+(key===view.category)+'">'+label+'</button>').join('')+'</nav><div class="student-explore-applied" hidden data-no-action-icon></div><p class="student-explore-count" role="status" hidden></p>'+section('course','',courseRows)+section('classes',loc('Video classes','Videoclases','Відеоуроки'),lessonRows,true)+section('bundles',labels.bundles,bundleRows,true)+section('mentorship',labels.mentorship,[mentor])+'<div class="student-explore-empty-state" hidden>'+studentFilterEmpty(loc('No matching products. Try changing your search or filters.','No hay productos coincidentes. Cambia la búsqueda o los filtros.','Нічого не знайдено. Змініть пошук або фільтри.'),{className:'student-explore-empty',announce:true})+'<button type="button" class="btn btn-outline" data-explore-clear>'+loc('Clear search and filters','Borrar búsqueda y filtros','Очистити пошук і фільтри')+'</button></div><dialog id="studentExploreFilter" class="student-explore-filter" aria-labelledby="studentExploreFilterTitle"><div class="student-explore-filter-head"><h3 id="studentExploreFilterTitle">'+filterLabel+'</h3>'+studentDialogClose(loc('Close','Cerrar','Закрити'),'data-explore-close')+'</div><p class="student-explore-filter-scope">'+loc('Filter video classes','Filtrar videoclases','Фільтрувати відеоуроки')+'</p><div class="student-explore-filter-fields">'+exploreFilterFields(options,view.facets)+'</div><div class="student-explore-filter-footer"><button type="button" class="btn btn-outline" data-explore-reset>'+loc('Reset','Restablecer','Скинути')+'</button><button type="button" class="btn btn-red" data-explore-apply>'+loc('Apply filters','Aplicar filtros','Застосувати')+'</button></div></dialog></section>';
}

function bundlePlayable(item){return item.lesson_ids.length>0&&item.lesson_ids.every(id=>state.lessons.some(l=>Number(l.id)===Number(id)&&l.playback_ready!==false))}
function openStudentPurchase(ref,trigger){
 const [kind,rawId]=String(ref).split(':'),id=Number(rawId),bundle=kind==='bundle';
 if(!['lesson','bundle'].includes(kind)||!Number.isSafeInteger(id)||id<1)return;
 if(state.user?.role==='admin'){location.hash='#/'+kind+'/'+id;return}
 const item=(bundle?state.bundles:state.lessons).find(x=>Number(x.id)===id);if(!item)return;
 if(catalogAccessUnknown()&&(bundle||!item.free)){notice(catalogAccessMessage());return}
 const {owns,ownedBundle}=cartOwnership();
 const free=!bundle&&!!item.free,owned=state.user?.role==='student'&&(bundle?(ownedBundle(item)||item.lesson_ids.length>0&&item.lesson_ids.every(lid=>{const l=state.lessons.find(x=>Number(x.id)===Number(lid));return l&&(l.free||catalogOwned(l))})):owns(item)||catalogOwned(item));
 if(!bundle&&item.sale_paused===1&&!owned){notice(t('This class is not currently sold separately','Esta clase no se vende por separado'));return}
 if((!bundle&&item.playback_ready===false)||(bundle&&!bundlePlayable(item))){notice(t('Video not available yet','Vídeo aún no disponible'));return}
 if(owned||(state.user?.role==='student'&&free)){location.hash=bundle?'#/account?tab=lessons':'#/study/'+id;return}
 if(!free&&(!Number.isSafeInteger(item.price)||item.price<0))return;
 const loc=(en,es,uk)=>esc(state.lang==='uk'?uk:state.lang==='es'?es:en);
 const title=String(item.title||'').replace(/\s*\(Free Demo\)\s*$/i,''),art=bundle?'':lessonArtwork(item),clip=bundle?'':publicClip(item);
 if(!bundle)practice().visit('recent',id);
 const media=clip?'<video controls playsinline preload="none" '+(art?'poster="'+esc(art)+'" ':'')+'src="'+esc(clip)+'" aria-label="'+loc('Class preview','Vista previa','Прев’ю уроку')+'"></video>':bundle?bundleArtwork(item):icon('play',24)+(art?'<img data-lesson-artwork src="'+esc(art)+'" alt="" decoding="async">':'');
 const dialog=document.createElement('dialog');dialog.className='student-purchase-sheet';dialog.setAttribute('aria-labelledby','studentPurchaseTitle');
 const destination=free?'#/study/'+id:'#/checkout?buy='+kind+':'+id;
 dialog.innerHTML='<div class="student-purchase-grip" aria-hidden="true"></div><div class="student-purchase-head"><small>'+(bundle?loc('Bundle','Paquete','Комплект'):loc('Video class','Videoclase','Відеоурок'))+'</small>'+studentDialogClose(loc('Close','Cerrar','Закрити'),'data-purchase-close')+'</div><div class="student-purchase-body"><div class="student-purchase-media student-explore-cover">'+media+'</div><h2 id="studentPurchaseTitle">'+esc(title)+'</h2>'+(bundle?'<p class="meta">'+item.lesson_ids.length+' '+loc('classes','clases','уроків')+'</p>':publicLessonMetadata(item))+(item.description?'<p class="student-purchase-description">'+esc(item.description)+'</p>':'')+(free&&!state.user?'<p class="lesson-landing-signin">'+loc('Free account. No payment required.','Cuenta gratuita. No se requiere pago.','Безкоштовний акаунт. Без оплати.')+' <button class="lesson-signin-link" type="button" data-purchase-login>'+loc('Log in','Iniciar sesión','Увійти')+'</button></p>':'')+'</div><footer class="student-purchase-footer"><p class="student-purchase-price">'+(free?loc('Free','Gratis','Безкоштовно'):money(item.price))+'</p><div class="student-purchase-actions'+(free?' is-free':'')+'"><button type="button" class="btn btn-red" data-purchase-now>'+(free?loc('Get free access','Acceso gratuito','Отримати безкоштовний доступ'):loc('Buy now','Comprar ahora','Купити зараз'))+'</button>'+(!free?'<button type="button" class="student-purchase-bag" data-purchase-bag></button>':'')+'</div></footer>';
 (trigger.closest('.student-explore')||app).append(dialog);
 const bag=dialog.querySelector('[data-purchase-bag]');
 const inBag=()=>bundle?state.bundleCart.includes(id):state.cart.includes(id)||state.bundleCart.some(bid=>state.bundles.find(b=>b.id===bid)?.lesson_ids.includes(id));
 const sync=()=>{if(!bag)return;const added=inBag();bag.classList.toggle('is-added',added);bag.innerHTML=icon(added?'check':'shopping-bag',22);const label=added?loc('In bag','En la cesta','У кошику'):loc('Add to bag','Añadir a la cesta','Додати в кошик');bag.setAttribute('aria-label',label);bag.title=label;bag.setAttribute('aria-pressed',String(added))};
 sync();
 dialog.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b?.hasAttribute('data-purchase-close')){dialog.close();return}
  if(b?.hasAttribute('data-purchase-now')){if(free&&!state.user){ux.track('free_entry');dialog.close();beginLogin({hash:destination},true);return}if(state.user?.role==='student'){dialog.close();location.hash=destination;return}dialog.querySelector('video')?.pause();dialog.classList.add('purchase-auth-choice');dialog.innerHTML='<div class="student-purchase-grip" aria-hidden="true"></div><div class="student-purchase-head"><small>'+esc(title)+'</small>'+studentDialogClose(loc('Close','Cerrar','Закрити'),'data-purchase-close')+'</div><div class="student-purchase-body"><h2 id="studentPurchaseTitle">'+loc('Welcome to LEGWORK','Bienvenida a LEGWORK','Вітаємо в LEGWORK')+'</h2><p class="student-purchase-description">'+loc('Create an account to access your classes and track your progress.','Crea una cuenta para acceder a tus clases y seguir tu progreso.','Створи акаунт, щоб отримати доступ до уроків і відстежувати прогрес.')+'</p></div><div class="purchase-auth-actions"><button type="button" class="btn btn-red" data-purchase-register>'+loc('Create an account','Crear una cuenta','Створити акаунт')+'</button><button type="button" class="btn btn-outline" data-purchase-login>'+loc('Log in','Iniciar sesión','Увійти')+'</button></div>';dialog.querySelector('[data-purchase-register]')?.focus();return}
  if(b?.hasAttribute('data-purchase-register')||b?.hasAttribute('data-purchase-login')){const register=b.hasAttribute('data-purchase-register');dialog.close();beginLogin({hash:destination},register);return}
  if(b&&b===bag){
   if(inBag()){dialog.close();showCart();return}
   if(bundle&&state.bundleCart.some(bid=>state.bundles.find(x=>x.id===bid)?.lesson_ids.some(lid=>item.lesson_ids.includes(lid)))){notice(t('This bundle overlaps another bundle already in your bag','Este paquete coincide con otro de tu cesta'));return}
   const remaining=bundle?state.cart.filter(lid=>!item.lesson_ids.includes(lid)):state.cart;
   if(remaining.length+state.bundleCart.length>=30){notice(t('Maximum 30 items per purchase request','Máximo 30 artículos por solicitud'));return}
   if(bundle){state.cart=remaining;state.bundleCart.push(id)}else state.cart.push(id);
   updateCart();sync();notice(t('Added to bag','Añadido a la cesta'),'success');return;
  }
  if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}
 });
 dialog.addEventListener('close',()=>{dialog.querySelector('video')?.pause();dialog.remove();if(trigger.isConnected)trigger.focus({preventScroll:true})},{once:true});
 dialog.showModal();
}

function bindStudentExplore(root,model){
 if(!root)return;
 const user=state.user,hash=location.hash,view=exploreViewFor(user),discovery=exploreDiscovery(model),loc=publicLoc;
 const search=root.querySelector('#studentExploreSearch'),searchPanel=root.querySelector('#studentExploreSearchPanel'),searchToggle=root.querySelector('#studentExploreSearchToggle'),filterToggle=root.querySelector('#studentExploreFilterToggle'),dialog=root.querySelector('#studentExploreFilter'),fields=dialog.querySelector('.student-explore-filter-fields'),applied=root.querySelector('.student-explore-applied'),countNode=root.querySelector('.student-explore-count');
 const live=()=>root.isConnected&&state.user===user&&location.hash===hash;
 const options=()=>exploreFacetOptions(discovery.facets,view.category);
 const snapshotY=()=>{if(live())view.y=Math.max(0,window.scrollY)};
 const restoreY=view.y;
 const refresh=()=>{
  if(!live())return;
  view.query=search.value.slice(0,120);
  if(!exploreCategories.includes(view.category)||!root.querySelector('.student-explore-tab[data-explore-category="'+view.category+'"]')){view.category='all';view.facets={}}
  const choices=options(),labels=exploreFacetLabels();
  view.facets=Object.fromEntries(Object.entries(view.facets).filter(([key,value])=>choices[key]?.includes(value)));
  const selected=Object.entries(view.facets),match=catalogSearch(view.query),active=!!view.query.trim()||selected.length>0;
  const limit=innerWidth>=1100?4:innerWidth>=680?3:2;
  let count=0;
  for(const group of root.querySelectorAll('[data-explore-section]')){
   let visible=0,matching=0;
   for(const item of group.querySelectorAll('[data-explore-item]')){
    const data=item.dataset;
    const matches=(view.category==='all'||view.category===data.exploreKind)&&match(data.exploreItem,data.exploreTags||'')&&(!selected.length||(data.exploreReady==='true'&&selected.every(([key,value])=>data['explore'+key[0].toUpperCase()+key.slice(1)]===value)));
    if(matches)matching++;
    item.hidden=!matches||(view.category==='all'&&!active&&['classes','bundles'].includes(data.exploreKind)&&matching>limit);
    if(!item.hidden)visible++;
   }
   group.hidden=!visible;count+=visible;
   const more=group.querySelector('.student-explore-section-head [data-explore-category]');if(more)more.hidden=view.category!=='all'||matching<=limit||active;
  }
  const empty=root.querySelector('.student-explore-empty-state');empty.hidden=count>0;empty.querySelector('.student-explore-empty').hidden=count>0;
  empty.querySelector('[data-explore-clear]').hidden=!active&&view.category==='all';
  root.querySelectorAll('.student-explore-tab').forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.exploreCategory===view.category)));
  filterToggle.hidden=!Object.values(choices).some(values=>values.length);
  filterToggle.dataset.filterActive=String(selected.length>0);
  filterToggle.setAttribute('aria-label',explicitCopy(state.lang,'Filters','Filtros','Фільтри')+(selected.length?' · '+selected.length:''));
  // Keep the selected controls visible outside the dialog, without a giant
  // filter panel or count for the intentionally truncated overview shelves.
  applied.hidden=!selected.length;
  const activeChip=document.activeElement?.closest?.('[data-explore-remove]')?.dataset.exploreRemove;
  applied.innerHTML=selected.map(([key,value])=>'<button type="button" class="student-explore-chip" data-explore-remove="'+key+'" aria-label="'+loc('Remove filter','Quitar filtro','Видалити фільтр')+': '+labels[key]+' · '+esc(translateText(value,state.lang))+'"><span>'+labels[key]+': '+esc(translateText(value,state.lang))+'</span>'+icon('x',16)+'</button>').join('')+(selected.length>1?'<button type="button" class="student-explore-clear" data-explore-clear-facets>'+loc('Clear all','Borrar todo','Очистити все')+'</button>':'');
  if(activeChip)applied.querySelector('[data-explore-remove="'+activeChip+'"]')?.focus({preventScroll:true});
  countNode.hidden=!active;countNode.textContent=active?count+' '+explicitCopy(state.lang,'results','resultados','результатів'):'';
 };
 root.addEventListener('click',e=>{
  const link=e.target.closest('[data-explore-item]');if(link)snapshotY();
  if(!link?.hasAttribute('data-explore-purchase')||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
  e.preventDefault();openStudentPurchase(link.dataset.explorePurchase,link);
 });
 search.addEventListener('input',refresh);
 root.addEventListener('click',e=>{
  const button=e.target.closest('button');if(!button||!root.contains(button))return;
  if(button.dataset.exploreCategory&&exploreCategories.includes(button.dataset.exploreCategory)){
   if(view.category!==button.dataset.exploreCategory){view.category=button.dataset.exploreCategory;view.facets={}}
   refresh();
   if(!button.classList.contains('student-explore-tab')){const tab=root.querySelector('.student-explore-tab[aria-pressed=true]');tab?.focus({preventScroll:true});root.scrollIntoView({block:'start',behavior:'instant'})}
   return;
  }
  if(button===searchToggle){searchPanel.hidden=!searchPanel.hidden;view.searchOpen=!searchPanel.hidden;button.setAttribute('aria-expanded',String(view.searchOpen));if(searchPanel.hidden){search.value='';refresh()}else search.focus();return}
  if(button===filterToggle&&!filterToggle.hidden){fields.innerHTML=exploreFilterFields(options(),view.facets);dialog.querySelector('.student-explore-filter-scope').textContent=explicitCopy(state.lang,...(view.category==='bundles'?['Filter bundles','Filtrar paquetes','Фільтрувати комплекти']:['Filter video classes','Filtrar videoclases','Фільтрувати відеоуроки']));dialog.showModal();return}
  if(button.hasAttribute('data-explore-close')){dialog.close();return}
  if(button.hasAttribute('data-explore-reset')){fields.querySelectorAll('select').forEach(select=>select.value='');return}
  if(button.hasAttribute('data-explore-apply')){
   const selected=Object.fromEntries([...fields.querySelectorAll('[data-explore-facet-field]')].filter(select=>options()[select.dataset.exploreFacetField]?.includes(select.value)).map(select=>[select.dataset.exploreFacetField,select.value]));
   if(Object.keys(selected).length&&view.category==='all')view.category='classes';
   view.facets=selected;dialog.close();refresh();return;
  }
  if(button.dataset.exploreRemove||button.hasAttribute('data-explore-clear-facets')){
   if(button.dataset.exploreRemove)delete view.facets[button.dataset.exploreRemove];else view.facets={};
   refresh();(applied.querySelector('button')||filterToggle).focus({preventScroll:true});return;
  }
  if(button.hasAttribute('data-explore-clear')){
   search.value='';view.facets={};view.category='all';refresh();root.querySelector('.student-explore-tab[aria-pressed=true]')?.focus({preventScroll:true});
  }
 });
 dialog.addEventListener('close',()=>{if(live())(filterToggle.hidden?root.querySelector('.student-explore-tab[aria-pressed=true]'):filterToggle)?.focus({preventScroll:true})});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close()}});
 const onResize=()=>{if(live())refresh()};
 window.addEventListener('resize',onResize);window.addEventListener('scroll',snapshotY,{passive:true});
 root._disposeExplore=()=>{window.removeEventListener('resize',onResize);window.removeEventListener('scroll',snapshotY)};
 refresh();
 if(restoreY>0)requestAnimationFrame(()=>{if(live())window.scrollTo({top:restoreY,behavior:'instant'})});
}

let accountRenderSequence=0;
const profileWrites=new WeakSet();
function studentShell(body,tab,preview=false,overviewHeaderActions=''){
 const nav=['overview','lessons','explore','homework','reviews','achievements','orders','profile',...(state.user.role==='admin'?['admin']:[]),...(state.features?.staff&&(state.user.staff||state.user.staff_mfa)?['staff']:[])];
 const tr=(en,es,uk)=>explicitCopy(state.lang,en,es,uk);
 const navNames={overview:tr('Overview','Resumen','Огляд'),lessons:tr('My library','Mi biblioteca','Моя бібліотека'),explore:tr('Catalog','Catálogo','Каталог'),homework:tr('Homework','Tareas','Домашні завдання'),reviews:tr('Mentorship','Mentoría','Менторство'),achievements:tr('Achievements','Logros','Досягнення'),orders:tr('Purchases','Compras','Покупки'),profile:tr('Profile','Perfil','Профіль'),admin:'Admin Studio',staff:tr('Staff workspace','Área de trabajo','Робочий простір')};
 const mobileNavNames={homework:tr('Homework','Tareas','Завдання'),overview:tr('Home','Inicio','Головна'),lessons:tr('Library','Biblioteca','Бібліотека'),explore:navNames.explore,profile:navNames.profile,achievements:tr('Awards','Logros','Нагороди')};
 const mainNav=['overview','lessons','explore','homework','profile'],navItem=n=>'<button type="button" data-tab="'+n+'" aria-label="'+esc(navNames[n])+'" class="'+(n===tab?'active':'')+'" '+(n===tab?'aria-current="page"':'')+'>'+workspaceIcon(n)+'<span'+(mobileNavNames[n]?' data-mobile-label="'+esc(mobileNavNames[n])+'"':'')+'>'+esc(navNames[n])+'</span></button>';
 return '<div class="cabinet">'+headerMarkup('student-topbar',{brand:schoolBrand,context:'<span class="student-topbar-title">'+esc(navNames[tab]||navNames.overview)+'</span>',actions:(preview?headerIcon('#/admin/overview','layout-grid',state.lang==='uk'?'До Studio':t('Return to Studio','Volver a Studio')):'<button type="button" class="shared-header-action" data-open-student-bag aria-label="'+esc(tr('Shopping bag','Cesta de compra','Кошик'))+'">'+icon('shopping-bag',22)+'</button>')+overviewHeaderActions+(tab==='overview'?'<a class="shared-header-action overview-avatar" href="#/account?'+(preview?'preview=student&':'')+'tab=profile" aria-label="'+esc(tr('Profile','Perfil','Профіль'))+'">'+esc(String(state.user.name||'?').trim().slice(0,1).toUpperCase()||'?')+'</a>':'')+headerIcon('#/','external-link',tr('View website','Ver sitio web','Перейти на сайт'))+'<details class="student-more-menu"><summary aria-label="'+esc(tr('More sections','Más secciones','Інші розділи'))+'" title="'+esc(tr('More sections','Más secciones','Інші розділи'))+'">'+icon('ellipsis',22)+'</summary><div class="student-more-items">'+nav.filter(n=>!mainNav.includes(n)&&n!=='orders').map(navItem).join('')+'</div></details>'})+'<aside class="cabinet-nav" aria-label="'+tr('Account navigation','Navegación de cuenta','Навігація кабінету')+'"><div class="cabinet-identity"><span class="cabinet-avatar" aria-hidden="true">'+esc(String(state.user.name||'?').trim().slice(0,1).toUpperCase())+'</span><div><strong>'+esc(state.user.name||'')+'</strong><small>'+tr('My learning space','Mi espacio de aprendizaje','Мій навчальний простір')+'</small></div></div>'+'<div class="cabinet-primary-nav">'+mainNav.map(navItem).join('')+'</div><div class="cabinet-extra-nav">'+nav.filter(n=>!mainNav.includes(n)&&n!=='orders').map(navItem).join('')+'</div>'+'</aside><div class="cabinet-main" data-student-section="'+esc(tab)+'">'+(preview?'<p class="student-preview-notice" role="status">'+esc(state.lang==='uk'?'Перегляд кабінету учениці · без змін даних':t('Student preview · sample access, read-only','Vista de estudiante · acceso de ejemplo, solo lectura'))+'</p><div inert>'+body+'</div>':body)+'</div></div>';
}
async function account(){
 if(!state.user){const target=validLoginReturn(location.hash)?location.hash:'#/account?tab='+encodeURIComponent(state.tab||'overview');beginLogin({hash:target});return}
 const preview=state.user.role==='admin'&&new URLSearchParams(location.hash.split('?')[1]||'').get('preview')==='student';
 if(state.user.role==='admin'&&!preview){const group=state.tab==='profile'?'system':'overview';history.replaceState(history.state,'','/#/admin/'+group);return openAdminWorkspace(group)}
 const renderSequence=++accountRenderSequence,expectedHash=location.hash,expectedUser=state.user,tab=state.tab;
 if(tab==='orders')state.purchaseActionContext=null;
 const current=()=>renderSequence===accountRenderSequence&&location.hash===expectedHash&&state.user===expectedUser&&state.tab===tab;
 let overviewHeaderActions='';
 const shell=body=>studentShell(body,tab,preview,overviewHeaderActions);
 if(tab==='staff'&&state.features?.staff&&(state.user.staff||state.user.staff_mfa)){layout(shell('<h2>'+t('STAFF WORKSPACE','ÁREA DE TRABAJO')+'</h2><div id="staffMount">'+skeletonMarkup('table',t('Loading your account','Cargando tu cuenta'))+'</div>'));const {renderStaff}=await import('./staff-workspace.js?v=20261226-row-save1');if(current())await renderStaff({api,esc,t,notice,askConfirmation,root:$('#staffMount'),reload:account,assignment:state.user.staff,current,copy:(en,es,uk)=>explicitCopy(state.lang,en,es,uk)});return;}
 if(tab==='admin'){if(state.user.role!=='admin'){state.tab='overview';return account()}history.replaceState(history.state,'','/#/admin/overview');return openAdminWorkspace('overview')}
 layout(shell(skeletonMarkup(skeletonKind('account',tab),t('Loading your account','Cargando tu cuenta'))));
 const needed={
  overview:['dashboard','achievement','homeworkReviews','emailStatus'],
  lessons:['dashboard'],explore:['dashboard'],homework:['dashboard','homeworkReviews'],reviews:['dashboard','mentorshipOffers'],achievements:['achievement','certificateData','dashboard','homeworkReviews'],orders:['dashboard','paymentConfig','paymentHistory'],profile:['deletionStatus','sessionStatus','emailStatus','emailPreferences']
 }[tab]||['dashboard'];
 const endpoints={mentorshipOffers:'/mentorship/offers',dashboard:'/dashboard',achievement:'/account/achievements',homeworkReviews:'/account/homework-reviews',paymentConfig:'/payments/config',paymentHistory:'/payments/mine',emailStatus:'/account/email-status',certificateData:'/account/certificates',deletionStatus:'/account/deletion-request',sessionStatus:'/account/sessions',emailPreferences:'/account/email-preferences'};
 const sampleDashboard={enrollments:state.courses.slice(0,1).map(c=>({id:c.id,title:c.title,tier:'self'})),lessonAccess:[],progress:[],mentorships:[],orders:[]};
 const sample={mentorshipOffers:{offers:state.mentorshipOffers},dashboard:sampleDashboard,achievement:{streak:0,longest_streak:0,badges:[],completed:0,activity_days:[]},homeworkReviews:{reviews:[]},emailStatus:{verified:true},certificateData:{certificates:[]},deletionStatus:{request:null},sessionStatus:{devices:[],active_sessions:0},emailPreferences:{entries:[]},paymentConfig:{enabled:false},paymentHistory:{payments:[]}};
 const results=await Promise.allSettled(needed.map(async key=>[key,preview?sample[key]:await api(endpoints[key])]));
 if(!current())return;
 const failed=needed.filter((key,i)=>results[i].status==='rejected');
 const data=Object.fromEntries(results.filter(result=>result.status==='fulfilled').map(result=>result.value));
 // The overview is useful with the dashboard alone. Dedicated screens
 // remain fail-closed; an unavailable payment ledger is never treated as empty.
 const critical=tab==='overview'?failed.filter(key=>key==='dashboard'):tab==='orders'?failed.filter(key=>key==='dashboard'):tab==='reviews'?failed.filter(key=>key!=='mentorshipOffers'):tab==='profile'?failed.filter(key=>key!=='emailPreferences'&&key!=='emailStatus'):failed;
 if(critical.length){const error=results[needed.indexOf(critical[0])].reason;layout(shell('<div class="account-library-empty account-load-error" role="alert"><h2>'+t('Unable to load account','No se pudo cargar la cuenta')+'</h2><p>'+esc(error?.message||t('Please try again.','Inténtalo de nuevo.'))+'</p><button type="button" class="btn btn-outline" data-tab="'+tab+'">'+t('Try again','Reintentar')+'</button></div>'));return;}
 const unavailableSections=failed.length?'<div class="notice account-partial-warning" role="status"><p>'+publicLoc('Some account information could not be loaded. Your available lessons remain accessible. Missing information may be incomplete; refresh before making a payment.','No se pudo cargar toda la información de tu cuenta. Tus clases disponibles siguen accesibles. Actualiza antes de realizar un pago.','Не вдалося завантажити деякі дані акаунта. Доступні уроки залишаються доступними. Оновіть дані перед оплатою.')+'</p><button type="button" class="btn btn-outline btn-small" data-tab="'+tab+'">'+t('Refresh account','Actualizar cuenta')+'</button></div>':'';
 const paymentConfigKnown=validCheckoutConfig(data.paymentConfig),ledgerKnown=validPaymentLedger(data.paymentHistory);

 const d=data.dashboard||{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},achievement=data.achievement||{},homeworkReviews=data.homeworkReviews||{reviews:[]},paymentConfig=paymentConfigKnown?data.paymentConfig:null,paymentHistory=ledgerKnown?data.paymentHistory:{payments:[]},emailStatus=data.emailStatus,certificateData=data.certificateData||{certificates:[]},deletionStatus=data.deletionStatus,sessionStatus=data.sessionStatus;
 if(data.dashboard&&!preview){state.dashboard=d;if(tab==='explore')state.catalogAccess={user:state.user,courses:new Set(d.enrollments.map(c=>Number(c.id))),lessons:new Set(d.lessonAccess.map(Number))};}
 const libraryLessons=[...new Map([...state.lessons,...(d.archived_lessons||[])].map(l=>[Number(l.id),l])).values()];const model=studentLearningModel(libraryLessons,d,preview?'student':state.user.role),owned=model.ordered,nextOwned=model.unfinished||model.revisit;const {percent,completed:completedAccessible,total:accessibleTotal}=learningProgress(owned,d.progress);const courseNames=new Map([...state.courses,...d.enrollments].map(c=>[Number(c.id),c.title]));const availableIds=new Set(owned.map(l=>Number(l.id)));const reviews=homeworkReviews.reviews.filter(r=>availableIds.has(Number(r.lesson_id)));let body='';
if(tab==='overview'){
 const loc=(en,es,uk)=>esc(state.lang==='uk'?uk:state.lang==='es'?es:en);
 const playable=owned.filter(l=>l.playback_ready!==false),ids=new Set(playable.map(l=>Number(l.id))),purchased=model.purchased.filter(l=>ids.has(Number(l.id)));
 const done=l=>[1,true].includes(model.progress.get(Number(l.id))?.completed);
 const next=chooseResumeLesson({...model,ordered:playable,purchased},preview?[]:practice().list('studied'),null),revisit=!!next&&done(next),started=!!next&&((!preview&&practice().has('studied',Number(next.id)))||model.progress.has(Number(next.id)));
 const enrolled=next&&model.enrollments.has(Number(next.course_id)),courseRows=enrolled?(model.groups.get(Number(next.course_id))||[]):[],stats=learningProgress(courseRows,d.progress),lessonNo=next?courseRows.findIndex(l=>Number(l.id)===Number(next.id))+1:0;
 const firstName=String(state.user.name||'').trim().split(/\s+/)[0];
 const greeting=firstName?loc('Hi, ','Hola, ','Привіт, ')+esc(firstName)+(state.lang==='uk'?'!':''):loc('Welcome','Te damos la bienvenida','Вітаємо');
 const headline=!next?loc('Explore the school','Explora la escuela','Переглянути школу'):revisit?loc('Keep practising','Sigue practicando','Продовжуйте практику'):started?loc('Continue learning','Continúa aprendiendo','Продовжити навчання'):loc('Start learning','Empieza a aprender','Почати навчання');
 const cta=revisit?loc('Review lesson','Repasar clase','Повторити урок'):!purchased.length&&next?.free?loc('Start free lesson','Empezar clase gratis','Почати урок'):started?loc('Continue lesson','Continuar clase','Продовжити урок'):loc('Start lesson','Empezar clase','Почати урок');
 const art=next?lessonArtwork(next):'',target=next?'#/study/'+Number(next.id):'#/account?tab=explore';
 const duration=Number(next?.duration),meta=next?[enrolled?esc(courseNames.get(Number(next.course_id))||''):next.free&&!purchased.length?loc('Free class','Clase gratis','Безкоштовний урок'):loc('Video class','Videoclase','Відеоурок'),lessonNo?loc('Lesson','Clase','Урок')+' '+lessonNo:'',Number.isFinite(duration)&&duration>0?esc(duration)+' '+loc('min','min','хв'):''].filter(Boolean):[];
 const hero=next?'<section class="overview-resume"><h2>'+headline+'</h2><div class="overview-resume-card"><span class="overview-hero-media" aria-hidden="true"><span class="overview-hero-placeholder">'+icon('image',19)+'</span>'+(art?'<img data-lesson-artwork src="'+esc(art)+'" alt="" decoding="async" hidden>':'')+'</span><div class="overview-resume-copy"><small class="overview-lesson-meta" data-no-i18n>'+meta.map(item=>'<span>'+item+'</span>').join('<i aria-hidden="true"></i>')+'</small><h3 data-no-i18n>'+esc(stripFreeDemoSuffix(String(next.title||'')))+'</h3>'+(stats.total?'<div class="progress-bar overview-progress" role="progressbar" aria-label="'+loc('Course progress','Progreso del curso','Прогрес курсу')+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+stats.percent+'"><i style="width:'+stats.percent+'%"></i></div><div class="overview-progress-meta"><small>'+stats.completed+' / '+stats.total+' '+loc('lessons completed','clases completadas','уроків завершено')+'</small><strong>'+stats.percent+'%</strong></div>':'')+'</div><a class="btn btn-red overview-cta" href="'+target+'">'+icon('play',17)+cta+'</a></div></section>':'<section class="overview-resume overview-empty"><h2>'+headline+'</h2><p>'+loc('Find a class and begin your practice.','Encuentra una clase y empieza tu práctica.','Оберіть урок та почніть практику.')+'</p><a class="btn btn-red overview-cta" href="'+target+'">'+loc('Explore classes','Explorar clases','Переглянути уроки')+icon('arrow-right',17)+'</a></section>';
 const metrics=[],completedCount=data.achievement?achievement.completed:completedAccessible;
 if(Number.isFinite(completedCount)&&completedCount>0)metrics.push('<a class="overview-metric" href="#/account?tab=achievements">'+icon('circle-check',23)+'<strong>'+completedCount+'</strong><small>'+loc('Completed lessons','Clases completadas','Завершені уроки')+'</small></a>');
 if(data.achievement&&Number.isFinite(achievement.streak)&&achievement.streak>0)metrics.push('<a class="overview-metric overview-streak" href="#/account?tab=achievements">'+icon('flame',23)+'<strong>'+achievement.streak+' '+loc(achievement.streak===1?'day':'days',achievement.streak===1?'día':'días','дн.')+'</strong><small>'+loc('Practice streak','Racha de práctica','Серія практики')+'</small></a>');
 let week='';
 const days=achievement.activity_days,today=Date.parse(String(achievement.activity_today||'')+'T00:00:00Z');
 if(data.achievement&&achievement.activity_timezone==='UTC'&&Array.isArray(days)&&days.length&&Number.isFinite(today)){
  const dayMs=86400000,monday=today-((new Date(today).getUTCDay()+6)%7)*dayMs,active=new Set(days),fmt=new Intl.DateTimeFormat(state.lang||'en',{weekday:'short',timeZone:'UTC'}),full=new Intl.DateTimeFormat(state.lang||'en',{dateStyle:'full',timeZone:'UTC'});
  const cells=Array.from({length:7},(_,i)=>{const date=new Date(monday+i*dayMs),key=date.toISOString().slice(0,10),yes=active.has(key),future=date.getTime()>today;return '<div class="overview-week-day'+(yes?' has-activity':'')+(future?' is-future':'')+'" title="'+esc(full.format(date))+'"><small>'+esc(fmt.format(date))+'</small><span aria-label="'+(yes?loc('Activity recorded','Actividad registrada','Активність зафіксована'):future?loc('Upcoming day','Día futuro','Майбутній день'):loc('No recorded activity','Sin actividad registrada','Немає активності'))+'"'+(date.getTime()===today?' aria-current="date"':'')+'>'+(yes?icon('check',16):'·')+'</span></div>'}).join('');
  week='<section class="overview-activity"><div class="overview-section-head"><h3>'+loc('Your activity','Tu actividad','Ваша активність')+'</h3><small>'+loc('This week','Esta semana','Цього тижня')+' · UTC</small></div><a class="overview-week" href="#/account?tab=achievements" aria-label="'+loc('View activity history','Ver historial de actividad','Переглянути історію активності')+'">'+cells+'</a></section>';
 }
 const waiting=model.purchased.filter(l=>{const row=model.progress.get(Number(l.id)),e=model.enrollments.get(Number(l.course_id));return e?.tier==='guru'&&(!Number.isFinite(e.guru_feedback_expires_at)||e.guru_feedback_expires_at>Date.now())&&done(l)&&!row?.homework_url});
 const actions=[];
 const action=(href,glyph,title,subtitle)=>'<a class="overview-action" href="'+esc(href)+'"><span class="overview-action-icon">'+icon(glyph,22)+'</span><span class="overview-action-copy"><strong>'+title+'</strong><small>'+subtitle+'</small></span>'+icon('chevron-right',18)+'</a>';
 if(waiting.length)actions.push(action('#/study/'+Number(waiting[0].id)+'?tab=homework','clipboard-check',loc('Homework','Tareas','Домашні завдання'),waiting.length+' '+loc('to submit','por entregar','до здачі')));
 if(reviews.length)actions.push(action('#/account?tab=homework','message-circle',loc('Homework feedback','Comentarios de tareas','Відгуки до завдань'),reviews.length+' '+loc('reviews','comentarios','відгуків')));
 if(d.mentorships.length)actions.push(action('#/account?tab=reviews','message-circle',loc('Mentorship','Mentoría','Менторство'),loc('View your requests and feedback','Ver solicitudes y comentarios','Переглянути запити та відгуки')));

 const tools=(data.achievement?'<a class="overview-achievements" href="#/account?tab=achievements"><span class="overview-tool-icon">'+icon('trophy',22)+'</span><span>'+loc('View your achievements','Ver tus logros','Мої досягнення')+'</span>'+icon('chevron-right',18)+'</a>':'')+(state.user.role==='student'?'<details class="student-practice-tools"><summary><span class="overview-tool-icon">'+icon('sliders-horizontal',22)+'</span><span>'+loc('Practice tools','Herramientas de práctica','Інструменти практики')+'</span>'+icon('chevron-down',18)+'</summary><section id="dailyPracticeMount"></section><section id="practiceActivityMount"></section><section id="reviewMapMount"></section></details>':'');
 body='<div class="student-overview"><header class="overview-welcome" data-no-i18n><h1>'+greeting+'</h1><p>'+loc('Ready for your next practice?','¿Lista para tu próxima práctica?','Готові до наступної практики?')+'</p></header>'+overviewVerificationMarkup(emailStatus)+unavailableSections+hero+(metrics.length?'<div class="overview-metrics">'+metrics.join('')+'</div>':'')+week+(actions.length?'<section class="overview-actions">'+actions.join('')+'</section>':'')+(tools?'<section class="overview-tools" aria-label="'+loc('More learning tools','Más herramientas de aprendizaje','Додаткові інструменти')+'">'+tools+'</section>':'')+'</div>';
}
if(tab==='orders'){
 const actionsKnown=paymentConfigKnown&&ledgerKnown&&Array.isArray(d.orders);
 state.purchaseActionContext=actionsKnown?{user:expectedUser,hash:expectedHash}:null;
 body=(!actionsKnown?'<div class="notice" role="status"><p>'+t('Payment information could not be verified. Review your purchases, and refresh before making or cancelling a payment request.','No pudimos comprobar la información de pago. Revisa tus compras y actualiza antes de pagar o cancelar una solicitud.')+'</p><button type="button" class="btn btn-outline btn-small" data-tab="orders">'+t('Retry checks','Volver a comprobar')+'</button></div>':'')+studentPurchasesMarkup({...d,orders:Array.isArray(d.orders)?d.orders:[]},courseNames,model,paymentHistory.payments,paymentConfig,actionsKnown);
}
if(tab==='explore')body=studentExploreMarkup(model);
if(tab==='lessons')body='<div id="studentLibraryMount" data-library-owner="'+Number(state.user.id)+'">'+studentLibraryMarkup(model,d.progress,courseNames,d.orders,new Set((d.archived_lessons||[]).map(l=>Number(l.id))))+'</div>'+(state.user.role==='student'?'<section id="practiceCollectionsMount"></section>':'');
if(tab==='homework')body=studentHomeworkMarkup(model,reviews,courseNames);
if(tab==='reviews'){const offers=Array.isArray(data.mentorshipOffers?.offers)?data.mentorshipOffers.offers:[];state.mentorshipOffers=offers;body=studentMentorshipMarkup(d.mentorships,offers,preview);}
if(tab==='achievements'){
 const progressCards=d.enrollments.map(c=>{
  const rows=model.groups.get(Number(c.id))||[],stats=learningProgress(rows,d.progress);
  const label=c.tier==='guru'?t('Guru: completed lessons and approved homework','Guru: clases completadas y tareas aprobadas'):t('Independent: complete all lessons; school approval follows','Independent: completa todas las clases; la escuela confirma el certificado');
  const approved=rows.filter(l=>reviews.some(r=>Number(r.lesson_id)===Number(l.id)&&[true,1].includes(r.approved))).length;
  return '<article class="ux-certificate-progress"><strong>'+esc(c.title||courseNames.get(Number(c.id))||'')+'</strong><p>'+esc(label)+'</p><progress max="'+Math.max(1,stats.total)+'" value="'+stats.completed+'"></progress><small>'+stats.completed+' / '+stats.total+' '+t('lessons completed','clases completadas')+(c.tier==='guru'?' · '+approved+' / '+stats.total+' '+t('approved','aprobadas'):'')+'</small></article>';
 }).join('');
 body=achievementMarkup(achievement,{t,esc,lang:state.lang})+(progressCards?'<section class="ux-certificate-progress-list"><h3>'+t('Certificate progress','Progreso del certificado')+'</h3>'+progressCards+'</section>':'')+'<section class="achievement-certificates"><div class="account-section-head"><h3>'+(state.lang==='uk'?'Сертифікати':t('Certificates','Certificados'))+'</h3></div>'+studentCertificatesMarkup(certificateData.certificates)+'</section>';}
if(tab==='profile'){
 const deviceRows=Array.isArray(sessionStatus.devices)?sessionStatus.devices.map((device,index)=>'<div class="student-setting-row"><div><strong>'+esc(device.label)+(device.current?' · '+t('This device','Este dispositivo'):'')+'</strong><p>'+ (device.trusted?t('Trusted session','Sesión de confianza'):t('Signed in','Sesión iniciada'))+'</p></div><select class="field" name="device_action" aria-label="'+esc(t('Device action','Acción del dispositivo')+' '+(index+1)+' · '+String(device.label||'')+(device.current?' · '+t('This device','Este dispositivo'):''))+'" data-device-choice="'+esc(device.id)+'"><option value="">'+t('Choose action','Elegir acción')+'</option>'+(device.current&&!device.trusted?'<option value="trust">'+t('Trust this session','Confiar en esta sesión')+'</option>':'')+(device.trusted?'<option value="untrust">'+t('Remove trust','Quitar confianza')+'</option>':'')+(!device.current?'<option value="revoke">'+t('Sign out','Cerrar sesión')+'</option>':'')+'</select></div>').join(''):'';
 const closure=deletionStatus.request,entries=data.emailPreferences?.entries,dialog=(id,title,form)=>'<dialog class="student-profile-dialog studio-student-modal" id="'+id+'" aria-label="'+esc(title)+'"><div class="student-profile-modal-content"><header><h3>'+title+'</h3>'+studentDialogClose(esc(t('Close','Cerrar')),'data-profile-close')+'</header>'+form+'</div></dialog>',setting=(title,value,action,icon='profile')=>'<section class="student-setting-row">'+workspaceIcon(icon)+'<div><h3>'+title+'</h3>'+(value?'<p>'+value+'</p>':'')+'</div>'+action+'</section>',edit=(id,label)=>'<button type="button" class="profile-row-action" data-profile-dialog="'+id+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+icon('chevron-right',20)+'</button>';
 const profileLink=(title,tab,glyph)=>'<button type="button" class="profile-list-link" data-tab="'+tab+'">'+workspaceIcon(glyph)+'<span>'+title+'</span>'+icon('chevron-right',20)+'</button>';
 const profileAction=(title,id,glyph,detail='')=>'<button type="button" class="profile-list-link" data-profile-dialog="'+id+'">'+workspaceIcon(glyph)+'<span>'+title+(detail?'<small>'+detail+'</small>':'')+'</span>'+icon('chevron-right',20)+'</button>';
 const emailDetails=setting(explicitCopy(state.lang,'Email preferences','Preferencias de correo','Налаштування пошти'),emailStatus?(emailStatus.verified?explicitCopy(state.lang,'Verified','Verificado','Підтверджено'):explicitCopy(state.lang,'Not verified','Sin verificar','Не підтверджено')):explicitCopy(state.lang,'Email status unavailable','Estado de correo no disponible','Статус пошти недоступний'),!emailStatus?.verified?verificationControls(emailStatus?.delivery_enabled===true):'','email')+(Array.isArray(entries)&&entries.length?'<div class="student-consent-list">'+entries.map(r=>'<div><span>'+esc(({newsletter:t('School news','Noticias de la escuela'),book:t('Book updates','Novedades del libro'),'free-lesson':t('Free lesson updates','Novedades de clases gratuitas')})[r.purpose]||r.purpose)+'</span><small>'+ (r.unsubscribed_at?t('Withdrawn','Retirado'):t('Consent recorded','Consentimiento registrado'))+'</small>'+(!r.unsubscribed_at?'<button type="button" class="btn btn-outline btn-small" data-student-withdraw="'+esc(r.purpose)+'">'+t('Unsubscribe','Cancelar suscripción')+'</button>':'')+'</div>').join('')+'</div>':'');
 const loc=(en,es,uk)=>state.lang==='uk'?uk:t(en,es);
 const guru=[...model.enrollments.values()].some(e=>e.tier==='guru'),tier=guru?'Guru':model.enrollments.size?'Independent':'';
 body='<div class="student-profile-page"><h2>'+loc('Profile','Perfil','Профіль')+'</h2><div class="student-profile-surface"><button type="button" class="profile-heading profile-identity-button" data-profile-dialog="studentPersonalDialog"><span class="profile-avatar" aria-hidden="true">'+esc(String(state.user.name||'?').slice(0,1).toUpperCase())+'</span><span class="profile-identity-copy"><strong>'+esc(state.user.name||'')+'</strong><small>'+esc(state.user.email||'')+'</small><small>'+loc('Student','Alumna','Учениця')+(tier?' · '+tier:'')+'</small></span>'+icon('chevron-right',20)+'</button><h3 class="profile-group-label">'+loc('My learning','Mi aprendizaje','Моє навчання')+'</h3>'+
 profileLink(loc('Homework','Tareas','Домашні завдання'),'homework','homework')+profileLink(loc('Mentorship','Mentoría','Менторство'),'reviews','reviews')+profileLink(loc('Purchases','Compras','Покупки'),'orders','orders')+profileLink(loc('Certificates','Certificados','Сертифікати'),'achievements','certificates')+
 '<h3 class="profile-group-label">'+loc('Settings','Ajustes','Налаштування')+'</h3>'+
 profileAction(loc('Notifications','Notificaciones','Сповіщення'),'studentEmailDialog','email',emailStatus&&!emailStatus.verified?loc('Email not verified','Correo no verificado','Пошта не підтверджена'):'')+
 profileAction(loc('Security','Seguridad','Безпека'),'studentSecurityDialog','security')+
 setting(loc('Language','Idioma','Мова'),'','<select id="studentLanguage" class="field" aria-label="'+loc('Language','Idioma','Мова')+'">'+interfaceLanguages.map(([k,l])=>'<option value="'+k+'" '+(state.lang===k?'selected':'')+'>'+l+'</option>').join('')+'</select>','language')+
 (state.user.role==='student'?setting(loc('Usage analytics','Estadísticas de uso','Аналітика використання'),loc('Optional anonymous usage counts in this browser.','Recuentos anónimos de uso opcionales en este navegador.','Необов’язкові анонімні лічильники використання в цьому браузері.'),'<button type="button" class="btn btn-outline btn-small" data-ux-consent="1">'+loc('Usage analytics preference','Preferencia de estadísticas de uso','Налаштування аналітики використання')+'</button>','privacy'):'')+
 profileAction(loc('Privacy & personal data','Privacidad y datos personales','Конфіденційність і персональні дані'),'studentPrivacyDialog','privacy')+
 '</div><div class="profile-signout"><button type="button" class="btn btn-outline" id="logout">'+icon('log-out',20)+loc('Log out','Cerrar sesión','Вийти')+'</button></div></div>'+
 dialog('studentSecurityDialog',loc('Security','Seguridad','Безпека'),profileAction(loc('Change password','Cambiar contraseña','Змінити пароль'),'studentPasswordDialog','security')+profileAction(loc('Active sessions','Sesiones activas','Активні сеанси'),'studentSessionsDialog','sessions',Number.isSafeInteger(sessionStatus.active_sessions)?String(sessionStatus.active_sessions)+' '+loc('active devices','dispositivos activos','активних пристроїв'):'')+profileAction(loc('Privacy & account closure','Privacidad y cierre de cuenta','Конфіденційність і закриття акаунта'),'studentPrivacyDialog','privacy'))+
 dialog('studentEmailDialog',t('Email & notifications','Correo y notificaciones'),emailDetails||'<p>'+t('Email preferences unavailable','Preferencias de correo no disponibles')+'</p>')+
 dialog('studentPrivacyDialog',t('Privacy & personal data','Privacidad y datos personales'),setting(t('Privacy & personal data','Privacidad y datos personales'),'','<a href="/api/account/data-export" class="btn btn-outline btn-small" download="legwork-my-data.json">'+t('Download my data','Descargar mis datos')+'</a>','privacy')+(state.user.role!=='admin'?setting(t('Account closure','Cierre de cuenta'),closure?esc(closure.status.replace('_',' '))+' · '+esc(closure.created_at):t('A closure request is reviewed by the school. Data is not immediately deleted.','La escuela revisa la solicitud. Los datos no se eliminan de inmediato.'),closure?'':edit('studentClosureDialog',t('Request account closure','Solicitar cierre de cuenta'))):''))+
 dialog('studentPersonalDialog',loc('Edit profile','Editar perfil','Редагувати профіль'),'<div class="profile-edit-avatar"><span class="profile-avatar" aria-hidden="true">'+esc(String(state.user.name||'?').slice(0,1).toUpperCase())+'</span></div><form class="form" id="profileForm"><p class="description" data-profile-error role="alert" hidden></p><label>'+t('Your name','Tu nombre')+'<input name="name" class="field" required maxlength="80" value="'+esc(state.user.name)+'"></label><label>Instagram<input name="instagram" class="field" value="'+esc(state.user.instagram||'')+'"></label><label>Email<input class="field" disabled value="'+esc(state.user.email)+'"></label><button class="btn btn-red">'+t('Save profile','Guardar perfil')+'</button></form>')+
 dialog('studentPasswordDialog',t('Change password','Cambiar contraseña'),'<form class="form" id="passwordForm"><p class="profile-validation-error" id="studentPasswordValidation" data-profile-validation role="alert" hidden></p><label>'+t('Current password','Contraseña actual')+'<input class="field" type="password" autocomplete="current-password" name="current_password" maxlength="128" required></label><label>'+t('New password (12+ characters)','Nueva contraseña (12+ caracteres)')+'<input class="field" type="password" minlength="12" autocomplete="new-password" name="new_password" maxlength="128" required></label><label>'+t('Confirm new password','Confirmar contraseña nueva')+'<input class="field" type="password" name="confirm_password" minlength="12" maxlength="128" autocomplete="new-password" required></label><button class="btn btn-red">'+t('Change password','Cambiar contraseña')+'</button></form>')+
 dialog('studentSessionsDialog',t('Manage sessions','Gestionar sesiones'),(deviceRows?'<form id="manageDeviceForm" class="form"><p class="profile-validation-error" id="studentDeviceValidation" data-profile-validation role="alert" hidden></p>'+deviceRows+'<label>'+t('Current password','Contraseña actual')+'<input class="field" type="password" name="password" autocomplete="current-password" required maxlength="128"></label><button class="btn btn-red" type="submit">'+t('Apply device action','Aplicar acción')+'</button></form><hr>':'')+'<form id="revokeSessionsForm" class="form"><label>'+t('Current password','Contraseña actual')+'<input class="field" type="password" name="password" autocomplete="current-password" required maxlength="128"></label><button class="btn btn-outline" type="submit">'+t('Sign out other devices','Cerrar sesión en otros dispositivos')+'</button></form>')+
 (state.user.role!=='admin'&&!closure?dialog('studentClosureDialog',t('Request account closure','Solicitar cierre de cuenta'),'<form id="deletionRequestForm" class="form"><p>'+t('Financial retention obligations may apply.','Pueden aplicarse obligaciones de conservación financiera.')+'</p><label>'+t('Confirm your current password','Confirma tu contraseña actual')+'<input class="field" name="password" type="password" autocomplete="current-password" required maxlength="128"></label><button type="submit" class="btn btn-outline">'+t('Request account closure','Solicitar cierre de cuenta')+'</button></form>'):'');
}

if(current()){layout(shell((tab==='overview'?'':unavailableSections)+body));if(preview)return;if(tab==='explore')bindStudentExplore($('#studentExplore'),model);if(tab==='reviews')bindStudentMentorship($('#studentMentorship'));if(tab==='orders')bindStudentPurchases($('#studentPurchases'));if(tab==='homework')bindStudentHomework($('#studentHomework'),{model,reviews,isCurrent:current});bindStudentWorkspace($('.cabinet-main'),{achievement,t,esc,askConfirmation,lang:state.lang});if(tab==='overview'&&state.user.role==='student'){bindDeferredPracticeTools($('.student-practice-tools'),{model,courseNames,isCurrent:current})}if(tab==='lessons'&&state.user.role==='student')mountCollections($('#practiceCollectionsMount'),{model,practice:practice(),t,lang:state.lang});if(tab==='achievements'&&state.user.role==='student'&&state.features?.loyalty){const root=$('.cabinet-main');try{const r=await api('/account/rewards');if(current()&&root?.isConnected)root.insertAdjacentHTML('beforeend','<section class="account-data-tools"><h3>'+t('LOYALTY POINTS','PUNTOS DE FIDELIDAD')+'</h3><p><strong>'+r.balance+'</strong> '+t('points','puntos')+'</p><p class="description">'+t('The school awards and converts points after review. Points are not cash.','La escuela concede y convierte los puntos tras revisión. No son dinero.')+'</p>'+r.entries.slice(0,20).map(e=>'<div class="item-row"><strong>'+(e.points>0?'+':'')+e.points+' · '+esc(e.source)+'</strong><p class="meta">'+esc(new Date(e.created_at).toLocaleDateString())+'</p>'+(e.code?'<p>'+esc(e.code)+' · '+e.value+'% · '+(e.used?t('Used or reserved','Usado o reservado'):e.enabled&&e.expires_at>Date.now()?t('Available','Disponible'):t('Unavailable','No disponible'))+'</p>':'')+'</div>').join('')+'</section>')}catch{}}if(tab==='profile'&&state.user.role==='student'&&state.features?.referrals){const root=$('.cabinet-main');try{const referral=await api('/account/referrals');if(current()&&root?.isConnected&&(referral.enabled||referral.code||referral.rewards.length)){root.insertAdjacentHTML('beforeend','<section class="account-data-tools"><h3>'+t('INVITE FRIENDS','INVITA A AMIGAS')+'</h3><p class="description">'+t('Rewards require an eligible first purchase and school approval.','Las recompensas requieren una primera compra elegible y aprobación.')+'</p>'+(referral.code?'<label>'+t('Your invitation link','Tu enlace de invitación')+'<input class="field" readonly value="'+esc(location.origin+'/#/register?ref='+referral.code)+'"></label>':referral.enabled?'<button type="button" class="btn btn-outline" id="createReferralCode">'+t('Create my invitation link','Crear mi enlace')+'</button>':'')+'<p>'+referral.stats.invited+' '+t('invited','invitadas')+' · '+referral.stats.rewarded+' '+t('rewarded','recompensadas')+'</p>'+referral.rewards.map(r=>'<div class="item-row"><strong>'+esc(r.code)+'</strong><p>'+r.value+'% · '+esc(new Date(r.expires_at).toLocaleDateString())+' · '+(r.used?t('Reserved or used','Reservado o usado'):r.enabled&&r.expires_at>Date.now()?t('Available','Disponible'):t('Unavailable','No disponible'))+'</p></div>').join('')+'</section>')}}catch{ /* Optional feature must not disable the profile. */ }}}}
const lessonPreviewMarkup='<section class="admin-lesson-preview" data-preview-root aria-label="Unsaved lesson preview">'+
 '<div class="admin-preview-top"><strong>LESSON PREVIEW</strong><small>Unsaved changes · visible only in your editor</small></div>'+
 '<div class="admin-preview-layout"><div class="admin-preview-cover"><img data-preview-image alt="" hidden><div data-preview-placeholder>LESSON COVER</div></div>'+
 '<div class="admin-preview-copy"><span class="admin-preview-category" data-preview-category>LEGWORK</span><h4 data-preview-title>Untitled lesson</h4>'+
 '<p data-preview-meta>Level · Duration</p><strong data-preview-price>Set a price</strong></div></div>'+
 '<p class="admin-preview-image-status" data-preview-image-status role="status"></p>'+
 '<div class="admin-preview-video"><span data-preview-video>No video yet</span><a data-preview-video-link href="#" hidden target="_blank" rel="noopener noreferrer">Check on YouTube ↗</a></div>'+
 '<p class="admin-preview-note">Preview only. Video playback, ownership and access are checked separately. Save the lesson to publish these changes.</p></section>';
async function commerceTool(name){const root=$('#adminMount'),user=state.user;const {studioCommerce}=await import('./admin-commerce.js?v=20261226-purchases1');if(!root||root!==$('#adminMount')||user!==state.user||state.tab!=='admin')return;return studioCommerce({api,esc,t,money,notice,state,askConfirmation,root})[name]();}
async function marketingTool(name){const root=$('#adminMount'),user=state.user;const {studioMarketing}=await import('./admin-marketing.js?v=20261226-purchases1');if(!root||root!==$('#adminMount')||user!==state.user||state.tab!=='admin')return;return studioMarketing({api,esc,t,notice,state,askConfirmation,root,onBundlesSaved:invalidatePublicBundles})[name]();}
const schoolToolsModule=()=>import('./admin-school-tools.js?v=20261227-directory-popovers1');
async function schoolTool(name){const root=$('#adminMount'),user=state.user;const {schoolTools}=await schoolToolsModule();if(!root||root!==$('#adminMount')||user!==state.user||state.tab!=='admin')return;return schoolTools({api,esc,t,money,notice,state,askConfirmation,root})[name]();}
// Existing course/lesson edits and excluded creation fields are never written to browser storage.
const guardedEditorSelector='form[data-course-edit],form[data-lesson-full],form[data-lesson-material],#lessonForm,form[data-homework-review],form[data-editor-page],#studioGeneralForm,#studioAttentionPreferences';
const editorBaselines=new WeakMap();
function editorSnapshot(form,defaults=false){
 const controls=[...form.elements].filter(f=>f.name&&!['submit','button','hidden','reset'].includes(f.type)&&(form.id!=='lessonForm'||['video_url','cover_url','upload_image'].includes(f.name)));
 return controls.map(f=>[f.name,f.type==='file'?(defaults?[]:[...f.files].map(file=>[file.name,file.size,file.lastModified])):f.type==='checkbox'||f.type==='radio'?(defaults?f.defaultChecked:f.checked):f.tagName==='SELECT'?(defaults?[...f.options].filter(o=>o.defaultSelected).map(o=>o.value).concat(!f.multiple&&![...f.options].some(o=>o.defaultSelected)&&f.options.length?[f.options[0].value]:[]):[...f.selectedOptions].map(o=>o.value)):(defaults?f.defaultValue:f.value)]);
}
function editorDirty(form){return JSON.stringify(editorSnapshot(form))!==JSON.stringify(editorBaselines.get(form)||editorSnapshot(form,true))}
function dirtyAdminEditors(root=$('#adminMount')){
 if(!root)return [];
 return [...[...root.querySelectorAll(guardedEditorSelector)].filter(editorDirty),...[...root.querySelectorAll('.admin-lesson-content')].filter(panel=>panel._hasUnsavedLessonContent?.()),...[...root.querySelectorAll('.admin-study-files[data-material-busy]')],...[...root.querySelectorAll('[data-student-directory]')].filter(panel=>panel._hasUnsavedStudentNote?.()),...[...root.querySelectorAll('#adminMentorshipQueue')].filter(panel=>panel._hasUnsavedMentorship?.()),...[...root.querySelectorAll('#studioHomeworkHeading')].filter(panel=>panel._hasUnsavedHomework?.()),...[...root.querySelectorAll('[data-website-panel="faq"],[data-website-panel="legal"]')].filter(panel=>panel._hasUnsavedDocument?.())];
}
function updateEditorDirty(form){
 if(!form?.matches(guardedEditorSelector))return;
 const dirty=editorDirty(form);form.dataset.unsaved=String(dirty);
 const status=form.querySelector('.studio-unsaved-status');if(status){status.hidden=!dirty;status.textContent=dirty?t('Unsaved changes','Cambios sin guardar'):''}
 const detail=form.closest('.item-row,details');if(detail)detail.dataset.unsaved=String(dirty);
}
function mountEditorWarnings(root){
 for(const form of root.querySelectorAll(guardedEditorSelector)){
  if(form.querySelector('.studio-unsaved-status'))continue;
  const status=document.createElement('p');status.className='studio-unsaved-status';status.setAttribute('role','status');status.hidden=true;form.prepend(status);
  form.addEventListener('input',()=>updateEditorDirty(form));form.addEventListener('change',()=>updateEditorDirty(form));form.addEventListener('reset',()=>queueMicrotask(()=>updateEditorDirty(form)));
  updateEditorDirty(form);
 }
}
function markEditorSaved(form,snapshot=editorSnapshot(form)){editorBaselines.set(form,snapshot);updateEditorDirty(form)}
function confirmEditorLeave(root=$('#adminMount')){
 const mentor=document.querySelector('#studentMentorshipForm');if(mentor?._hasUnsavedMentorshipRequest?.()&&!mentor._confirmMentorshipLeave?.())return false;
 const study=document.querySelector('.study-content');if(study?._hasPendingStudyWrite?.()){notice(t('Please wait for your lesson changes to finish saving.','Espera a que se guarden los cambios de la clase.'));return false}
 const dirty=dirtyAdminEditors(root);if(study?._hasUnsavedStudy?.()&&!askConfirmation(t('Leave without saving lesson changes?','¿Salir sin guardar los cambios de la clase?')))return false;if(!dirty.length)return true;
 return askConfirmation(t('You have unsaved changes in the studio, including course content, student notes or feedback. Leave without saving?','Tienes cambios sin guardar en el estudio, incluido contenido, notas o comentarios. ¿Salir sin guardar?'));
}
window.addEventListener('beforeunload',event=>{if(document.querySelector('#studentMentorshipForm')?._hasUnsavedMentorshipRequest?.()||document.querySelector('#homeworkSheet[open]')?._hasUnsavedHomework?.()||document.querySelector('#quickLessonDialog[open]')?._hasPendingQuickLesson?.()||dirtyAdminEditors().length||document.querySelector('.study-content')?._hasUnsavedStudy?.()){event.preventDefault();event.returnValue=''}});
// Session-scoped metadata drafts; never persist video links, attachments, credentials or student data.
const creationFields={courseForm:['title','slug','description','price','guru_price'],lessonForm:['course_id','title','category','level','duration','sort_order','price','free']};
const creationDraftKey=(user,id)=>'legwork_creation_draft_v1_'+user.id+'_'+id;
function mountCreationDrafts(root,user){
 for(const [id,keys] of Object.entries(creationFields)){
  const form=root.querySelector('#'+id);if(!form)continue;
  const key=creationDraftKey(user,id),read=()=>Object.fromEntries(keys.flatMap(k=>{const f=form.elements.namedItem(k);return f?[[k,f.type==='checkbox'?f.checked:f.dataset.currencyUnit==='usd'&&f.value!==''?String(editorPriceMinor(form,k,f.value)):f.value]]:[]}));
  const baseline=read(),status=document.createElement('p');status.className='studio-draft-status';status.setAttribute('role','status');
  const discard=document.createElement('button');discard.type='button';discard.className='btn btn-outline btn-small';discard.textContent=t('Discard local draft','Descartar borrador local');discard.hidden=true;
  const bar=document.createElement('div');bar.className='studio-draft-bar';bar.append(status,discard);form.prepend(bar);
  const store=()=>{
   if(state.user!==user||!form.isConnected)return;
   const values=read(),dirty=JSON.stringify(values)!==JSON.stringify(baseline);
   try{if(dirty)sessionStorage.setItem(key,JSON.stringify(values));else sessionStorage.removeItem(key);
    status.textContent=dirty?t('Draft saved in this browser tab','Borrador guardado en esta pestaña'):'';discard.hidden=!dirty;
   }catch{status.textContent=t('Local draft storage unavailable','Almacenamiento local no disponible')}
  };
  try{const saved=JSON.parse(sessionStorage.getItem(key)||'null');if(saved&&typeof saved==='object'){
   for(const k of keys){const f=form.elements.namedItem(k),v=saved[k];if(!f)continue;if(f.type==='checkbox'){if(typeof v==='boolean')f.checked=v}else if(typeof v==='string'&&v.length<=12000){if(f.tagName!=='SELECT'||[...f.options].some(o=>o.value===v))f.value=f.dataset.currencyUnit==='usd'&&v!==''?String(Number(v)/100):v}}
   status.textContent=t('Restored unsaved draft · check video and files separately','Borrador recuperado · revisa vídeo y archivos por separado');discard.hidden=false;
  }}catch{}
  form.addEventListener('input',store);form.addEventListener('change',store);
  discard.addEventListener('click',()=>{if(!askConfirmation(t('Discard this local draft?','¿Descartar este borrador local?')))return;form.reset();try{sessionStorage.removeItem(key)}catch{}status.textContent='';discard.hidden=true;editorBaselines.delete(form);updateEditorDirty(form);updateAdminLessonPreview(form)});
  form._clearCreationDraft=()=>{try{sessionStorage.removeItem(key)}catch{}status.textContent='';discard.hidden=true};
 }
}
// Live work queues, not persistent read/unread notifications. No financial action is performed here.
const studioGroupKeys=['overview','courses','school','homework','certificates','students','mentorship','business','payments','analytics','marketing','bundles','waitlist','website','system'];
// Primary navigation is task-based; old view IDs remain valid for direct links.
const studioSpaces=()=>[
 ['overview',state.lang==='uk'?'Головна':t('Home','Inicio'),['overview']],
 ['school',state.lang==='uk'?'Контент':t('Content','Contenido'),['school','courses','bundles']],
 ['students',state.lang==='uk'?'Учениці':t('Students','Alumnas'),['students','homework','mentorship','certificates']],
 ['business',state.lang==='uk'?'Продажі':t('Sales','Ventas'),['business','payments','analytics','marketing']],
 ['website',t('Website','Sitio web'),['website','waitlist']],
 ['system',t('Settings','Configuración'),['system']]
];
const studioSpaceFor=key=>studioSpaces().find(([, ,views])=>views.includes(key));
const studioRoute=hash=>{const m=/^#\/admin(?:\/([a-z]+))?$/.exec(hash.split('?')[0]);const key=m&&(m[1]||'overview');return (key==='classes'?'school':key==='feedback'?'homework':key==='catalog'||key==='content'?'school':key==='education'?'students':key==='sales'?'business':key==='settings'?'system':studioGroupKeys.includes(key)?key:key==='loyalty'||key==='referrals'||key==='campaigns'?'overview':null)};
const studioIcon=key=>studioGlyph(key);
async function openAdminWorkspace(group='overview'){
 if(!state.user){loginDestination={hash:'#/admin/'+group};authPage(false);return}
 if(state.user.role!=='admin'){state.tab='overview';layout(section(t('Access denied','Acceso denegado'),'<p>'+t('Only the school administrator can open this workspace.','Solo la administración puede acceder a este espacio.')+'</p><a class="btn btn-outline" href="#/account">'+t('My account','Mi cuenta')+'</a>'));return}
 state.tab='admin';
 layout('<div class="admin-workspace"><div id="adminMount" data-active-group="'+(studioGroupKeys.includes(group)?group:'overview')+'"><div class="studio-initial"><header class="studio-loading-head shared-header"><a href="#/" class="studio-header-brand" aria-label="Legwork"><img class="brand-logo" src="/brand-logo-black.svg" width="266" height="149" alt="" decoding="async"></a><div aria-hidden="true"><i></i><i></i><i></i></div></header>'+skeletonMarkup(group==='overview'?'admin':'table',t('Loading admin data','Cargando datos'))+'</div></div></div>');
 await adminPanel();
}
function mountStudioAttention(root,user){
 const nav=root.querySelector('.studio-top-actions');if(!nav)return;
 const loc=(en,es,uk)=>state.lang==='uk'?uk:t(en,es);
 const overview=root.querySelector('#studio-overview'),attention=document.createElement('section');
 attention.className='studio-overview-queue';
 attention.innerHTML='<h2>'+esc(loc('To review','Por revisar','На перевірку'))+'</h2><div data-studio-overview-queues aria-live="polite"><p>'+esc(loc('Loading…','Cargando…','Завантаження…'))+'</p></div>';
 overview?.querySelector('.studio-kpis')?.after(attention);
 const queueList=attention.querySelector('[data-studio-overview-queues]');
 let queueNavigation=0;
 const openWorkQueue=async(group,code)=>{
  const ticket=++queueNavigation,origin=document.activeElement;
  const section=root.querySelector('#studio-'+group),initial=section?.querySelector(':scope > .admin-studio-group-title');
  await root._activateStudio?.(group,{focus:true,scroll:true});
  if(ticket!==queueNavigation||!root.isConnected||state.user!==user||state.tab!=='admin'||root.dataset.activeGroup!==group||location.hash!=='#/admin/'+group)return;
  // Lazy commerce replaces the visible group title with its own heading.
  // Retain newer user focus while repairing focus lost to that replacement.
  const active=document.activeElement,visible=el=>Boolean(el?.isConnected&&el.getClientRects().length);
  if(!active||active===document.body||active===origin||active===initial||active===nav.querySelector('.notification-toggle')){
   const candidates=[section?.querySelector(':scope > .studio-commerce .studio-commerce-head h3'),initial,section?.querySelector(':scope > nav.studio-space-tabs [aria-current="page"]')];
   const target=candidates.find(visible);
   if(target&&target!==active){if(!target.hasAttribute('tabindex')&&!target.matches('button,a[href]'))target.tabIndex=-1;target.focus({preventScroll:true})}
  }
  if(code==='privacy_requests'){
   const details=root.querySelector('#studio-students .studio-student-privacy');
   if(details){details.open=true;const summary=details.querySelector('summary');summary?.scrollIntoView({block:'start'});summary?.focus({preventScroll:true});}
  }
 };
 const renderQueues=(count,items=[])=>{
  queueList.replaceChildren();
  if(count===null||!items.length){const p=document.createElement('p');p.textContent=count===null?loc('Could not load tasks','No se pudieron cargar las tareas','Не вдалося завантажити завдання'):loc('No current tasks','No hay tareas','Немає поточних завдань');queueList.append(p);return;}
  for(const item of items){
   const row=document.createElement('button');row.type='button';row.className='studio-overview-queue-row';
   const glyph={homework:'clipboard-check',mentorship:'message-circle',certificates:'award',business:'credit-card',payments:'credit-card',students:'users-round',system:'settings'}[item.group]||'bell';
   row.innerHTML=icon(glyph,20)+'<span>'+esc(item.label)+'</span><strong>'+esc(item.count)+'</strong>'+icon('chevron-right',18);
   row.onclick=()=>void openWorkQueue(item.group,item.code);queueList.append(row);
  }
 };
 const center=mountNotifications(nav,{api,lang:state.lang,admin:true,receiptScope:user,isCurrent:()=>root.isConnected&&state.user===user&&state.tab==='admin',activate:openWorkQueue,settings:()=>openWorkQueue('system'),attentionSummary:renderQueues});
 if(center){root._reloadStudioAttention=center.load;return center.initial;}
}

async function reviewPublication(kind,id,button){
 const form=button.closest('details')?.querySelector('form[data-course-edit],form[data-lesson-full]');
 if((form&&editorDirty(form))||(kind==='lesson'&&dirtyAdminEditors(button.closest('.admin-edit-lesson')).length)){notice(t('Save your changes before reviewing publication.','Guarda los cambios antes de revisar la publicación.'));return null}
 const admin=state.admin,user=state.user;const review=await api('/admin/publication-review/'+kind+'/'+id);if(!button.isConnected||state.admin!==admin||state.user!==user)return null;
 const labels={course_not_draft:t('Course is not a draft','El curso no es un borrador'),description:t('Description missing','Falta descripción'),price:t('Invalid price','Precio no válido'),approved_lesson:t('Approve at least one lesson','Aprueba al menos una clase'),lesson_materials:t('Approved lessons need valid video and cover','Las clases aprobadas necesitan vídeo y portada válidos'),lesson_already_published:t('Lesson already approved','Clase ya aprobada'),course_archived:t('Restore course sales first','Restaura las ventas del curso primero'),title:t('Title missing','Falta título'),duration:t('Invalid duration','Duración no válida'),video:t('Valid main video or structured tutorial required','Se requiere vídeo principal o tutorial válido'),cover:t('Valid saved cover required','Se requiere portada válida')};
 const old=button.parentElement.querySelector('.studio-publication-review');old?.remove();
 const panel=document.createElement('section');panel.className='studio-publication-review';panel.tabIndex=-1;
 const facts=kind==='course'?[[t('Independent','Independiente'),money(review.price)],[t('Guru','Guru'),money(review.guru_price)],[t('Approved classes','Clases aprobadas'),review.approved_count],[t('Hidden drafts','Borradores ocultos'),review.draft_count]]:[[t('Course','Curso'),review.course],[t('Price','Precio'),review.free?t('Free','Gratis'):money(review.price)],[t('Duration','Duración'),durationLabel(review.duration,true)],[t('Visibility','Visibilidad'),review.course_active===1?t('Public after approval','Pública tras aprobación'):t('Hidden until course publication','Oculta hasta publicar el curso')]];
 panel.innerHTML='<h4>'+t('Saved publication preview','Vista previa guardada')+'</h4><strong>'+esc(review.title)+'</strong>'+(kind==='course'?'<p class="description">'+esc(review.description||'')+'</p>':'')+'<dl>'+facts.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>'+(review.blockers.length?'<p class="studio-unsaved-status">'+t('Before publishing:','Antes de publicar:')+'</p><ul>'+review.blockers.map(code=>'<li>'+esc(labels[code]||code)+'</li>').join('')+'</ul>':'<p>'+t('Saved fields pass publication checks.','Los campos guardados superan las comprobaciones.')+'</p>')+(review.missing_lessons?.length?'<ul>'+review.missing_lessons.map(l=>'<li>'+esc(l.title)+' · '+esc([!l.video?t('Video','Vídeo'):'',!l.cover?t('Cover','Portada'):''].filter(Boolean).join(' + '))+'</li>').join('')+'</ul>':'')+'<p class="meta">'+t('URL format checks do not confirm video playback, image availability or commercial approval.','El formato de URL no confirma reproducción, disponibilidad de imagen ni aprobación comercial.')+'</p>';
 const close=document.createElement('button');close.type='button';close.className='btn btn-outline btn-small';close.textContent=t('Close preview','Cerrar vista previa');panel.append(close);button.before(panel);panel.focus({preventScroll:true});panel.scrollIntoView({block:'nearest'});
 close.addEventListener('click',()=>{panel.remove();button.focus()});
 if(!review.ready)return null;
 // A distinct second action keeps the review visible before the actual write.
 const approve=document.createElement('button');approve.type='button';approve.className='btn btn-red btn-small';approve.textContent=t('Confirm publication','Confirmar publicación');panel.append(approve);
 return {review,panel,approve,form};
}
async function mountCatalogHistory(root){
 const panel=document.createElement('section');panel.className='studio-catalog-history';panel.innerHTML='<h3>'+t('Catalog history','Historial del catálogo')+'</h3><p class="description">'+t('Successful recorded actions. Titles reflect the current catalog; this is not a version restore tool.','Acciones registradas correctamente. Los títulos corresponden al catálogo actual; no es una herramienta de restauración.')+'</p><div class="row"><label>'+t('Filter','Filtro')+'<select class="field"><option value="all">'+t('All','Todo')+'</option><option value="course">'+t('Courses','Cursos')+'</option><option value="lesson">'+t('Classes','Clases')+'</option></select></label><button type="button" class="btn btn-outline btn-small" data-history-refresh>'+t('Refresh','Actualizar')+'</button></div><div class="studio-history-list" role="status"></div><button type="button" class="btn btn-outline btn-small" data-history-more hidden>'+t('Older events','Eventos anteriores')+'</button>';
 root.append(panel);
 const filter=panel.querySelector('select'),list=panel.querySelector('.studio-history-list'),more=panel.querySelector('[data-history-more]');let seq=0,before=null;
 const actionLabels={create:t('Created','Creado'),edit:t('Edited','Editado'),publish:t('Publication requested','Publicación solicitada'),pause_sale:t('Sales paused','Ventas pausadas'),restore_sale:t('Sales restored','Ventas restauradas'),archive:t('Sales archived','Ventas archivadas'),restore:t('Sales restored','Ventas restauradas'),reorder:t('Reordered','Reordenado'),bulk_edit:t('Bulk edit','Edición masiva'),content_edit:t('Content edited','Contenido editado'),preview_edit:t('Free preview edited','Vista gratuita editada'),draft_edit:t('Staff draft edit','Edición por el equipo')};
 const load=async append=>{const version=++seq;more.disabled=true;if(!append){list.textContent=t('Loading history…','Cargando historial…');before=null}try{
  const data=await api('/admin/catalog-history?kind='+filter.value+'&limit=25'+(append&&before?'&before='+before:''));if(version!==seq||!panel.isConnected)return;
  const rows=data.events.map(e=>{const action=e.action.replace(/^admin\.(?:course|lesson)_/,'').replace(/^staff\./,'');return '<article class="studio-history-row"><div><strong>'+esc(actionLabels[action]||e.action)+'</strong><p>'+esc(e.current_title||e.target_type+(e.target_id?' #'+e.target_id:''))+'</p></div><div><small>'+esc(e.actor_name||t('Unknown actor','Autor desconocido'))+'</small><small>'+esc(new Date(e.occurred_at).toLocaleString(state.lang==='es'?'es-ES':'en-GB'))+'</small></div></article>'}).join('');
  if(!append)list.innerHTML=rows||'<p>'+t('No recorded catalog changes.','No hay cambios registrados.')+'</p>';else list.insertAdjacentHTML('beforeend',rows);before=data.next_before;more.hidden=!before;
 }catch(error){if(version===seq&&panel.isConnected){if(!append)list.textContent=error.message;else notice(error.message,'error')}}finally{if(version===seq)more.disabled=false}};
 filter.addEventListener('change',()=>load(false));panel.querySelector('[data-history-refresh]').addEventListener('click',()=>load(false));more.addEventListener('click',()=>{if(before)load(true)});await load(false);
}
function mountStudioSearch(root,nav){
 const panel=document.createElement('details');panel.className='studio-search';
 panel.innerHTML='<summary aria-label="'+esc(t('Search','Buscar'))+'" title="'+esc(t('Search','Buscar'))+'">'+icon('search',19)+'</summary><div class="studio-search-popover"><form class="studio-search-form"><label>'+t('Search the school','Buscar en la escuela')+'<input type="search" class="field" name="q" maxlength="120" minlength="2" placeholder="'+t('Student, course, class or order #','Alumna, curso, clase o pedido #')+'" required></label><button class="btn btn-dark" type="submit">'+t('Search','Buscar')+'</button><button type="button" class="btn btn-outline" data-search-close hidden>'+t('Clear','Limpiar')+'</button></form><div class="studio-search-results" aria-live="polite" hidden></div></div>';
 root.querySelector('.studio-top-actions').prepend(panel);
 panel.addEventListener('toggle',()=>{if(panel.open)panel.querySelector('input')?.focus({preventScroll:true})});
 const form=panel.querySelector('form'),input=form.elements.q,results=panel.querySelector('.studio-search-results'),close=panel.querySelector('[data-search-close]');
 const user=state.user;let seq=0;let found={};
 const active=()=>root.isConnected&&panel.isConnected&&state.user===user&&state.tab==='admin';
 const clear=()=>{seq++;input.value='';results.hidden=true;results.replaceChildren();close.hidden=true;found={}};
 close.addEventListener('click',clear);
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){clear();panel.open=false;panel.querySelector('summary')?.focus()}});
 form.addEventListener('submit',async e=>{
  e.preventDefault();e.stopPropagation();const q=input.value.trim();if(q.length<2)return;
  const request=++seq;results.hidden=false;close.hidden=false;results.textContent=t('Searching…','Buscando…');found={};
  try{
   const data=await api('/admin/search?q='+encodeURIComponent(q));if(!active()||request!==seq)return;
   found=data;
   const labels={students:t('Students','Alumnas'),courses:t('Courses','Cursos'),lessons:t('Classes','Clases'),orders:t('Orders','Pedidos')};
   results.innerHTML=Object.entries(labels).map(([kind,label])=>{
    const rows=Array.isArray(data[kind])?data[kind]:[];
    return rows.length?'<section><h4>'+label+'</h4>'+rows.map(row=>'<button type="button" class="studio-search-row" data-search-kind="'+kind+'" data-search-id="'+Number(row.id)+'"><strong>'+esc(kind==='orders'?'#'+row.id+' · '+row.email:row.name||row.title)+'</strong><small>'+esc(kind==='students'?row.email:kind==='orders'?row.kind+' · '+money(row.amount)+' · '+row.status:kind==='lessons'?row.course+' · '+(row.published?t('Published','Publicada'):t('Draft','Borrador')):(row.active===1?t('Published','Publicado'):row.active===2?t('Archived','Archivado'):t('Draft','Borrador')))+'</small><span aria-hidden="true">↗</span></button>').join('')+'</section>':'';
   }).join('')||'<p>'+t('No matching records.','No hay resultados.')+'</p>';
  }catch(error){if(active()&&request===seq)results.textContent=error.message}
 });
 results.addEventListener('click',async e=>{
  const button=e.target.closest('[data-search-kind]');if(!button||!active())return;
  const kind=button.dataset.searchKind,id=Number(button.dataset.searchId),row=found[kind]?.find(x=>Number(x.id)===id);if(!row)return;
  const requestedGroup=({orders:'business',students:'students',courses:'courses',lessons:'school'})[kind];
  if(requestedGroup){await root._activateStudio(requestedGroup);if(!root.isConnected||root.dataset.activeGroup!==requestedGroup)return;}
  if(kind==='orders'){const orders=root.querySelector('#studioPurchaseHeading');if(!orders?._openOrder){notice(t('Order tools are still loading. Try again.','Los pedidos aún se están cargando. Inténtalo de nuevo.'));return}root._activateStudio('business');results.hidden=true;panel.open=false;await orders._openOrder(id);return;}
  if(kind==='students'){
   const directory=root.querySelector('[data-student-directory]');if(!directory?._openStudent){notice(t('Student directory is still loading. Try again.','El directorio aún se está cargando. Inténtalo de nuevo.'));return}
   root._activateStudio('students');results.hidden=true;panel.open=false;
   try{await directory._openStudent(kind==='orders'?row.user_id:id)}catch(error){notice(error.message,'error')}return;
  }
  const target=document.getElementById('admin-'+(kind==='courses'?'course':'lesson')+'-detail-'+id);
  if(!target||!root.contains(target)){notice(t('Editor is still loading. Try again.','El editor aún se está cargando. Inténtalo de nuevo.'));return}
  const targetGroup=target.closest('.admin-studio-group');root._activateStudio(targetGroup?targetGroup.id.slice(7):'school');results.hidden=true;panel.open=false;
  if(target.hidden){for(const [selector,value] of [['#adminLessonSearch',''],['#adminLessonStatus','all'],['#adminLessonCourse','all']]){const field=$(selector);if(field)field.value=value}updateAdminLessonFilter()}
  target.open=true;updateAdminLessonPreview(target.querySelector('[data-lesson-preview]'));const summary=target.querySelector('summary');summary?.scrollIntoView({block:'center',behavior:'auto'});summary?.focus({preventScroll:true});
 });
}
// Move the existing controls, preserving names, values, events and server validation.
function displayUsdPrices(form,names){
 for(const name of names){
  const field=form.elements.namedItem(name);if(!field||field.dataset.currencyUnit==='usd')continue;
  const convert=value=>value===''?'':String(Number(value)/100);
  const value=convert(field.value),initial=convert(field.defaultValue);
  field.dataset.currencyUnit='usd';field.step='0.01';if(field.max)field.max=String(Number(field.max)/100);else field.max='1000000';
  field.defaultValue=initial;field.value=value;
 }
}
const editorPriceMinor=(form,name,value)=>form.elements.namedItem(name)?.dataset.currencyUnit==='usd'?Math.round(Number(value)*100):Number(value);
function collapseEditorFields(form,names,label){
 const details=document.createElement('details');details.className='studio-editor-options';const summary=document.createElement('summary');summary.textContent=label;details.append(summary);
 const fields=document.createElement('div');fields.className='studio-editor-fields';details.append(fields);
 const controls=names.map(name=>form.elements.namedItem(name)?.closest('label')).filter(Boolean);
 if(!controls.length)return;
 let anchor=controls[0];while(anchor.parentElement!==form&&anchor.parentElement)anchor=anchor.parentElement;anchor.before(details);for(const control of controls)fields.append(control);
 form.addEventListener('invalid',event=>{for(let p=event.target.parentElement;p&&p!==form;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true},true);
 for(const grid of form.querySelectorAll('.grid')){const visible=[...grid.children].filter(el=>el.type!=='hidden');if(!visible.length){for(const hidden of [...grid.children])grid.before(hidden);grid.remove()}else if(visible.length===1&&visible[0].matches('label')){for(const child of [...grid.children])grid.before(child);grid.remove()}}
 return details;
}
function mountCourseCreationDialog(root){
 const form=root.querySelector('#courseForm');if(!form)return;
 const heading=form.previousElementSibling,dialog=document.createElement('dialog');
 dialog.id='studioCourseCreate';dialog.className='studio-student-modal studio-course-create-modal';dialog.dataset.studioGroup='courses';dialog.setAttribute('aria-labelledby','studioCourseCreateHeading');
 const label=(en,es,uk)=>state.lang==='uk'?uk:t(en,es);
 const fields=document.createElement('div');fields.className='studio-student-modal-fields';
 // Retain the existing input names, server contract and per-tab local draft storage.
 const controls=[['title','Course title','Título del curso','Назва курсу'],['slug','URL slug','URL del curso','Адреса курсу (URL)'],['description','Description','Descripción','Опис'],['price','Independent price (USD)','Precio Independiente (USD)','Ціна Independent (USD)'],['guru_price','Guru price (USD)','Precio Guru (USD)','Ціна Guru (USD)']];
 for(const [name,en,es,uk] of controls){const input=form.elements.namedItem(name),parent=input.closest('label');parent.firstChild.textContent=label(en,es,uk);if(input.placeholder)input.placeholder=name==='slug'?'course-url-slug':name==='title'?label('Course title','Título del curso','Назва курсу'):label('What students will learn','Qué aprenderán','Чого навчаться учениці')}
 const submit=form.querySelector('button');submit.className='btn btn-red';submit.textContent=label('Create draft','Crear borrador','Створити чернетку');
 displayUsdPrices(form,['price','guru_price']);
 const advanced=collapseEditorFields(form,['slug'],label('Page address','Dirección de la página','Адреса сторінки'));
 const titleInput=form.elements.title,slugInput=form.elements.slug;
 const slugify=value=>String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80).replace(/-+$/,'');
 let slugEdited=Boolean(slugInput.value);
 slugInput.addEventListener('input',()=>{slugEdited=Boolean(slugInput.value)});
 titleInput.addEventListener('input',()=>{if(!slugEdited){slugInput.value=slugify(titleInput.value);slugInput.dispatchEvent(new Event('input',{bubbles:true}));slugEdited=false;}if(slugInput.value.length<2&&advanced)advanced.open=true});
 while(form.firstChild)fields.append(form.firstChild);
 const footer=document.createElement('footer'),cancel=document.createElement('button');cancel.type='button';cancel.className='btn btn-outline';cancel.dataset.closeCourseCreate='true';cancel.textContent=label('Cancel','Cancelar','Скасувати');footer.append(cancel,submit);
 const header=document.createElement('header');header.innerHTML='<h2 id="studioCourseCreateHeading">'+esc(label('Create course','Crear curso','Створити курс'))+'</h2><button type="button" class="studio-icon-button" data-close-course-create aria-label="'+esc(label('Close','Cerrar','Закрити'))+'">' + icon('x',20) + '</button>';
 form.before(dialog);if(heading?.matches('h3'))heading.remove();dialog.append(header,form);form.append(fields,footer);
 const close=()=>{if(!form.dataset.sending)dialog.close()};
 dialog.querySelectorAll('[data-close-course-create]').forEach(b=>b.onclick=close);
 dialog.addEventListener('cancel',ev=>{if(form.dataset.sending)ev.preventDefault()});
}
function mountLessonCreationDialog(root){
 const form=root.querySelector('#lessonForm');if(!form)return;
 const heading=form.previousElementSibling,dialog=document.createElement('dialog');
 dialog.id='studioLessonCreate';dialog.className='studio-student-modal studio-lesson-create-modal';dialog.dataset.studioGroup='school';dialog.setAttribute('aria-labelledby','studioLessonCreateHeading');
 const loc=(en,es,uk)=>state.lang==='uk'?uk:t(en,es);
 const header=document.createElement('header');header.innerHTML='<h2 id="studioLessonCreateHeading">'+esc(loc('Add lesson','Añadir clase','Додати урок'))+'</h2><button type="button" class="studio-dialog-close" aria-label="'+esc(loc('Close','Cerrar','Закрити'))+'">'+icon('x',20)+'</button>';
 const fields=document.createElement('div');fields.className='studio-student-modal-fields';
 const labels=[['course_id','Course','Curso','Курс'],['title','Lesson title','Título de la clase','Назва уроку'],['category','Category','Categoría','Категорія'],['level','Level','Nivel','Рівень'],['video_url','Video link','Enlace de vídeo','Посилання на відео'],['cover_url','Cover URL','URL de portada','Посилання на обкладинку']];
 for(const [name,en,es,uk] of labels){const input=form.elements.namedItem(name);if(input&&!input.closest('label')){const label=document.createElement('label');label.textContent=loc(en,es,uk);input.before(label);label.append(input)}}
 displayUsdPrices(form,['price']);
 form.elements.price.closest('label').firstChild.textContent=loc('Price (USD)','Precio (USD)','Ціна (USD)');
 collapseEditorFields(form,['category','level','duration'],loc('Lesson settings','Ajustes de la clase','Налаштування уроку'));
 const submit=form.querySelector('button');submit.className='btn btn-red';submit.textContent=loc('Create draft','Crear borrador','Створити чернетку');
 while(form.firstChild)fields.append(form.firstChild);
 const footer=document.createElement('footer'),cancel=document.createElement('button');cancel.type='button';cancel.className='btn btn-outline';cancel.textContent=loc('Cancel','Cancelar','Скасувати');footer.append(cancel,submit);
 form.before(dialog);if(heading?.matches('h3'))heading.remove();dialog.append(header,form);form.append(fields,footer);
 const close=()=>{if(!form.dataset.sending&&(!editorDirty(form)||askConfirmation(t('Leave unsaved changes?','¿Salir sin guardar los cambios?'))))dialog.close()};header.querySelector('button').onclick=cancel.onclick=close;
 dialog.addEventListener('cancel',ev=>{ev.preventDefault();close()});dialog.addEventListener('close',()=>root.querySelector('[data-studio-add-lesson]')?.focus({preventScroll:true}));
}
function openCourseCreation(root){
 const dialog=root.querySelector('#studioCourseCreate');if(!dialog||dialog.open)return;
 dialog.showModal();dialog.querySelector('[name=title]')?.focus();
}
function mountCourseWorkspace(root){
 const catalog=root.querySelector('.studio-course-catalog'),head=root.querySelector('#adminCourseEditor'),section=root.querySelector('#studio-courses');
 if(!catalog||!head||!section||section.querySelector('[data-course-workspace]'))return;
 // A single program does not require a course selection workspace.
 if(state.admin?.courses.length===1){const card=catalog.querySelector('.studio-course-card');if(card){catalog.classList.add('studio-single-program');head.hidden=true;card.open=true;card.querySelector('summary').hidden=true;const actions=section.querySelector('.studio-school-actions');if(actions)actions.hidden=true;}return;}
 const tr=(en,es,uk)=>esc(state.lang==='uk'?uk:t(en,es));
 const workspace=document.createElement('section');workspace.dataset.courseWorkspace='true';workspace.hidden=true;section.append(workspace);
 const actionbar=section.querySelector('.studio-school-actions'),title=section.querySelector('.admin-studio-group-title');
 const compactCourse=()=>matchMedia('(max-width:850px)').matches;
 let course=null,card=null,cardAnchor=null,lesson=null,lessonAnchor=null,tab='content',view=compactCourse()?'structure':'split',listScroll=0;
 const canLeave=(scope)=>!scope||(!scope.querySelector('form[data-sending="true"]')&&(!dirtyAdminEditors(root).some(el=>scope.contains(el))||askConfirmation(t('Leave unsaved changes?','¿Salir sin guardar los cambios?'))));
 function restoreLesson(){if(lesson){lessonAnchor.before(lesson);lessonAnchor.remove();lesson.classList.remove('studio-course-active-lesson');lesson=null;lessonAnchor=null}workspace.removeAttribute('data-mobile-lesson-open');}
 function restoreCard(){if(card){cardAnchor.before(card);cardAnchor.remove();card.open=false;card.classList.remove('studio-course-active-details');for(const el of card.querySelectorAll('label[hidden]'))el.hidden=false;for(const el of card.children)el.hidden=false;card=null;cardAnchor=null}}
 function close(force=false){if(!course)return true;if(!force&&!canLeave(workspace))return false;restoreLesson();restoreCard();workspace.hidden=true;workspace.replaceChildren();catalog.hidden=false;head.hidden=false;if(actionbar)actionbar.hidden=false;if(title)title.hidden=false;course=null;return true}
 function chooseLesson(id){
  if(!canLeave(workspace.querySelector('[data-course-lesson-editor]')))return false;
  restoreLesson();
  const row=root.querySelector('#admin-lesson-detail-'+Number(id)),host=workspace.querySelector('[data-course-lesson-editor]');
  if(!row||!host)return false;lesson=row;lessonAnchor=document.createComment('lesson editor anchor');row.before(lessonAnchor);host.replaceChildren(row);row.hidden=false;row.open=true;row.classList.add('studio-course-active-lesson');
  for(const b of workspace.querySelectorAll('[data-course-lesson]'))b.setAttribute('aria-current',String(Number(b.dataset.courseLesson)===Number(id)));
  updateAdminLessonPreview(row.querySelector('form[data-lesson-preview]'));
  host.hidden=false;
  if(compactCourse())workspace.setAttribute('data-mobile-lesson-open','');
  return true;
 }
 function showTab(next,force=false){
  if(!course||(!force&&!canLeave(workspace)))return;restoreLesson();tab=next;
  for(const b of workspace.querySelectorAll('[data-course-tab]'))b.setAttribute('aria-pressed',String(b.dataset.courseTab===tab));
  const body=workspace.querySelector('[data-course-body]'),form=card.querySelector('form[data-course-edit]');
  if(tab==='details'){
   body.replaceChildren(card);card.hidden=false;card.open=true;card.classList.add('studio-course-active-details');
   for(const label of form.querySelectorAll('label'))label.hidden=false;
   for(const child of [...card.children])child.hidden=false;
   return;
  }
  // The same existing course form remains available, but outside the visible content area.
  workspace.querySelector('[data-course-form-storage]').append(card);
  const lessons=state.admin.lessons.filter(l=>Number(l.course_id)===Number(course.id)).sort((a,b)=>Number(a.sort_order)-Number(b.sort_order)||Number(a.id)-Number(b.id));
  const row=(l,i)=>'<button type="button" class="studio-mentor-nav-row studio-course-lesson-row" data-course-lesson="'+Number(l.id)+'"><span class="studio-course-index">'+String(i+1).padStart(2,'0')+'</span>'+(adminLessonArtwork(l)?'<img data-lesson-artwork src="'+esc(adminLessonArtwork(l))+'" alt="" loading="lazy">':'<span class="studio-course-video-icon">'+studioIcon('video')+'</span>')+'<span><strong>'+esc(l.title)+'</strong><small>'+Number(l.duration||0)+' min · '+(l.published===1?tr('Published','Publicado','Опубліковано'):tr('Draft','Borrador','Чернетка'))+'</small></span></button>';
  body.innerHTML='<div class="studio-course-content '+(view==='split'?'is-split':'')+'"><aside class="studio-course-panel studio-course-lesson-nav"><header><strong>'+tr('Course content','Contenido del curso','Зміст курсу')+'</strong><span>'+lessons.length+'</span></header><div>'+lessons.map(row).join('')+'</div></aside><div class="studio-course-mobile-back" hidden><button type="button" class="btn btn-outline" data-course-lesson-back>'+tr('Back to course content','Volver al contenido','До змісту курсу')+'</button></div><div class="studio-course-panel" data-course-lesson-editor hidden></div></div>';
  if(view==='split'&&!compactCourse()&&lessons.length){body.querySelector('[data-course-lesson-editor]').hidden=false;chooseLesson(lessons[0].id)}
 }
 function open(id,next='content',lessonId=null){
  const c=state.admin?.courses.find(x=>Number(x.id)===Number(id));if(!c)return;
  if(course&&!close())return;
  const selected=catalog.querySelector('#admin-course-detail-'+Number(id));if(!selected)return;
  course=c;view=compactCourse()?'structure':'split';listScroll=0;card=selected;cardAnchor=document.createComment('course card anchor');card.before(cardAnchor);
  const count=state.admin.lessons.filter(l=>Number(l.course_id)===Number(id)).length,status=c.active===1?tr('Published','Publicado','Опубліковано'):c.active===2?tr('Archived','Archivado','Архів'):tr('Draft','Borrador','Чернетка');
  workspace.innerHTML='<button type="button" class="studio-course-back" data-course-back>'+tr('All courses','Todos los cursos','Усі курси')+'</button><header class="studio-course-workspace-head"><div class="studio-course-workspace-identity">'+(card.querySelector('.studio-course-cover')?.outerHTML||'')+'<div><h2>'+esc(c.title)+'</h2><span class="studio-status '+(c.active===1?'is-success':'is-neutral')+'">'+status+'</span> <small>'+count+' '+tr('lessons','clases','уроків')+'</small></div></div><button type="button" class="btn btn-red" data-course-add-lesson '+(c.active===2?'disabled':'')+'>'+tr('Add lesson','Añadir clase','Додати урок')+'</button></header><nav class="studio-commerce-tabs">'+[['content','Content','Contenido','Зміст'],['details','Details & pricing','Detalles y precios','Деталі та ціни']].map(([key,en,es,uk])=>'<button type="button" data-course-tab="'+key+'">'+tr(en,es,uk)+'</button>').join('')+'<button type="button" data-open-course-students>'+tr('Students','Alumnas','Учениці')+' '+icon('arrow-up-right',16)+'</button></nav><div data-course-body></div><div data-course-form-storage hidden></div>';
  workspace.querySelector('[data-course-form-storage]').append(card);
  catalog.hidden=true;head.hidden=true;if(actionbar)actionbar.hidden=true;if(title)title.hidden=true;workspace.hidden=false;showTab(next==='pricing'?'details':next==='students'?'content':next,true);
  if(lessonId&&next==='content'){const host=workspace.querySelector('[data-course-lesson-editor]');if(host)host.hidden=false;if(chooseLesson(lessonId)&&compactCourse())workspace.querySelector('.studio-course-mobile-back').hidden=false}
 }
 catalog.addEventListener('click',ev=>{const summary=ev.target.closest('.studio-course-card>summary');if(!summary)return;ev.preventDefault();open(Number(summary.parentElement.id.replace('admin-course-detail-','')))});
 workspace.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-course-back')){close();return}
  if(b.dataset.courseTab){showTab(b.dataset.courseTab);return}
  if(b.hasAttribute('data-course-lesson-back')){if(!canLeave(workspace.querySelector('[data-course-lesson-editor]')))return;const id=lesson?.id.replace('admin-lesson-detail-','');restoreLesson();const host=workspace.querySelector('[data-course-lesson-editor]');if(host)host.hidden=true;workspace.querySelector('.studio-course-mobile-back').hidden=true;window.scrollTo({top:listScroll,behavior:'auto'});workspace.querySelector('[data-course-lesson="'+Number(id)+'"]')?.focus({preventScroll:true});return}
  if(b.dataset.courseLesson){if(compactCourse()){listScroll=window.scrollY;if(chooseLesson(b.dataset.courseLesson)){workspace.querySelector('.studio-course-mobile-back').hidden=false;workspace.querySelector('.studio-course-mobile-back').scrollIntoView({block:'start'});}return}if(view==='structure'){view='split';showTab('content',true)}const host=workspace.querySelector('[data-course-lesson-editor]');if(host)host.hidden=false;chooseLesson(b.dataset.courseLesson);return}
  if(b.hasAttribute('data-course-add-lesson')){openQuickLesson(course.id);return}
  if(b.hasAttribute('data-open-course-students')){const id=course.id;if(!close())return;await root._activateStudio('students');const f=root.querySelector('[data-student-filter]');if(f&&[...f.elements.course.options].some(o=>o.value===String(id))){f.elements.course.value=String(id);f.requestSubmit()}return}
 });
 root._openCourseWorkspace=open;root._closeCourseWorkspace=close;
 root._courseWorkspaceContext=()=>course?{id:course.id,tab,lessonId:lesson?Number(lesson.id.replace('admin-lesson-detail-','')):null}:null;
}
function organizeAdminStudio(root,defaultGroup='overview'){
 if(!root)return;
 const groups=[
  ['overview',t('Overview','Resumen')],
  ['courses',(state.admin?.courses||[]).length===1?(state.lang==='uk'?'Налаштування програми':t('Program settings','Ajustes del programa')):t('Courses','Cursos')],
  ['school',t('Video lessons','Videoclases')],
  ['homework',t('Homework','Tareas')],
  ['certificates',t('Certificates','Certificados')],
  ['students',t('Students','Alumnas')],
  ['mentorship',t('Mentorship','Mentoría')],
  ['business',t('Orders','Pedidos')],
  ['payments',t('Payments','Pagos')],
  ['analytics',t('Analytics','Análisis')],
  ['marketing',t('Promo codes','Códigos promocionales')],
  ['bundles',state.lang==='uk'?'Пакети':t('Bundles','Paquetes')],
  ['waitlist',t('Waitlist','Lista de espera')],
  ['website',t('Website','Sitio web')],
  ['system',t('Settings','Configuración')]
 ];
 const category=heading=>{
  const h=heading.toLowerCase();
  if(/mentorship/.test(h))return 'mentorship';if(/homework/.test(h))return 'homework';if(/certificate/.test(h))return 'certificates';
  if(/student directory|give a student|certificate|closure|privacy/.test(h))return 'students';
  if(/purchase requests/.test(h))return 'business';
  if(/payment|commercial launch|mail health/.test(h))return 'system';
  if(/3\+1|bundle/.test(h))return 'bundles';if(/waitlist/.test(h))return 'waitlist';if(/promo codes/.test(h))return 'marketing';
  if(/analytics/.test(h))return 'analytics';
  if(/faq and policies|public media|page content|editorial|website|site copy/.test(h))return 'website';
  if(/staff assignments|security|recovery|backup|operations|infrastructure|two.factor|authenticator/.test(h))return 'system';
  if(/add a course|edit courses|guru terms/.test(h))return 'courses';
  if(/bundle/.test(h))return 'bundles';
  if(/course|lesson|material|readiness/.test(h))return 'school';
  return 'overview';
 };
 const sections=new Map(groups.map(([key,label])=>{
  const existing=root.querySelector(':scope > #studio-'+key);if(existing)return [key,existing];
  const section=document.createElement('section');section.className='admin-studio-group';section.id='studio-'+key;
  const title=document.createElement('h3');title.className='admin-studio-group-title';title.textContent=label;title.tabIndex=-1;section.append(title);
  return [key,section];
 }));
 let group=defaultGroup;
 for(const node of [...root.children]){
  if(node.matches('.admin-studio-index,.admin-studio-group,.studio-topbar,.studio-initial,.studio-nav-backdrop,#studioRefreshDeferred'))continue;
  const heading=node.matches('h3')?node:node.matches('section')?node.querySelector('h3'):null;
  if(node.dataset.studioGroup&&sections.has(node.dataset.studioGroup))group=node.dataset.studioGroup;else if(heading)group=category(heading.textContent||'');
  sections.get(group).append(node);
 }
 const nav=root.querySelector(':scope > .admin-studio-index')||document.createElement('nav');nav.className='admin-studio-index';nav.setAttribute('aria-label',t('Admin sections','Secciones de administración'));
 if(!nav.isConnected){
  nav.innerHTML='<a class="studio-brand" href="#/admin/overview" aria-label="Legwork Studio"><img class="brand-logo" src="/brand-logo-black.svg" width="266" height="149" alt="" decoding="async"><span> '+t('Studio','Studio')+'</span></a><div class="studio-nav-items"></div><a class="studio-nav-student" href="#/account?preview=student&amp;tab=overview">'+icon('book-open',18)+esc(state.lang==='uk'?'Кабінет учениці':t('Student App','Área de estudiante'))+'</a><a class="studio-nav-website" href="#/">'+icon('external-link',18)+esc(state.lang==='uk'?'На сайт':t('Visit website','Ir al sitio web'))+'</a><div class="studio-owner"><span class="studio-owner-avatar">'+esc(String(state.user.name||'?').slice(0,1).toUpperCase())+'</span><div><strong>'+esc(state.user.name||'')+'</strong><small>'+t('School owner','Propietaria')+'</small></div></div>';
  root.prepend(nav);
 }
 let top=root.querySelector(':scope > .studio-topbar');
 if(!top){top=document.createElement('header');top.className='studio-topbar shared-header';top.innerHTML='<a href="#/admin/overview" class="studio-header-brand" aria-label="Legwork Studio"><img class="brand-logo" src="/brand-logo-black.svg" width="266" height="149" alt="" decoding="async"></a><div class="studio-top-actions"><a class="studio-website-shortcut shared-header-action" href="#/" aria-label="'+esc(t('Visit website','Ir al sitio web'))+'" title="'+esc(t('Visit website','Ir al sitio web'))+'">'+icon('external-link',20)+'</a><details class="studio-profile-menu"><summary aria-label="'+esc(t('Account','Cuenta'))+'" title="'+esc(t('Account','Cuenta'))+'"><span class="studio-owner-avatar">'+esc(String(state.user.name||'?').slice(0,1).toUpperCase())+'</span></summary><div class="studio-profile-popover"><div class="studio-account-identity"><span class="studio-owner-avatar" aria-hidden="true">'+esc(String(state.user.name||'?').slice(0,1).toUpperCase())+'</span><div><strong>'+esc(state.user.name||'')+'</strong><small>'+esc(t('School owner','Propietaria'))+'</small></div></div><button type="button" data-studio-profile-website>'+icon('website',19)+esc(state.lang==='uk'?'Управління сайтом':t('Website management','Gestionar sitio web'))+'</button><button type="button" data-studio-profile-settings>'+icon('settings',19)+t('Settings','Configuración')+'</button><a class="studio-student-link" href="#/account?preview=student&amp;tab=overview">'+icon('book-open',19)+esc(state.lang==='uk'?'Кабінет учениці':t('Student cabinet','Área de estudiante'))+'</a><a class="studio-website-link" href="#/">'+icon('external-link',19)+esc(state.lang==='uk'?'На сайт':t('Visit website','Ir al sitio web'))+'</a><a data-studio-context-back hidden href="#/">'+icon('chevron-left',19)+esc(t('Back to page','Volver a la página'))+'</a><button type="button" id="logout">'+icon('log-out',19)+t('Log out','Cerrar sesión')+'</button></div></details></div>';root.insertBefore(top,nav.nextSibling);}
 nav.id='studioMobileNavigation';
 // Four primary destinations are always available; account destinations live in the profile menu.
 for(const [selector,group] of [['[data-studio-profile-settings]','system'],['[data-studio-profile-website]','website']]){
  top.querySelector(selector).onclick=()=>{root._activateStudio?.(group,{focus:true,scroll:true});top.querySelector('.studio-profile-menu').open=false};
 }
 const accountMenu=top.querySelector('.studio-profile-menu');
 if(!accountMenu.dataset.bound){accountMenu.dataset.bound='true';const summary=accountMenu.querySelector('summary');accountMenu.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&accountMenu.open){ev.preventDefault();ev.stopPropagation();accountMenu.open=false;summary.focus()}});accountMenu.addEventListener('focusout',ev=>{if(ev.relatedTarget&&!accountMenu.contains(ev.relatedTarget))accountMenu.open=false});accountMenu.addEventListener('click',ev=>{if(ev.target.closest('a'))accountMenu.open=false});root.addEventListener('click',ev=>{if(!accountMenu.contains(ev.target))accountMenu.open=false});if(!window._studioAccountOutside){window._studioAccountOutside=true;document.addEventListener('pointerdown',ev=>{const menu=document.querySelector('.studio-profile-menu[open]');if(menu&&!menu.contains(ev.target))menu.open=false})}}
 // Clear obsolete drawer history entries without changing the current route.
 if(history.state?.studioDrawer){const {studioDrawer,...rest}=history.state;history.replaceState(rest,'',location.href)}
 const validGroups=new Set(groups.map(([key])=>key));
 const activate=(key,{focus=false,scroll=false,route=true}={})=>{
  if(!validGroups.has(key))return;
  const previous=root.dataset.activeGroup;
  if(key!==previous&&(previous==='school'||(previous==='courses'&&state.admin?.courses.length===1))){
   const currentSection=sections.get(previous);
   if(currentSection?.querySelector('form[data-sending="true"]'))return;
   if(currentSection&&dirtyAdminEditors(currentSection).length&&!askConfirmation(t('Leave unsaved content edits?','¿Salir sin guardar los cambios?')))return;
  }
  if(key!=='courses'&&!root._closeCourseWorkspace?.()&&root._closeCourseWorkspace)return;
  if(key!=='system'&&previous==='system'){
   const forms=[...root.querySelectorAll('#studioGeneralForm,#studioAttentionPreferences')];
   if(forms.some(form=>form.getAttribute('aria-busy')==='true'))return;
   const dirty=forms.filter(editorDirty);
   if(dirty.length&&!askConfirmation(t('Leave without saving settings?','¿Salir sin guardar la configuración?')))return;
   for(const form of dirty){form._discardSettings?.();markEditorSaved(form);form.dispatchEvent(new Event('input'));}
  }
  if(key!=='website'&&root.dataset.activeGroup==='website'&&dirtyAdminEditors(root).some(el=>el.closest('#studio-website'))&&!askConfirmation(t('Leave unsaved website content?','¿Salir sin guardar el contenido?')))return;
  if(key!=='homework'&&root.querySelector('#studioHomeworkHeading')?._hasUnsavedHomework?.()&&!askConfirmation(t('Leave unsaved homework feedback?','¿Salir sin guardar los comentarios?')))return;
  if(key!=='mentorship'&&root.querySelector('#adminMentorshipQueue')?._hasUnsavedMentorship?.()&&!askConfirmation(t('Leave unsaved feedback?','¿Salir sin guardar los comentarios?')))return;
  const directory=root.querySelector('[data-student-directory]');
  if(key!=='students'&&directory?.querySelector('dialog[open]')&&!directory._closeStudent?.()){if(studioRoute(location.hash)!=='students')history.pushState(history.state,'','/#/admin/students');return}

  if(key!=='system'&&root.dataset.activeGroup==='system')root.querySelector('[data-owner-settings="security-activity"]')?._deactivateSecurityActivity?.();
  root.dataset.activeGroup=key;
  for(const [id,section] of sections)section.hidden=key!==id;
  for(const control of nav.querySelectorAll('[data-studio-tab]')){
   const selected=control.dataset.studioTab===studioSpaceFor(key)?.[0];control.setAttribute('aria-pressed',String(selected));if(selected)control.setAttribute('aria-current','page');else control.removeAttribute('aria-current');
  }
  if(route&&location.hash!=='#/admin/'+key)history.pushState(history.state,'','/#/admin/'+key)
  const destination=sections.get(key);
  if(scroll)window.scrollTo({top:0,behavior:'auto'});
  const focusTarget=focus==='view'?destination?.querySelector(':scope > nav.studio-space-tabs [aria-current="page"]'):null;
  if(focus)(focusTarget||destination?.firstElementChild)?.focus({preventScroll:true});
  return root._loadStudioGroup?.(key);
 };
 root._activateStudio=activate;
 const navItems=nav.querySelector('.studio-nav-items');
 if(!navItems.childElementCount){
  for(const [key,label] of studioSpaces().slice(0,4)){
   const control=document.createElement('button');control.type='button';control.dataset.studioTab=key;control.setAttribute('aria-controls','studio-'+key);control.setAttribute('aria-label',label);control.innerHTML=workspaceIcon(key)+'<span>'+esc(label)+'</span>';
   control.addEventListener('click',()=>root._activateStudio(key,{focus:true,scroll:true}));navItems.append(control);
  }
 }
 for(const [key] of groups){const section=sections.get(key);if(section.isConnected)continue;root.append(section)}
 activate(validGroups.has(root.dataset.activeGroup)?root.dataset.activeGroup:'overview',{route:false});
 for(const key of ['school','courses']){
  const section=sections.get(key);if(section.querySelector(':scope > .studio-school-actions'))continue;
  const bar=document.createElement('div');bar.className='studio-school-actions';bar.innerHTML=key==='school'?'<button type="button" class="btn btn-red" data-studio-add-lesson>'+t('Add lesson','Añadir clase')+'</button>':'<button type="button" class="btn btn-red" data-studio-add-course>'+t('Create course','Crear curso')+'</button>';
  section.firstElementChild.after(bar);
  if(key==='courses'&&state.admin?.courses.length===1)bar.hidden=true;
  if(key==='school')bar.firstElementChild.onclick=()=>openQuickLesson();
  else bar.firstElementChild.onclick=()=>openCourseCreation(root);
 }
 if(!root.querySelector('.studio-search'))mountStudioSearch(root,nav);
 mountEditorWarnings(root);
 for(const [key,section] of sections){const empty=[...section.children].filter(el=>!el.matches('.studio-space-tabs')).length===1;const existing=section.querySelector(':scope > .studio-empty');if(!empty&&existing&&[...section.children].filter(el=>!el.matches('.studio-space-tabs')).length>2)existing.remove();else if(empty){const message=document.createElement('p');message.className='studio-empty';message.setAttribute('role','status');message.textContent=t('Loading tools…','Cargando herramientas…');section.append(message)}

 }
 // Related work stays in one primary destination, with compact local navigation.
 for(const [key,section] of sections){
  const space=studioSpaceFor(key);if(!space||space[2].length<2||section.querySelector(':scope > .studio-space-tabs'))continue;
  const tabs=document.createElement('nav');tabs.className='studio-space-tabs';tabs.setAttribute('aria-label',space[1]);
  for(const id of space[2].filter(id=>id!=='analytics')){
   const button=document.createElement('button');button.type='button';button.dataset.studioView=id;button.setAttribute('aria-controls','studio-'+id);button.textContent=id==='school'?(state.lang==='uk'?'Відеоуроки':t('Video classes','Videoclases')):id==='courses'?(state.lang==='uk'?'Програма':t('Program','Programa')):groups.find(([k])=>k===id)[1];if(id===key)button.setAttribute('aria-current','page');
   button.onclick=()=>root._activateStudio(id,{focus:'view',scroll:true});tabs.append(button);
  }
  section.firstElementChild.after(tabs);
 }
 mountCourseWorkspace(root);
 mountWebsiteTabs(root);
 mountOwnerSettings(root);
 focusStudioTarget(root);
}
function mountOwnerNotifications(host,root,user,loc){
 const keys=['orders','homework','mentorship'];
 const options=[
  ['orders','shopping-bag',loc('Purchase requests','Solicitudes de compra','Запити на купівлю'),loc('Orders waiting for you to check payment.','Pedidos pendientes de verificar el pago.','Замовлення, що очікують перевірку оплати.')],
  ['homework','clipboard-check',loc('Homework to review','Tareas para revisar','Домашні завдання'),loc('New work and feedback awaiting approval.','Tareas nuevas y comentarios pendientes de aprobación.','Нові роботи й відгуки, які треба затвердити.')],
  ['mentorship','message-circle',loc('Mentorship requests','Solicitudes de mentoría','Запити на розбір'),loc('Requests awaiting payment or your feedback.','Solicitudes pendientes de pago o de tus comentarios.','Запити, що очікують оплати або твого відгуку.')]
 ];
 host.innerHTML='<form id="studioAttentionPreferences"><fieldset disabled aria-label="'+esc(loc('Notification types','Tipos de avisos','Типи сповіщень'))+'">'+options.map(([key,glyph,label,description])=>'<label class="studio-owner-preference"><span class="studio-owner-preference-icon" aria-hidden="true">'+icon(glyph,19)+'</span><span><strong>'+esc(label)+'</strong><small id="studio-preference-'+key+'">'+esc(description)+'</small></span><input class="studio-owner-switch" type="checkbox" role="switch" name="'+key+'" aria-label="'+esc(label)+'" aria-describedby="studio-preference-'+key+'"></label>').join('')+'</fieldset><p data-preference-status role="status" class="studio-owner-section-note"></p><div class="studio-settings-footer"><button type="button" data-retry-preferences data-no-action-icon class="btn btn-small btn-outline" hidden>'+esc(loc('Try again','Reintentar','Спробувати ще раз'))+'</button><button type="submit" class="btn btn-small btn-red" disabled>'+esc(loc('Save notifications','Guardar avisos','Зберегти сповіщення'))+'</button></div></form>';
 const form=host.querySelector('form'),fields=form.querySelector('fieldset'),status=form.querySelector('[data-preference-status]'),save=form.querySelector('[type=submit]'),retry=form.querySelector('[data-retry-preferences]');
 const active=()=>form.isConnected&&state.user===user;
 let saved=null,busy=false;
 const sync=()=>{save.disabled=busy||!saved||!editorDirty(form)};
 const apply=values=>{
  if(!values||keys.some(key=>typeof values[key]!=='boolean'))throw Error('Missing notification preferences');
  saved=values;form._discardSettings();markEditorSaved(form);sync();
 };
 form._discardSettings=()=>{if(saved)for(const key of keys)form.elements[key].checked=saved[key];};
 form.addEventListener('input',()=>{if(!busy)status.textContent='';sync()});
 async function load(){
  retry.hidden=true;status.textContent=loc('Loading preferences…','Cargando preferencias…','Завантажуємо налаштування…');
  try{const response=await api('/admin/attention/preferences');if(active()){apply(response.preferences);fields.disabled=false;status.textContent=''}}
  catch{if(active()){status.textContent=loc('Could not load preferences.','No se pudieron cargar las preferencias.','Не вдалося завантажити налаштування.');retry.hidden=false;}}
 }
 retry.onclick=load;
 form.addEventListener('submit',async event=>{
  event.preventDefault();event.stopPropagation();if(save.disabled)return;
  const next=Object.fromEntries(keys.map(key=>[key,form.elements[key].checked]));
  busy=true;fields.disabled=true;form.setAttribute('aria-busy','true');sync();
  try{
   const response=await api('/admin/attention/preferences','PUT',next);if(!active())return;
   apply(response.preferences);status.textContent=loc('Notifications saved.','Avisos guardados.','Сповіщення збережено.');
   void root._reloadStudioAttention?.();
  }catch{if(active())status.textContent=loc('Could not save. Your selection is still here; try again.','No se pudo guardar. Tu selección sigue aquí; vuelve a intentarlo.','Не вдалося зберегти. Обрані перемикачі не скинулись; спробуй ще раз.')}
  finally{busy=false;fields.disabled=false;form.removeAttribute('aria-busy');sync()}
 });
 let initialized=false;host._loadPreferences=()=>{if(!initialized){initialized=true;void load();}};
}
function mountOwnerSettings(root){
 const loc=(en,es,uk)=>state.lang==="uk"?uk:t(en,es);
 const section=root.querySelector('#studio-system');if(!section)return;
 let shell=section.querySelector(':scope > .studio-settings-shell');
 const user=state.user;
 if(!shell){
  shell=document.createElement('div');shell.className='studio-settings-shell';
  const headline=(id,en,es,uk)=>'<h4 id="'+id+'">'+esc(loc(en,es,uk))+'</h4>';
  const disclosure=(key,en,es,uk)=>'<details class="studio-owner-settings-disclosure" data-owner-settings="'+key+'"><summary>'+esc(loc(en,es,uk))+'</summary><div class="studio-settings-items"></div></details>';
  shell.innerHTML=
   '<section class="studio-owner-settings-block studio-owner-profile" aria-labelledby="owner-settings-profile"><div class="studio-owner-hero"><span class="studio-owner-avatar" aria-hidden="true">'+esc(String(user?.name||'?').trim().slice(0,1).toUpperCase())+'</span><div><h4 id="owner-settings-profile">'+esc(loc('Profile','Perfil','Профіль'))+'</h4><strong data-owner-display-name>'+esc(user?.name||'')+'</strong><span>'+esc(loc('School owner','Propietaria de la escuela','Власниця школи'))+'</span></div></div><div data-owner-settings="profile"></div></section>'+
   '<section class="studio-owner-settings-block studio-owner-notifications" aria-labelledby="owner-settings-notifications">'+headline('owner-settings-notifications','Notifications','Avisos','Сповіщення')+'<div data-owner-settings="notifications"></div></section>'+
   '<section class="studio-owner-settings-block studio-owner-security" aria-labelledby="owner-settings-security">'+headline('owner-settings-security','Account security','Seguridad de la cuenta','Безпека акаунта')+'<div data-owner-settings="password"></div>'+disclosure('mfa','Two-factor authentication','Autenticación en dos pasos','Двофакторна автентифікація')+(user?.role==='admin'?disclosure('security-activity','Security activity','Actividad de seguridad','Журнал безпеки'):'')+'</section>';
  section.append(shell);
  mountAdminSecurityActivity(shell.querySelector('[data-owner-settings="security-activity"]'),root,user,loc);
  mountOwnerNotifications(shell.querySelector('[data-owner-settings="notifications"]'),root,user,loc);
  const general=shell.querySelector('[data-owner-settings="profile"]');
  const opt=(code,label)=>'<option value="'+code+'" '+(state.lang===code?'selected':'')+'>'+label+'</option>';
  general.innerHTML='<form id="studioGeneralForm" class="studio-general-form"><div class="studio-settings-fields"><label>'+t('Owner name','Nombre de la propietaria')+'<input class="field" name="name" maxlength="80" required value="'+esc(user?.name||'')+'" autocomplete="name"></label><label>'+t('Interface language','Idioma de interfaz')+'<select class="field" name="language">'+interfaceLanguages.map(([code,label])=>opt(code,label)).join('')+'</select></label></div><p data-general-error class="studio-setting-error" role="alert" hidden></p><footer class="studio-settings-footer"><button type="submit" class="btn btn-red" disabled>'+t('Save changes','Guardar cambios')+'</button></footer></form>';
  const form=general.querySelector('form'),submit=form.querySelector('[type="submit"]'),error=form.querySelector('[data-general-error]');
  let busy=false;const sync=()=>{submit.disabled=busy||!editorDirty(form)||!form.elements.name.value.trim();};
  form._discardSettings=()=>{form.elements.name.value=state.user.name;form.elements.language.value=state.lang;};
  markEditorSaved(form);form.addEventListener('input',sync);form.addEventListener('change',sync);
  form.addEventListener('submit',async event=>{
   event.preventDefault();event.stopPropagation();if(busy||!editorDirty(form))return;
   const name=form.elements.name.value.trim(),next=form.elements.language.value;
   if(!name||name.length>80||!supportsLanguage(next))return;
   busy=true;error.hidden=true;form.setAttribute('aria-busy','true');for(const field of [form.elements.name,form.elements.language])field.disabled=true;sync();
   try{
    if(name!==user.name){const result=await api('/profile','PATCH',{name});if(state.user!==user||!form.isConnected)return;Object.assign(user,result.profile);form.elements.name.value=user.name;for(const owner of root.querySelectorAll('.studio-owner strong,.studio-account-identity strong,[data-owner-display-name]'))owner.textContent=user.name;for(const avatar of root.querySelectorAll('.studio-owner-avatar'))avatar.textContent=String(user.name||'?').slice(0,1).toUpperCase();}
    if(state.user!==user||!form.isConnected)return;
    markEditorSaved(form);notice(t('Settings saved','Configuración guardada'),'success');if(next!==state.lang)selectLanguage(next);
   }catch(err){if(form.isConnected&&state.user===user){error.textContent=translateText(err.message,state.lang);error.hidden=false}}
   finally{busy=false;form.removeAttribute('aria-busy');for(const field of [form.elements.name,form.elements.language])field.disabled=false;sync()}
  });sync();
  const security=shell.querySelector('[data-owner-settings="password"]');
  security.innerHTML='<div class="studio-setting-row"><span>'+esc(loc('Password and devices','Contraseña y dispositivos','Пароль і пристрої'))+'</span><button type="button" data-no-action-icon data-owner-security class="btn btn-outline btn-small">'+esc(loc('Manage','Gestionar','Керувати'))+'</button></div><dialog id="ownerSecurityDialog" class="studio-student-modal" aria-label="'+esc(t('Account security','Seguridad de la cuenta'))+'"><div class="student-profile-modal-content"><header><h3>'+t('Account security','Seguridad de la cuenta')+'</h3><button type="button" data-owner-security-close class="studio-icon-button" aria-label="'+esc(t('Close','Cerrar'))+'">'+icon('x',20)+'</button></header><form id="passwordForm" class="form"><label>'+t('Current password','Contraseña actual')+'<input class="field" type="password" name="current_password" autocomplete="current-password" required maxlength="128"></label><label>'+t('New password (12+ characters)','Nueva contraseña (12+ caracteres)')+'<input class="field" type="password" name="new_password" autocomplete="new-password" required minlength="12" maxlength="128"></label><label>'+t('Confirm new password','Confirmar contraseña nueva')+'<input class="field" type="password" name="confirm_password" autocomplete="new-password" required minlength="12" maxlength="128"></label><button class="btn btn-red" type="submit">'+t('Change password','Cambiar contraseña')+'</button></form><form id="revokeSessionsForm" class="form"><label>'+t('Current password','Contraseña actual')+'<input class="field" type="password" name="password" autocomplete="current-password" required maxlength="128"></label><button type="submit" class="btn btn-outline">'+t('Sign out other devices','Cerrar sesión en otros dispositivos')+'</button></form></div></dialog>';
  const ownerDialog=security.querySelector('#ownerSecurityDialog');security.querySelector('[data-owner-security]').onclick=()=>ownerDialog.showModal();security.querySelector('[data-owner-security-close]').onclick=()=>ownerDialog.close();ownerDialog.addEventListener('close',()=>ownerDialog.querySelectorAll('form').forEach(form=>form.reset()));
 }
 for(const node of [...section.children]){
  if(node===shell||node.classList.contains('admin-studio-group-title')||node.classList.contains('studio-empty')||node.classList.contains('studio-group-skeleton'))continue;
  if(node.dataset.settingsCategory==='mfa')shell.querySelector('[data-owner-settings="mfa"] .studio-settings-items').append(node);
 }
 if(root.dataset.activeGroup==='system')shell.querySelector('[data-owner-settings="notifications"]')?._loadPreferences?.();
 mountEditorWarnings(root);
}
async function adminPaymentSettingsPanel(){
 const loc=(en,es,uk)=>state.lang==="uk"?uk:t(en,es);
 const root=$('#adminMount'),user=state.user;const [config]=await Promise.allSettled([api('/payments/config')]);if(root!==$('#adminMount')||user!==state.user||!root)return;
 const p=config.status==='fulfilled'?config.value:null;
 const value=p?(p.enabled?loc('Enabled','Activado','Увімкнено'):loc('Not enabled','No activado','Не увімкнено')):loc('Could not check','No se pudo verificar','Не вдалося перевірити');
 root.insertAdjacentHTML('beforeend','<div class="studio-setting-row" data-owner-payments><span>'+esc(loc('Online payments','Pagos en línea','Онлайн-оплата'))+'</span><strong>'+esc(value)+'</strong></div>');
}
function mountWebsiteTabs(root){
 const section=root.querySelector('#studio-website');if(!section)return;
 const tabs=[['pages',t('Pages','Páginas')],['media',t('Media library','Biblioteca multimedia')],['faq','FAQ'],['legal','Legal'],['seo','SEO']];
 let nav=section.querySelector('[data-website-tabs]');
 if(!nav){nav=document.createElement('div');nav.className='studio-space-tabs website-studio-tabs';nav.dataset.websiteTabs='true';nav.setAttribute('role','group');nav.setAttribute('aria-label',t('Website tools','Herramientas del sitio'));nav.innerHTML=tabs.map(([key,label])=>'<button type="button" data-website-tab="'+key+'">'+esc(label)+'</button>').join('')+'<label class="website-tools-mobile">'+esc(t('Website tools','Herramientas del sitio'))+'<select class="field" data-website-select>'+tabs.map(([key,label])=>'<option value="'+key+'">'+esc(label)+'</option>').join('')+'</select></label>';(section.querySelector(':scope > nav.studio-space-tabs')||section.firstElementChild).after(nav)}
 const show=key=>{
  if(!tabs.some(([id])=>id===key))return;state.websiteTab=key;const select=nav.querySelector('[data-website-select]');if(select)select.value=key;
  for(const b of nav.querySelectorAll('button')){const selected=b.dataset.websiteTab===key;b.setAttribute('aria-pressed',String(selected));if(selected)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
  for(const panel of section.querySelectorAll(':scope > [data-website-panel]')){panel.hidden=!panel.dataset.websitePanel.split(' ').includes(key);if(panel.dataset.websitePanel.includes('pages'))panel._websiteMode?.(key)}
 };
 root._selectWebsiteTab=show;nav.onclick=ev=>{const key=ev.target.closest('[data-website-tab]')?.dataset.websiteTab;if(key)show(key)};nav.onchange=ev=>{if(ev.target.matches('[data-website-select]'))show(ev.target.value)};show(state.websiteTab||'pages');
}
// Contextual editing uses existing authenticated editor endpoints, never editable public HTML.
function focusStudioTarget(root){
 const params=new URLSearchParams(location.hash.split('?')[1]||''),edit=params.get('edit'),from=params.get('from')||'';
 const back=root.querySelector('[data-studio-context-back]');
 if(back){const valid=/^(home|courses|shop|mentorship|course(?:\/[a-z0-9-]+)?|lesson\/\d+|bundle\/\d+|study\/\d+|policy\/(privacy|terms|refunds))$/.test(from);
  back.hidden=!valid;back.href=valid?'#/'+(from==='home'?'':from):'#/';back.title=t('Back to page','Volver a la página');back.setAttribute('aria-label',back.title)}
 if(!edit||root._lastContextEdit===edit)return;
 let target,selectValue=null;
 if(/^text-(home|course|mentorship)$/.test(edit)){
  root._selectWebsiteTab?.('pages');root.querySelector('[data-website-panel~="pages"]')?._openPage?.(edit.slice(5),editorialLang());
  target=root.querySelector('form[data-editor-page="'+edit.slice(5)+'"][data-editor-lang="'+editorialLang()+'"]');
 }
 else if(/^lesson-\d+$/.test(edit))target=root.querySelector('#admin-lesson-detail-'+edit.slice(7));
 else if(/^course-\d+$/.test(edit)){target=root.querySelector('#admin-course-detail-'+edit.slice(7));if(target&&root._openCourseWorkspace){root._activateStudio('courses',{route:false});root._openCourseWorkspace(Number(edit.slice(7)),'details');root._lastContextEdit=edit;return}}
 else if(/^faq-(home|course|shop|mentorship)$/.test(edit)||/^policy-(privacy|terms|refunds)$/.test(edit)){const tab=edit.startsWith('policy-')?'legal':'faq';root._selectWebsiteTab?.(tab);target=root.querySelector('[data-website-panel="'+tab+'"] [data-doc-key]');selectValue=edit.startsWith('policy-')?edit.slice(7):edit}
 else if(/^media-(home|course|shop|mentorship|school)$/.test(edit)){root._selectWebsiteTab?.('media');target=root.querySelector('#adminMediaSearch');selectValue=edit.slice(6)+'_'}
 else if(edit==='media'){root._selectWebsiteTab?.('media');target=root.querySelector('#adminMediaSearch')}
 else if(edit==='mentorship')target=root.querySelector('#adminMentorshipQueue');
 else if(edit==='catalog')target=root.querySelector('#adminLessonEditor');
 else if(edit==='bundles')target=root.querySelector('#studioBundles');
 else if(edit==='new-lesson')target=root.querySelector('[data-studio-add-lesson]');
 if(!target)return;
 const section=target.closest('.admin-studio-group');if(section)root._activateStudio(section.id.slice(7),{route:false});
 root._lastContextEdit=edit;
 if(selectValue&&target.matches('select')&&[...target.options].some(o=>o.value===selectValue)){target.value=selectValue;target.dispatchEvent(new Event('change',{bubbles:true}))}
 if(selectValue&&target.matches('input')){target.value=selectValue;target.dispatchEvent(new Event('input',{bubbles:true}))}
 for(let p=target;p&&p!==root;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
 if(target.matches('.admin-edit-lesson')&&target.hidden){for(const [id,val] of [['#adminLessonSearch',''],['#adminLessonStatus','all'],['#adminLessonCourse','all']]){const input=$(id);if(input)input.value=val}updateAdminLessonFilter()}
 if(!target.matches('button,input,select,textarea,a'))target.tabIndex=-1;
 target.scrollIntoView({block:'start',behavior:'auto'});target.focus({preventScroll:true});
}
function studioOrderTable(orders){
 const statusLabel=status=>({pending:t('Pending','Pendiente'),paid:t('Paid','Pagado'),approved:t('Approved','Aprobado'),cancelled:t('Cancelled','Cancelado'),rejected:t('Rejected','Rechazado')})[status]||status;
 if(!orders.length)return '<p class="studio-table-empty">'+t('No orders yet.','Todavía no hay pedidos.')+'</p>';
 return '<div class="studio-table-wrap" tabindex="0" aria-label="'+t('Purchase requests','Pedidos')+'"><table class="studio-order-table"><thead><tr>'+[t('Order','Pedido'),t('Student','Estudiante'),t('Item','Artículo'),t('Amount','Importe'),t('Status','Estado'),t('Action','Acción')].map(v=>'<th scope="col">'+v+'</th>').join('')+'</tr></thead><tbody>'+orders.map(o=>'<tr><td>#'+Number(o.id)+'</td><td>'+esc(o.email)+'</td><td>'+esc(o.kind)+' '+Number(o.item_id)+'</td><td>'+money(o.amount)+'</td><td><span class="studio-order-status" data-order-state="'+esc(o.status)+'">'+esc(statusLabel(o.status))+'</span></td><td>'+(o.status==='pending'&&o.kind!=='mentorship'?'<button type="button" class="btn btn-small btn-outline" data-approve="'+Number(o.id)+'">'+t('APPROVE AFTER PAYMENT','APROBAR TRAS EL PAGO')+'</button>':'—')+'</td></tr>').join('')+'</tbody></table></div>';
}
function studioOverviewMarkup(a,user){
 const students=a.counts?.students,registered=a.counts?.users??a.users.length;
 return '<div class="studio-overview-intro"><h1>'+t('Overview','Resumen')+'</h1><label class="studio-overview-period"><span class="sr-only">'+t('Reporting period','Período')+'</span><select class="field" data-overview-period><option value="7">7 '+t('days','días')+'</option><option value="30" selected>30 '+t('days','días')+'</option><option value="90">90 '+t('days','días')+'</option><option value="365">365 '+t('days','días')+'</option></select></label></div><div class="studio-kpis">'+[[t('Revenue','Ingresos'),'—','revenue'],[Number.isSafeInteger(students)?t('Students','Alumnas'):t('Registered profiles','Perfiles registrados'),Number.isSafeInteger(students)?students:registered,'students'],[t('Orders','Pedidos'),'—','orders']].map(([label,value,key])=>'<div class="studio-kpi" data-overview-metric="'+key+'"><strong>'+esc(value)+'</strong><span>'+esc(label)+'</span></div>').join('')+'</div>';
}
function mountStudioOverview(overview,root,user){
 const work=document.createElement('div');work.className='studio-overview-work studio-approved-overview';work.innerHTML='<div data-overview-revenue></div><div data-overview-orders></div>';overview.append(work);
 const metrics=document.createElement('section');metrics.className='ux-metrics-panel';metrics.innerHTML='<h3>'+t('Website journey signals','Señales de navegación')+'</h3><p class="description">'+t('Optional usage counts · last 30 days. These are not unique visitors or verified sales.','Recuentos opcionales · últimos 30 días. No son visitantes únicos ni ventas verificadas.')+'</p><button type="button" class="btn btn-outline">'+t('Load usage counts','Cargar estadísticas')+'</button><div role="status"></div>';overview.append(metrics);
 const button=metrics.querySelector('button'),status=metrics.querySelector('[role=status]');
 button.onclick=async()=>{button.disabled=true;try{const result=await api('/admin/ux-metrics');if(!metrics.isConnected||state.user!==user)return;const counts=new Map(result.counts.map(r=>[r.event,r.count]));const entries=[['landing','Landing'],['catalog','Catalog'],['course','Course'],['mentorship','Mentorship'],['free_entry','Free lesson entry'],['checkout','Checkout viewed'],['study','Study opened'],['lesson_completed','Lesson marked completed'],['payment_confirmed_view','Payment confirmation viewed']];status.innerHTML='<dl class="ux-metrics-list">'+entries.map(([key,label])=>'<div><dt>'+esc(label)+'</dt><dd>'+Number(counts.get(key)||0)+'</dd></div>').join('')+'</dl>'}catch{status.textContent=t('Could not load usage counts.','No se pudieron cargar las estadísticas.')}finally{button.disabled=false}};

}
async function adminPanel(){const mount=$('#adminMount'),user=state.user;if(!mount||!user)return false;const prior=mount._adminRender||Promise.resolve();const run=prior.catch(()=>{}).then(()=>mount===$('#adminMount')&&state.user===user&&state.tab==='admin'?renderAdminPanel(mount,user):false);mount._adminRender=run;try{return await run}finally{if(mount._adminRender===run)delete mount._adminRender}}
async function renderAdminPanel(mount,user){try{await mount._studioPanelQueue?.catch(()=>{});const a=await api('/admin/overview');if(!mount||mount!==$('#adminMount')||state.user!==user||state.tab!=='admin')return false;if(!confirmEditorLeave(mount)){let banner=mount.querySelector('#studioRefreshDeferred');if(!banner){banner=document.createElement('p');banner.id='studioRefreshDeferred';banner.className='notice';banner.setAttribute('role','status');mount.querySelector('.studio-topbar')?.after(banner)}banner.textContent=t('Refresh postponed to keep your edits. Some saved data may be out of date; save your edits and reopen the workspace to refresh.','Actualización aplazada para conservar tus cambios. Algunos datos pueden estar desactualizados; guarda tus cambios y vuelve a abrir el área.');return false}state.admin=a;releaseAdminLessonPreviews();delete mount._loadStudioGroup;delete mount._studioPanelQueue;delete mount._openCourseWorkspace;delete mount._closeCourseWorkspace;delete mount._courseWorkspaceContext;delete mount._selectWebsiteTab;mount.querySelector('[data-owner-settings="security-activity"]')?._deactivateSecurityActivity?.();mount.innerHTML=studioOverviewMarkup(a,user)+'<h3>Add a course</h3><form id="courseForm" class="form"><label>Course title<input class="field" name="title" placeholder="Course title" required></label><label>URL slug<input class="field" name="slug" placeholder="course-url-slug" required minlength="2" maxlength="80" pattern="[a-z0-9-]+"></label><label>Description<textarea class="field" name="description" placeholder="What students will learn"></textarea></label><label>Self-study price · USD cents<input class="field" type="number" min="0" max="100000000" step="1" name="price" value="16000" required></label><label>Guru package price · USD cents<input class="field" type="number" min="0" max="100000000" step="1" name="guru_price" value="36000" required></label><p class="description">'+t('New courses are saved privately as drafts. Publish after adding the description, prices, lesson videos and covers.','Los cursos nuevos se guardan como borradores privados. Publícalos después de añadir descripción, precios, vídeos y portadas.')+'</p><button class="btn btn-dark">'+t('CREATE DRAFT COURSE','CREAR BORRADOR')+'</button></form><h3>Add a lesson</h3><form id="lessonForm" class="form" data-lesson-preview="1"><select name="course_id">'+a.courses.map(c=>'<option value="'+c.id+'">'+esc(c.title)+'</option>').join('')+'</select><input class="field" name="title" placeholder="Lesson title" required><input class="field" name="category" placeholder="Category" value="Legwork"><input class="field" name="level" placeholder="Level" value="Beginner"><label>Lesson duration · minutes<input class="field" name="duration" type="number" min="1" max="600" step="1" value="12" required></label><input class="field" name="video_url" type="url" placeholder="Private YouTube lesson video URL"><input class="field" name="cover_url" type="text" placeholder="Public cover URL (https:// or /media/...)"><label>Or upload cover (JPEG / PNG / WebP, max 6 MB)<input class="field" type="file" name="upload_image" accept="image/jpeg,image/png,image/webp"></label><label>Lesson price · USD cents<input class="field" name="price" type="number" min="0" max="100000000" step="1" value="1500" required></label><label><input name="free" type="checkbox"> Free lesson (still requires an account)</label>'+lessonPreviewMarkup+'<p class="description">'+t('New lessons are saved as drafts and hidden from students until published.','Las clases nuevas son borradores y no aparecen a los estudiantes hasta publicarlas.')+'</p><button class="btn btn-dark">'+t('CREATE DRAFT LESSON','CREAR BORRADOR')+'</button></form><h3>MENTORSHIP REVIEW QUEUE</h3><div id="adminMentorshipQueue"><p>Loading requests…</p></div>';// A broken auxiliary admin API must not erase course editing or private queues.
 mountCourseCreationDialog(mount);mountLessonCreationDialog(mount);
 organizeAdminStudio(mount);translatePage(mount,state.lang);
 const overview=mount.querySelector('#studio-overview');if(overview)mountStudioOverview(overview,mount,user);
 const attentionLoad=mountStudioAttention(mount,user);mountCreationDrafts(mount,user);updateAdminLessonPreview($('#lessonForm'));
 const panels=[
  ['Attention',()=>attentionLoad],
  ['Homework',()=>adminHomeworkPanel(a)],
  ['Student directory',()=>schoolTool('directory')],
  ['Orders',()=>commerceTool('orders')],
  ['Overview revenue',()=>commerceTool('overviewRevenue')],
  ['Business analytics',()=>commerceTool('analytics')],
  ['Promo codes',()=>commerceTool('promos')],
  ['Guru terms',()=>schoolTool('guruTerms')],
  ['Payment cases',()=>schoolTool('paymentCases')],
  ['Mentorship queue',()=>adminMentorshipQueuePanel()],
  ['Course and lesson editors',()=>adminExtras(a)],
  ['Material readiness',()=>renderAdminContentReadiness(a)],
  ['Catalog history',()=>mountCatalogHistory(mount)],
  ['Bundles',()=>marketingTool('bundles')],
  ['Waitlist',()=>marketingTool('waitlist')],
  ['Payment status',()=>commerceTool('payments')],
  ['Certificates',()=>adminCertificatePanel()],
  ['Page content',()=>adminEditorialPanel()],
  ['FAQ and policies',()=>schoolTool('faq')],
  ['Legal documents',()=>schoolTool('legal')],
  ['Public media',()=>adminMediaPanel()],
  ['Privacy',()=>adminPrivacyPanel()],
  ['Two-factor authentication',()=>adminMfaPanel()]
 ];
 const panelGroupFor=name=>({'Student directory':'students','Orders':'business','Overview revenue':'overview','Business analytics':'analytics','Promo codes':'marketing','Guru terms':'courses','Payment cases':'payments','Mentorship queue':'mentorship','Course and lesson editors':'school','Material readiness':'school','Catalog history':'school','Lesson content':'school','Private PDFs':'school','Bundles':'bundles','Waitlist':'waitlist','Payment status':'payments','Certificates':'certificates','Page content':'website','FAQ and policies':'website','Legal documents':'website','Public media':'website','Privacy':'students','Two-factor authentication':'system'})[name]||'overview';
 const pending=panels.slice(),loads=new Map();
 const belongs=(name,key)=>name==='Homework'?key==='homework':name==='Course and lesson editors'?['school','courses'].includes(key):panelGroupFor(name)===key;
 const alive=()=>mount===$('#adminMount')&&state.user===user&&state.tab==='admin';
 let queue=Promise.resolve();
 mount._loadStudioGroup=key=>{
  if(loads.has(key))return loads.get(key);
  const section=mount.querySelector('#studio-'+key);
  if(!section)return Promise.resolve(false);
  const waiting=pending.some(([name])=>belongs(name,key));
  if(!waiting)return Promise.resolve(true);
  const placeholder=document.createElement('div');placeholder.className='studio-group-skeleton';placeholder.innerHTML=skeletonMarkup(key==='overview'?'admin':'table',t('Loading section','Cargando sección'));
  section.setAttribute('aria-busy','true');section.append(placeholder);
  const job=queue.catch(()=>{}).then(async()=>{
   while(alive()){
    const next=pending.findIndex(([name])=>belongs(name,key));
    if(next<0)break;
    const [name,render]=pending.splice(next,1)[0];
  try{await render()}
  catch(error){
   console.warn('Admin section unavailable:',name,error?.message||'Unknown error');
   if(mount!==$('#adminMount')||state.user!==user||state.tab!=='admin')return;
   if(mount)mount.insertAdjacentHTML('beforeend','<section class="admin-section-unavailable" role="status"><strong>'+esc(name)+' temporarily unavailable</strong><p>Other admin tools are still accessible. Reload the page to retry this section.</p></section>');
  }
  if(mount!==$('#adminMount')||state.user!==user||state.tab!=='admin')return;
  const panelGroup=name==='Homework'?'homework':panelGroupFor(name);
  // Translate only newly appended panels; never detach an active editor while the rest loads.
  let editorGroup=panelGroup;
  for(const node of [...mount.children])if(!node.matches('.admin-studio-index,.admin-studio-group,.studio-topbar,.studio-initial,.studio-nav-backdrop,#studioRefreshDeferred')){
   if(name==='Course and lesson editors'){if(node.id==='adminCourseEditor')editorGroup='courses';if(node.id==='adminLessonEditor')editorGroup='school';if(node.id==='studioHomeworkHeading')editorGroup='homework';if(node.matches('h3')&&/WAITLIST/i.test(node.textContent))editorGroup='waitlist';node.dataset.studioGroup=editorGroup}
   else node.dataset.studioGroup=panelGroup;
   if(name==='Two-factor authentication')node.dataset.settingsCategory='mfa';
   if(['Material readiness','Catalog history','Lesson content','Private PDFs'].includes(name)){
    const optionalLabels={'Material readiness':t('Content readiness','Preparación del contenido'),'Catalog history':t('Change history','Historial de cambios'),'Lesson content':t('Structured lesson content','Contenido estructurado'),'Private PDFs':t('Lesson PDFs','PDF de clases')};
    const details=document.createElement('details');details.className='studio-catalog-optional';details.dataset.studioGroup=panelGroup;details.innerHTML='<summary>'+esc(optionalLabels[name])+'</summary>';node.replaceWith(details);details.append(node);
   }
   if(name==='Guru terms'&&node.querySelector('[data-guru-list]')){
    const details=document.createElement('details');details.className='studio-editor-options studio-program-guru';details.dataset.studioGroup=panelGroup;
    const summary=document.createElement('summary');summary.textContent=state.lang==='uk'?'Умови Guru':t('Guru terms','Condiciones Guru');
    node.querySelector(':scope > h3')?.remove();node.replaceWith(details);details.append(summary,node);
   }
   if(name==='Payment cases'&&node.matches('.admin-school-tools')){node.dataset.studioAttention='payment_cases';const details=document.createElement('details');details.className='studio-settings-advanced';details.dataset.studioGroup='payments';details.innerHTML='<summary>'+esc(t('Payment review cases','Casos de revisión de pagos'))+'</summary>';node.replaceWith(details);details.append(node)}translatePage(node,state.lang)
  }
  organizeAdminStudio(mount,panelGroup);
   }
   if(alive()){section.querySelector(':scope > .studio-empty')?.remove();focusStudioTarget(mount)}
   return alive();
  }).finally(()=>{placeholder.remove();section.removeAttribute('aria-busy')});
  loads.set(key,job);queue=job;mount._studioPanelQueue=job;return job;
 };
 await mount._loadStudioGroup(mount.dataset.activeGroup||'overview');
 return true;
 }catch(e){if(mount===$('#adminMount')&&state.user===user){if(mount.querySelector('.admin-studio-index'))notice(e.message,'error');else{mount.innerHTML='<div class="studio-initial" role="alert"><h2>'+t('Unable to load Admin Studio','No se pudo cargar Admin Studio')+'</h2><p>'+esc(e.message)+'</p><button type="button" class="btn btn-outline" id="retryAdminWorkspace">'+t('Try again','Reintentar')+'</button><a href="#/">'+t('View website','Ver sitio web')+' ↗</a></div>';mount.querySelector('#retryAdminWorkspace').onclick=()=>adminPanel()}}return false}}

function updateStructuredReadiness(a,root,updates){
 if(!Array.isArray(updates)||!updates.length||root!==$('#adminMount')||state.admin!==a)return;
 for(const update of updates){
  const lesson=a.lessons.find(item=>Number(item.id)===update.id);if(!lesson)continue;
  lesson.structured_content_revision=update.revision;lesson.structured_video_count=update.videoCount;lesson.curriculum_group=update.group;lesson.invalid_structured_content=false;lesson.video_ready=update.videoCount>0||Boolean(String(lesson.video_url||'').trim());
  const published=state.lessons.find(item=>Number(item.id)===update.id);if(published)published.curriculum_group=update.group;
  const editor=document.getElementById('admin-lesson-detail-'+update.id);
  if(editor){
   const hasVideo=update.videoCount>0||Boolean(String(lesson.video_url||'').trim());
   editor.dataset.hasVideo=hasVideo?'1':'0';
   const meta=editor.querySelector('.admin-lesson-summary-meta');
   if(meta)meta.innerHTML=studioLessonStatusMarkup(lesson,hasVideo);
  }
 }
 for(const group of root.querySelectorAll('[data-admin-course-group]')){
  const items=a.lessons.filter(l=>String(l.course_id)===group.dataset.adminCourseGroup);
  const incomplete=items.filter(l=>!(typeof l.video_ready==='boolean'?l.video_ready:Number(l.structured_video_count)>0||String(l.video_url||'').trim())||!String(l.cover_url||'').trim()).length;
  const label=group.querySelector('.admin-course-group-heading span');
  if(label)label.textContent=items.length+' '+t('lessons','clases')+' · '+items.filter(l=>l.published!==1).length+' '+t('drafts','borradores')+' · '+incomplete+' '+t('need materials','necesitan materiales');
 }
 renderAdminContentReadiness(a,true);updateAdminLessonFilter();
}
function renderAdminContentReadiness(a,replace=false){
 const mount=$('#adminMount');if(!mount)return;
 const lessons=a.lessons||[],courses=a.courses||[];
 const media=state.media||{};
 const checks=[
  [t('Homepage dance video','Vídeo de danza de inicio'),['home_hero_video']],
  [t('Course promotional videos','Vídeos promocionales del curso'),['course_hero_video','course_result_video']],
  [t('Story photographs','Fotografías de la historia'),Array.from({length:5},(_,i)=>'home_timeline_'+(i+1))],
  [t('Workshop gallery','Galería de talleres'),Array.from({length:7},(_,i)=>'home_workshop_'+(i+1))],
  [t('Student reviews','Opiniones del alumnado'),Array.from({length:6},(_,i)=>'home_review_'+(i+1))],
  [t('Contact and legal links','Contacto y enlaces legales'),['school_contact','school_privacy','school_terms','school_refunds']],
  [t('Social profiles','Perfiles sociales'),['school_instagram','artist_instagram','school_youtube']],
  [t('Course reviews','Opiniones del curso'),Array.from({length:10},(_,i)=>'course_review_'+(i+1))],
  [t('Mentorship example','Ejemplo de mentoría'),['mentorship_example']]
 ];
 const checklist='<div class="admin-launch-checklist"><h4>'+t('PUBLIC CONTENT CHECK','REVISIÓN DEL CONTENIDO PÚBLICO')+'</h4>'+checks.map(([label,keys])=>{const filled=keys.filter(key=>media[key]?.url||(key==='mentorship_example'&&media.mentorship_example_video?.url)||(/^(home_workshop|home_review|course_review|mentorship_review)_\d+$/.test(key)&&media[key.replace(/_(\d+)$/,'_video_$1')]?.url)).length;return '<div class="admin-launch-check-row" data-check-slots="'+esc(keys.join(','))+'"><span>'+esc(label)+'</span><strong class="'+(filled===keys.length?'is-filled':'')+'">'+filled+' / '+keys.length+'</strong></div>'}).join('')+'<p class="description">'+t('Counts configured slots, not verified permissions or successful playback. Manage them in Website & media.','Cuenta los campos configurados, no los permisos ni la reproducción verificada. Edítalos en Sitio y medios.')+'</p></div>';
 const hasVideo=l=>typeof l.video_ready==='boolean'?l.video_ready:Number(l.structured_video_count)>0||Boolean(String(l.video_url||'').trim());
 const videos=lessons.filter(l=>!hasVideo(l));
 const covers=lessons.filter(l=>!String(l.cover_url||'').trim());
 const descriptions=courses.filter(c=>!String(c.description||'').trim());
 const summary=(missing,total,unit)=>missing?missing+' of '+total+' '+unit+' need attention':'All '+total+' '+unit+' filled';
 const hasField=value=>Boolean(String(value||'').trim());
 const pending=lessons.filter(l=>!hasVideo(l)||!hasField(l.cover_url));
 const perCourse=courses.map(course=>{
  const items=lessons.filter(l=>Number(l.course_id)===Number(course.id));
  const missingVideos=items.filter(l=>!hasVideo(l)).length;
  const missingCovers=items.filter(l=>!hasField(l.cover_url)).length;
  const complete=items.filter(l=>hasVideo(l)&&hasField(l.cover_url)).length;
  const noDescription=!hasField(course.description);
  const next=items.find(l=>!hasVideo(l)||!hasField(l.cover_url))||items[0];
  const target=!items.length?'quickLessonCreate':noDescription?'admin-course-detail-'+Number(course.id):'admin-lesson-detail-'+Number(next.id);
  const action=!items.length?t('ADD LESSON','AÑADIR CLASE'):noDescription?t('EDIT COURSE','EDITAR CURSO'):complete<items.length?t('COMPLETE','COMPLETAR'):t('REVIEW','REVISAR');
  const status=!items.length?t('No lessons yet','Todavía no hay clases'):complete+' / '+items.length+' '+t('lessons with materials','clases con materiales');
  const issues=[missingVideos?missingVideos+' '+t('missing video','sin vídeo'):null,missingCovers?missingCovers+' '+t('missing cover','sin portada'):null,noDescription?t('Description missing','Falta descripción'):null].filter(Boolean).join(' · ');
  return '<button type="button" class="admin-readiness-row" data-readiness-course="'+Number(course.id)+'" data-jump-admin="'+target+'"><span><strong>'+esc(course.title)+'</strong><small>'+esc(status)+(issues?' · '+esc(issues):'')+'</small></span><span class="admin-readiness-open">'+esc(action)+'</span></button>';
 }).join('');
 const priority=pending.slice(0,12).map(l=>{
  const flags=[!hasVideo(l)?'Video':null,!hasField(l.cover_url)?'Cover':null].filter(Boolean).join(' + ');
  return '<button type="button" class="admin-readiness-row" data-jump-admin="admin-lesson-detail-'+Number(l.id)+'" aria-label="Edit '+esc(l.title)+'; missing '+flags+'"><span><strong>'+esc(l.title)+'</strong><small>'+esc(l.category||'Class')+' · '+esc(flags)+' missing</small></span><span class="admin-readiness-open">EDIT ↗</span></button>';
 }).join('');
 const missingCourses=descriptions.slice(0,6).map(course=>
  '<button type="button" class="admin-readiness-row" data-jump-admin="admin-course-detail-'+Number(course.id)+'" aria-label="Edit '+esc(course.title)+'; missing description"><span><strong>'+esc(course.title)+'</strong><small>Course description missing</small></span><span class="admin-readiness-open">EDIT ↗</span></button>'
 ).join('');
 const markup='<section class="admin-content-readiness" aria-label="Course content readiness">'+
  '<div class="admin-readiness-heading"><div><p class="eyebrow">SCHOOL MATERIALS</p><h3>Complete your lesson library</h3></div>'+
  '<button type="button" class="btn btn-outline btn-small" data-jump-admin="adminLessonEditor">All lesson editors</button></div>'+
  '<div class="admin-readiness-stats">'+
   '<p><strong>'+esc(summary(videos.length,lessons.length,'videos'))+'</strong><span>Video sources</span></p>'+
   '<p><strong>'+esc(summary(covers.length,lessons.length,'covers'))+'</strong><span>Cover images</span></p>'+
   '<p><strong>'+esc(summary(descriptions.length,courses.length,'descriptions'))+'</strong><span>Descriptions</span></p></div>'+
  checklist+
  '<div class="admin-readiness-list" id="adminCourseReadiness"><h4>'+t('MATERIALS BY COURSE','MATERIALES POR CURSO')+'</h4>'+(perCourse||'<p class="description">'+t('No courses yet. Add a course to begin.','Todavía no hay cursos. Añade un curso para empezar.')+'</p>')+'</div>'+
  (pending.length?'<div class="admin-readiness-list"><h4>LESSONS TO COMPLETE <span>'+pending.length+' TOTAL</span></h4>'+priority+(pending.length>12?'<p class="description">Showing the first 12 lessons. Use All lesson editors to review the rest.</p>':'')+'</div>':
   '<p class="description">'+(lessons.length?'Every lesson has a video source (including structured tutorials) and a cover. Check playback, image rights and access before publishing.':'No lessons have been added. Add lessons before preparing the catalog for publication.')+'</p>')+
  (descriptions.length?'<div class="admin-readiness-list"><h4>COURSES NEEDING A DESCRIPTION</h4>'+missingCourses+
   (descriptions.length>6?'<button type="button" class="admin-readiness-link" data-jump-admin="adminCourseEditor">Review all course descriptions</button>':'')+'</div>':'')+
  '<p class="description">This checklist checks fields only. Video permissions, licensing, email, payments and legal pages require separate verification.</p>'+
 '</section>';
 const previous=replace?mount.querySelector('.admin-content-readiness'):null;
 if(previous){previous.insertAdjacentHTML('beforebegin',markup);const inserted=previous.previousElementSibling;previous.remove();if(inserted)translatePage(inserted,state.lang)}
 else if(!replace)mount.insertAdjacentHTML('afterbegin',markup);
}

async function adminMfaPanel(){
 const info=await api('/admin/mfa/status'),root=$('#adminMount');if(!root)return;
 root.insertAdjacentHTML('beforeend','<section class="admin-mfa-section" id="adminMfaArea">'+
  '<h3>ADMIN SECURITY · TWO-FACTOR AUTHENTICATION</h3>'+
  '<p class="description">Use a TOTP authenticator app. Backup codes are displayed only once; enabling MFA revokes other administrator sessions.</p>'+
  (info.enabled
   ?'<p><strong>ENABLED</strong> · '+Number(info.recovery_remaining)+' unused backup codes</p>'+
    '<form class="form" id="adminMfaDisable"><label>Current admin password<input class="field" type="password" name="password" autocomplete="current-password" required></label>'+
    '<label>Authenticator or backup code<input class="field" name="otp" required autocomplete="one-time-code"></label>'+
    '<button type="submit" class="btn btn-outline">Disable MFA and sign out all sessions</button></form>'
   :'<p><strong>NOT ENABLED</strong> — set up an authenticator to protect staff access.</p>'+
    '<form class="form" id="adminMfaSetup"><label>Confirm admin password<input class="field" name="password" type="password" autocomplete="current-password" required></label>'+
    '<button type="submit" class="btn btn-dark">Set up authenticator</button></form>')+
 '</section>');
}

async function adminOperationsPanel(){
 const data=await api('/admin/operations/status');
 const root=$('#adminMount');if(!root)return;
 const c=data.checks||{};
 const alertText=(data.alerts||[]).length
  ?data.alerts.map(a=>'<p class="meta"><strong>'+esc(a.level.toUpperCase())+'</strong> · '+esc(a.code.replaceAll('_',' '))+' · '+a.count+'</p>').join('')
  :'<p class="description">No active count-based alerts. Real delivery and external uptime monitoring have not been confirmed.</p>';
 root.insertAdjacentHTML('beforeend','<section class="admin-ops-status"><h3>OPERATIONS / INFRASTRUCTURE</h3>'+
  '<p class="description">Environment: '+esc(data.environment)+' · Snapshot: '+esc(new Date(data.checked_at).toLocaleString())+'. These are server-side aggregate counters, not proof of live provider delivery.</p>'+
  '<div class="grid grid-3">'+
   card(String(c.mail_pending||0)+' QUEUED / '+String(c.mail_failed||0)+' FAILED','Transactional outbox','EMAIL')+
   card(String(c.payments_require_review||0)+' REVIEW / '+String(c.payments_stale||0)+' STALE','Manual provider reconciliation required','PAYMENTS')+
   card(String(c.privacy_requests_open||0)+' OPEN','Account closure requests','PRIVACY')+
  '</div><h4>Action needed</h4>'+alertText+
  '<p class="description">Offsite backup verified: NO. This dashboard does not provide external alerts; keep payment processing disabled until its real merchant flow has been tested.</p></section>');
}

async function adminBackupPanel(){
 const mount=$('#adminMount'),user=state.user;
 const info=await api('/admin/backup');
 if(!mount||mount!==$('#adminMount')||state.user!==user||state.tab!=='admin')return;
 const heading='<h3>'+t('INDEPENDENT BACKUP','COPIA DE SEGURIDAD INDEPENDIENTE')+'</h3>';
 const body=info.supported?
  '<p class="description">'+t('Export the database, public images and private learning attachments using the repository CLI on a trusted computer. The archive is encrypted locally; no password or backup is sent to GitHub.','Exporta la base de datos, imágenes y archivos privados desde un ordenador de confianza. El archivo se cifra localmente; no se envían contraseñas ni copias a GitHub.')+'</p>'+
  '<p class="description">'+t('Run during a maintenance window without concurrent writes. A two-pass digest check reduces the risk of inconsistent data but is not an atomic snapshot.','Ejecuta durante mantenimiento sin escrituras simultáneas. La verificación en dos pasadas reduce el riesgo de incoherencia, pero no crea una instantánea atómica.')+'</p>'+
  '<p><code>npm run backup:cloudflare -- '+esc(location.origin)+' ./backups/legwork.legwork-backup</code></p>'+
  '<p><code>npm run backup:verify -- ./backups/legwork.legwork-backup</code></p>'+
  '<p class="description">'+t('Choose a unique filename each time, store the encrypted file and passphrase separately, and retain a verified copy outside Cloudflare.','Elige un nombre nuevo cada vez, guarda el archivo y la contraseña por separado y conserva una copia verificada fuera de Cloudflare.')+'</p>':
  '<p class="description">'+t('Portable export is available on the deployed Cloudflare environment. Use SQLite online backup plus the media directory for a Node deployment.','La exportación portátil está disponible en Cloudflare. En Node, usa una copia online de SQLite y el directorio de imágenes.')+'</p>';
 mount.insertAdjacentHTML('beforeend','<section class="admin-recovery-section admin-backup-section">'+heading+body+'<p class="notice">'+t('Independent backup and live restoration have not been confirmed. Restore is deliberately not available from the website.','La copia independiente y la restauración real aún no se han confirmado. La restauración no está disponible desde el sitio.')+'</p></section>');
}
async function adminRecoveryPanel(){
 const root=$('#adminMount'),user=state.user;const info=await api('/admin/recovery');if(!root||root!==$('#adminMount')||user!==state.user||state.tab!=='admin')return;
 const heading='<h3>DATABASE RECOVERY POINTS</h3>';
 if(!info.supported){
  root.insertAdjacentHTML('beforeend','<section class="admin-recovery-section">'+heading+
   '<p class="description">Cloudflare point-in-time recovery is available only on the deployed SQLite Durable Object. This Node environment is not a recovery snapshot.</p></section>');
  return;
 }
 const points=(info.checkpoints||[]).map(x=>'<div class="item-row row"><div><strong>'+esc(x.label)+'</strong>'+
  '<p class="meta">Created '+esc(new Date(x.created_at).toLocaleString())+' · Expires about '+esc(new Date(x.expires_at).toLocaleDateString())+'</p></div>'+
  '<span class="badge-label">'+(x.expired?'EXPIRED / UNSAFE':'RECORDED')+'</span></div>').join('')||'<p class="description">No recovery checkpoints recorded yet.</p>';
 root.insertAdjacentHTML('beforeend','<section class="admin-recovery-section">'+heading+
  '<p class="description">Cloudflare keeps up to 30 days of SQLite and uploaded image history. These checkpoints are recovery bookmarks, NOT independently downloaded or permanent backups. No website action can restore or delete the database.</p>'+
  '<form class="form" id="recoveryCheckpointForm"><label>Recovery point label<input class="field" name="label" minlength="4" maxlength="80" placeholder="Before lesson import" required></label>'+
  '<label>Re-enter administrator password<input class="field" type="password" name="password" autocomplete="current-password" required></label>'+
  '<button class="btn btn-outline" type="submit">Record recovery point</button></form>'+
  '<h4>Recorded checkpoints</h4><div class="stack">'+points+'</div>'+
  '<p class="description">An actual restore requires a maintenance window, independent verification of payments and deliberate approval. Restore is intentionally not a dashboard action.</p>'+
  '</section>');
}

async function adminCertificatePanel(){const root=$('#adminMount'),user=state.user;const data=await api('/admin/certificates');if(root&&root===$('#adminMount')&&state.user===user){root.insertAdjacentHTML('beforeend',adminCertificatesMarkup(data));bindCertificateWorkspace(root.querySelector('#studioCertificates'),data,{api,notice})}}
async function adminEditorialPanel(){
 const mount=$('#adminMount'),user=state.user;
 const [r,{mountEditorialWorkspace}]=await Promise.all([api('/admin/content'),loadEditorialEditor()]);
 if(!mount||mount!==$('#adminMount')||user!==state.user)return;
 const panel=document.createElement('section');panel.dataset.websitePanel='pages seo';mount.append(panel);
 mountEditorialWorkspace(panel,r,{state,esc,t,indexPermission,preview:captureWebsitePreview});
}
async function adminPlaybackPanel(){
 const root=$('#adminMount'),user=state.user;const result=await api('/admin/playback-protection');
 if(!root||root!==$('#adminMount')||state.user!==user||state.tab!=='admin')return;
 const active=result.active||[],recent=result.recent||[],risk=Array.isArray(result.risk)?result.risk:[];
 const riskRows=risk.map(r=>'<div class="item-row"><strong>'+esc(r.student)+' · '+t('Review score','Puntuación de revisión')+' '+Number(r.score)+'</strong><p class="meta">'+t('Parallel attempts','Intentos simultáneos')+': '+Number(r.concurrent)+' · '+t('Rate limits','Límites')+': '+Number(r.limited)+' · '+t('Access denied','Acceso denegado')+': '+Number(r.denied)+'</p></div>').join('');
 const rows=active.map(p=>'<div class="item-row"><strong>'+esc(p.student)+' · '+esc(p.lesson)+'</strong><p class="meta">'+esc(p.watermark)+' · '+t('Account','Cuenta')+' #'+Number(p.user_id)+'</p></div>').join('');
 const history=recent.map(p=>'<div class="item-row"><strong>'+esc(({'playback.concurrent_denied':t('Concurrent playback blocked','Reproducción simultánea bloqueada'),'playback.rate_limited':t('Request limit reached','Límite de solicitudes'),'playback.access_denied':t('Access denied','Acceso denegado'),'playback.authorized':t('Playback authorized','Reproducción autorizada')})[p.action]||p.action)+'</strong><p class="meta">'+esc(new Date(p.occurred_at).toLocaleString())+' · '+t('Account','Cuenta')+' #'+Number(p.actor_user_id)+' · '+t('Lesson','Clase')+' #'+esc(p.target_id)+(p.watermark?' · '+esc(p.watermark):'')+'</p></div>').join('');
 root.insertAdjacentHTML('beforeend','<section id="studioPlaybackProtection"><h3>'+t('Content protection','Protección del contenido')+'</h3><p class="description">'+t('One active site playback per account. YouTube links remain transferable; screen capture is not blocked. The session code is shown beside the player, not embedded in the video.','Una reproducción activa por cuenta. Los enlaces de YouTube pueden compartirse; la captura de pantalla no está bloqueada. El código se muestra junto al reproductor, no dentro del vídeo.')+'</p><h4>'+t('Unusual activity · last hour','Actividad inusual · última hora')+'</h4><p class="description">'+t('Review signals only. No automatic account bans.','Solo señales de revisión. No hay bloqueos automáticos.')+'</p><div class="stack">'+(riskRows||'<p>'+t('No flagged accounts','No hay cuentas marcadas')+'</p>')+'</div><h4>'+t('Active playback sessions','Sesiones activas')+' · '+active.length+'</h4><div class="stack">'+(rows||'<p>'+t('No active playback sessions','No hay sesiones activas')+'</p>')+'</div><h4>'+t('Recent playback events','Eventos recientes')+'</h4><div class="stack">'+(history||'<p>'+t('No events yet','Aún no hay eventos')+'</p>')+'</div></section>');
 const panel=root.querySelector('#studioPlaybackProtection');
 if(panel){
  const trace=document.createElement('form');trace.className='form';trace.innerHTML='<label>'+t('Find a playback code','Buscar código de reproducción')+'<input class="field" name="code" required maxlength="24" placeholder="LGW-…" autocomplete="off" spellcheck="false"></label><button type="submit" class="btn btn-outline btn-small">'+t('Find session','Buscar sesión')+'</button><p class="description" role="status" hidden></p>';
  panel.querySelector('h3').after(trace);
  trace.addEventListener('submit',async event=>{event.preventDefault();event.stopPropagation();const status=trace.querySelector('[role=status]'),button=trace.querySelector('button');if(button.disabled)return;button.disabled=true;status.hidden=false;status.textContent=t('Searching…','Buscando…');try{const {trace:match}=await api('/admin/playback-protection/trace?code='+encodeURIComponent(trace.elements.code.value.trim()));if(trace.isConnected)status.textContent=(match.student||t('Account removed','Cuenta eliminada'))+' · #'+match.user_id+' · '+(match.lesson||t('Lesson','Clase')+' #'+match.lesson_id)+' · '+(match.clip||'')+' · '+new Date(match.occurred_at).toLocaleString()}catch(error){if(trace.isConnected)status.textContent=error.message}finally{button.disabled=false}});
 }

}
function renderAdminSecurityPanel(host,events){
 const labels=state.lang==='es'?{
  heading:'Actividad de seguridad',
  description:'Registro de accesos, cambios de permisos y operaciones administrativas. No se almacenan contraseñas, cookies ni enlaces privados de YouTube.',
  empty:'No hay eventos de seguridad.',
  success:'CORRECTO',denied:'DENEGADO',failed:'FALLIDO'
 }:{
  heading:'Security activity',
  description:'Recent sign-ins, account access changes, and administrator decisions. Passwords, cookies and private YouTube links are never stored here.',
  empty:'No security events have been recorded.',
  success:'SUCCESS',denied:'DENIED',failed:'FAILED'
 };
 const when=event=>new Date(event.occurred_at).toLocaleString(state.lang==='es'?'es-ES':state.lang==='uk'?'uk-UA':'en-GB',{dateStyle:'medium',timeStyle:'short'});
 const actor=event=>event.actor_name?event.actor_name+' (#'+event.actor_user_id+')':event.actor_user_id?'#'+event.actor_user_id:t('External / anonymous','Externo / anónimo');
 const panel=document.createElement('section');panel.className='admin-security-section';panel.innerHTML='<h3>'+esc(labels.heading)+'</h3><p class="description">'+esc(state.lang==='uk'?'До 35 останніх подій безпеки.':t('Up to 35 recent security events.','Hasta 35 eventos de seguridad recientes.'))+'</p><div class="studio-security-toolbar"><input type="search" class="field" aria-label="'+t('Search events','Buscar eventos')+'" placeholder="'+t('Search events','Buscar eventos')+'"><select class="field" aria-label="'+t('Status','Estado')+'"><option value="">'+t('All statuses','Todos los estados')+'</option>'+['success','denied','failed'].map(key=>'<option value="'+key+'">'+esc(labels[key])+'</option>').join('')+'</select></div><div data-security-list></div><dialog class="studio-commerce-drawer studio-security-drawer" aria-label="'+t('Event details','Detalles del evento')+'"></dialog>';host.replaceChildren(panel);
 const list=panel.querySelector('[data-security-list]'),drawer=panel.querySelector('dialog'),query=panel.querySelector('input'),status=panel.querySelector('select');
 let detailTrigger=null;
 drawer.addEventListener('close',()=>{if(detailTrigger?.isConnected)detailTrigger.focus({preventScroll:true})});
 const render=()=>{const q=query.value.toLowerCase().trim();const rows=events.map((event,i)=>({event,i})).filter(({event})=>(!status.value||event.outcome===status.value)&&(!q||[event.action,actor(event),event.target_type].join(' ').toLowerCase().includes(q)));list.innerHTML=rows.length?'<div class="studio-table-wrap"><table class="studio-commerce-table studio-security-table"><thead><tr>'+[t('Event','Evento'),t('Account','Cuenta'),t('Date','Fecha'),t('Status','Estado')].map(label=>'<th>'+esc(label)+'</th>').join('')+'<th></th></tr></thead><tbody>'+rows.map(({event,i})=>'<tr><td><strong>'+esc(event.action.replaceAll('.',' · '))+'</strong></td><td>'+esc(actor(event))+'</td><td>'+esc(when(event))+'</td><td><span class="studio-status '+(event.outcome==='success'?'is-success':'is-warning')+'">'+esc(labels[event.outcome]||event.outcome)+'</span></td><td>'+iconButton('chevron-right',t('Event details','Detalles del evento'),'data-event-detail="'+i+'"')+'</td></tr>').join('')+'</tbody></table></div>':'<p class="studio-table-empty">'+esc(labels.empty)+'</p>'};
 query.addEventListener('input',render);status.addEventListener('change',render);
 list.addEventListener('click',ev=>{const b=ev.target.closest('[data-event-detail]');if(!b)return;const event=events[Number(b.dataset.eventDetail)];if(!event)return;detailTrigger=b;
 const details=[[t('Event','Evento'),event.action],[t('Account','Cuenta'),actor(event)],[t('Date','Fecha'),when(event)],[t('Status','Estado'),labels[event.outcome]||event.outcome],['HTTP',event.http_status],[t('Target','Objetivo'),[event.target_type,event.target_id].filter(Boolean).join(' #')],...Object.entries(event.details||{}).filter(([key,value])=>['course_id','lesson_id','order_id','user_id','tier','transaction_status','reference','slot','lesson_count'].includes(key)&&['number','string'].includes(typeof value))];
 drawer.innerHTML='<header class="studio-drawer-head"><h2>'+t('Event details','Detalles del evento')+'</h2>'+iconButton('x',t('Close','Cerrar'),'data-close-event')+'</header><div class="studio-drawer-body"><dl class="studio-commerce-fields">'+details.map(([key,value])=>'<div><dt>'+esc(key)+'</dt><dd>'+esc(value??'—')+'</dd></div>').join('')+'</dl></div>';drawer.querySelector('[data-close-event]').onclick=()=>drawer.close();drawer.showModal()});render();
}
function mountAdminSecurityActivity(disclosure,root,user,loc){
 if(!disclosure||user?.role!=='admin')return;
 const host=disclosure.querySelector('.studio-settings-items');
 if(!host)return;
 let sequence=0,request=null;
 const active=()=>state.user===user&&user.role==='admin'&&state.tab==='admin'&&root===$('#adminMount')&&root.isConnected&&disclosure.isConnected&&disclosure.open&&root.dataset.activeGroup==='system'&&studioRoute(location.hash)==='system';
 const clear=()=>{sequence++;request?.abort();request=null;host.querySelector('dialog[open]')?.close();host.replaceChildren()};
 disclosure._deactivateSecurityActivity=()=>{disclosure.open=false;clear()};
 const validEvent=event=>event&&Number.isSafeInteger(event.id)&&event.id>0&&Number.isSafeInteger(event.occurred_at)&&Number.isFinite(new Date(event.occurred_at).getTime())&&typeof event.action==='string'&&/^[a-z][a-z0-9._-]{2,79}$/.test(event.action)&&['success','denied','failed'].includes(event.outcome)&&Number.isSafeInteger(event.http_status);
 const load=async()=>{
  if(!active()||request)return;
  const version=++sequence,controller=new AbortController();request=controller;
  host.innerHTML='<p role="status">'+esc(loc('Loading security activity…','Cargando actividad de seguridad…','Завантажуємо журнал безпеки…'))+'</p>';
  const timer=setTimeout(()=>controller.abort(),18000);
  const current=()=>active()&&version===sequence;
  try{
   const result=await api('/admin/security-audit?limit=35','GET',null,{signal:controller.signal});
   if(!current())return;
   if(!Array.isArray(result?.events)||!result.events.every(validEvent))throw Error('Invalid security activity response');
   renderAdminSecurityPanel(host,result.events);
  }catch{
   if(!current())return;
   host.innerHTML='<p role="alert">'+esc(loc('Security activity could not be loaded.','No se pudo cargar la actividad de seguridad.','Не вдалося завантажити журнал безпеки.'))+'</p><button type="button" class="btn btn-outline btn-small">'+esc(loc('Retry','Reintentar','Повторити'))+'</button>';
   host.querySelector('button').onclick=load;
  }finally{clearTimeout(timer);if(request===controller)request=null}
 };
 disclosure.addEventListener('toggle',()=>{if(disclosure.open){if(active())void load()}else clear()});
}
async function adminPrivacyPanel(){
 const response=await api('/admin/deletion-requests');
 const root=$('#adminMount');if(!root)return;
 const loc=(en,es,uk)=>esc(state.lang==='uk'?uk:t(en,es));
 const list=response.requests.map(item=>'<div class="item-row account-privacy-request"><div><strong>'+esc(item.email)+'</strong><p class="meta">#'+Number(item.id)+' · '+esc(item.created_at)+'</p></div>'+(item.status==='pending'?'<button class="btn btn-outline btn-small" type="button" data-review-closure="'+Number(item.id)+'">'+loc('Mark for review','Marcar para revisión','Позначити для розгляду')+'</button>':'<span class="badge-label">'+loc('Under review','En revisión','На розгляді')+'</span>')+'</div>').join('')||'<p class="description">'+loc('No account closure requests.','No hay solicitudes de cierre de cuenta.','Немає запитів на закриття акаунта.')+'</p>';
 root.insertAdjacentHTML('beforeend','<details class="studio-editor-options studio-student-privacy"><summary id="studioPrivacyHeading">'+loc('Account closure requests','Solicitudes de cierre de cuenta','Запити на закриття акаунтів')+'</summary><div class="studio-student-privacy-body"><p class="description">'+loc('Marking a request for review does not delete the account.','Marcar una solicitud para revisión no elimina la cuenta.','Позначення запиту для розгляду не видаляє акаунт.')+'</p><div class="stack">'+list+'</div></div></details>');
}
// These are nonmodal visual drawers. Keep explicit keyboard entry and exit
// without claiming modal semantics or disabling the rest of the desktop Studio.
function bindMediaDrawerFocus({row,form,summary,closeButton,isCurrent,otherRows}){
 let requestedOpen=false;
 const canClose=()=>isCurrent()&&row.open&&!form.querySelector('[type=submit]').disabled;
 const close=()=>{if(!canClose())return false;row.open=false;if(summary.isConnected)summary.focus({preventScroll:true});return true};
 summary.addEventListener('click',event=>{
  if(row.open&&isCurrent()&&form.querySelector('[type=submit]').disabled){requestedOpen=false;event.preventDefault();return}
  requestedOpen=event.isTrusted&&!row.open&&isCurrent();
 });
 closeButton.onclick=close;
 form.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&close()){event.preventDefault();event.stopPropagation()}
 });
 row.addEventListener('toggle',()=>{
  const userOpened=requestedOpen;requestedOpen=false;
  if(!row.open||!isCurrent())return;
  for(const other of otherRows()){if(other===row)continue;const submit=other.querySelector('[type=submit]');if(submit&&!submit.disabled)other.open=false}
  const active=document.activeElement;
  if(userOpened&&(active===document.body||summary.contains(active))&&closeButton.isConnected)closeButton.focus({preventScroll:true});
 });
}
async function adminMediaPanel(){
 const root=$('#adminMount'),data=await api('/admin/media');
 if(!root||root!==$('#adminMount'))return;
 const slots=data.slots.map(asset=>{
  const preview=asset.url?'<p class="description media-current-preview">Current: <a href="'+esc(asset.url)+'" target="_blank" rel="noopener noreferrer">Open approved media</a></p>':'<p class="description media-current-preview">No asset set. The website uses its current fallback.</p>';
  return '<details class="item-row media-admin-row" data-media-type="'+esc(asset.type)+'" data-media-filled="'+(asset.url?'yes':'no')+'" data-media-search="'+esc((asset.label+' '+asset.key).toLowerCase())+'"><summary><strong>'+esc(asset.label)+'</strong> <span data-media-status class="studio-status '+(asset.url?'is-success':'is-neutral')+'">'+(asset.url?t('Configured','Configurado'):t('Missing','Sin contenido'))+'</span></summary>'+
    '<form class="form" data-media-slot="'+esc(asset.key)+'">'+
    '<p class="description">Only publish media you own or have permission to use. This is a public '+esc(asset.type)+' slot; never paste private lesson recordings here.</p>'+preview+
    '<label>Public '+esc(asset.type)+' URL<input class="field" type="text" name="url" placeholder="https://..." value="'+esc(asset.url||'')+'"></label>'+(asset.type==='image'?'<label>Or upload an image from your computer (JPEG / PNG / WebP, max 6 MB)<input class="field" type="file" name="upload_image" accept="image/jpeg,image/png,image/webp"></label>':'')+
    '<label>Alternative text (required for images)<input class="field" name="alt" maxlength="160" value="'+esc(asset.alt||'')+'"></label>'+
    '<label>Photographer / source credit<input class="field" name="credit" maxlength="150" value="'+esc(asset.credit||'')+'"></label>'+
    '<label>Credit link (optional)<input class="field" type="url" name="source_url" value="'+esc(asset.source_url||'')+'"></label>'+
    '<div class="media-save-actions"><button class="btn btn-dark" type="submit">Save media</button><button class="btn btn-outline" type="button" data-clear-media="'+esc(asset.key)+'">'+t('Remove media','Eliminar medio')+'</button></div><p class="description media-save-result" role="status"></p></form></details>';
 }).join('');
 const panel=document.createElement('section');panel.dataset.websitePanel='media';root.append(panel);
 panel.insertAdjacentHTML('beforeend','<h3>'+t('Media library','Biblioteca multimedia')+'</h3><div class="admin-media-browser"><div class="admin-media-toolbar"><label>'+t('Search media','Buscar medios')+'<input class="field" type="search" id="adminMediaSearch" placeholder="'+t('Page, slot or keyword','Página, campo o palabra clave')+'"></label><label>'+t('Type','Tipo')+'<select class="field" id="adminMediaType"><option value="all">'+t('All types','Todos los tipos')+'</option><option value="image">'+t('Images','Imágenes')+'</option><option value="video">'+t('Videos','Vídeos')+'</option><option value="link">'+t('Links','Enlaces')+'</option></select></label><label>'+t('Status','Estado')+'<select class="field" id="adminMediaStatus"><option value="all">'+t('All slots','Todos los campos')+'</option><option value="no">'+t('Missing','Sin contenido')+'</option><option value="yes">'+t('Configured','Configurados')+'</option></select></label></div><p class="description" role="status" id="adminMediaCount"></p><div class="stack">'+slots+'</div></div>');
 const browser=panel.querySelector('.admin-media-browser'),search=browser.querySelector('#adminMediaSearch'),type=browser.querySelector('#adminMediaType'),status=browser.querySelector('#adminMediaStatus');
 const update=()=>{const words=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let visible=0;for(const row of browser.querySelectorAll('.media-admin-row')){const match=words.every(word=>row.dataset.mediaSearch.includes(word))&&(type.value==='all'||type.value===row.dataset.mediaType)&&(status.value==='all'||status.value===row.dataset.mediaFilled);row.hidden=!match;if(match)visible++}browser.querySelector('#adminMediaCount').textContent=visible+' / '+data.slots.length+' '+t('media slots','campos de medios')};

 const cards=browser.querySelector(':scope > .stack');cards.classList.add('website-media-cards','is-grid');
 const drawerOwner=state.user;
 const syncGallery=()=>{for(const row of cards.querySelectorAll('.media-admin-row')){const summary=row.querySelector('summary'),url=row.querySelector('input[name="url"]')?.value||'';summary.querySelector('.website-media-thumb')?.remove();if(row.dataset.mediaType==='image'&&row.dataset.mediaFilled==='yes'&&url){const img=document.createElement('img');img.className='website-media-thumb';img.alt='';img.loading='lazy';img.src=url;summary.prepend(img)}else{const placeholder=document.createElement('span');placeholder.className='website-media-thumb';placeholder.setAttribute('aria-hidden','true');placeholder.innerHTML=icon(row.dataset.mediaType==='video'?'play':row.dataset.mediaType==='link'?'link':'image',24);summary.prepend(placeholder)}}};
 for(const row of cards.querySelectorAll('.media-admin-row')){
  const form=row.querySelector('form'),summary=row.querySelector('summary'),head=document.createElement('div');collapseEditorFields(form,['credit','source_url'],t('Image credits','Créditos de imagen'));head.className='website-media-drawer-head';head.innerHTML='<strong>'+esc(row.querySelector('summary strong').textContent)+'</strong>'+iconButton('x',t('Close','Cerrar'))+'';form.prepend(head);
  bindMediaDrawerFocus({row,form,summary,closeButton:head.querySelector('button'),isCurrent:()=>root===$('#adminMount')&&state.user===drawerOwner&&state.tab==='admin'&&root.dataset.activeGroup==='website'&&studioRoute(location.hash)==='website'&&row.isConnected&&panel.isConnected&&!panel.hidden&&!row.hidden,otherRows:()=>cards.querySelectorAll(':scope > .media-admin-row[open]')});
 }
 search.addEventListener('input',update);type.addEventListener('change',update);status.addEventListener('change',update);browser.addEventListener('media-updated',()=>{update();syncGallery()});update();syncGallery();
}
function studioLessonStatusMarkup(lesson,hasVideo){
 const uk=state.lang==='uk',published=lesson.published===1;
 return '<span class="studio-status '+(published?'is-success':'is-neutral')+'">'+esc(published?(uk?'Опубліковано':t('Published','Publicado')):(uk?'Чернетка':t('Draft','Borrador')))+'</span>'+
  (lesson.sale_paused===1?'<span class="studio-status is-warning">'+esc(uk?'Продаж зупинено':t('Sales paused','Ventas pausadas'))+'</span>':'')+
  (hasVideo?'':'<span class="studio-status is-warning">'+esc(uk?'Без відео':t('Missing video','Sin vídeo'))+'</span>');
}
async function adminExtras(a){
 const status=state.homeworkQueueStatus||'pending',page=Number(state.homeworkQueuePage)||0,limit=15;
 const root=$('#adminMount');if(!root)return;
 const loc=(en,es,uk)=>state.lang==='uk'?uk:t(en,es);
 const label=(...words)=>esc(loc(...words));
 const editCourses='<div id="adminCourseEditor" class="studio-course-catalog-head" tabindex="-1"><span>'+a.courses.length+' '+(state.lang==='uk'?(a.courses.length%10===1&&a.courses.length%100!==11?'курс':a.courses.length%10>=2&&a.courses.length%10<=4&&(a.courses.length%100<12||a.courses.length%100>14)?'курси':'курсів'):a.courses.length===1?t('course','curso'):t('courses','cursos'))+'</span></div><div class="studio-course-catalog is-grid">'+a.courses.map(c=>{const lessons=a.lessons.filter(l=>Number(l.course_id)===Number(c.id)),cover=c.cover_url||adminLessonArtwork(lessons.find(l=>adminLessonArtwork(l))),status=c.active===1?t('Published','Publicado'):c.active===2?t('Archived','Archivado'):t('Draft','Borrador');return '<details class="item-row studio-course-card" id="admin-course-detail-'+Number(c.id)+'" tabindex="-1"><summary>'+(cover?'<img class="studio-course-cover" src="'+esc(cover)+'" alt="" loading="lazy">':'<div class="studio-course-cover studio-course-cover-empty" aria-hidden="true">'+icon('image',24)+'</div>')+'<div class="studio-course-card-copy"><span class="studio-status '+(c.active===1?'is-success':'is-neutral')+'">'+esc(status)+'</span><b>'+esc(c.title)+'</b><small>'+lessons.length+' '+t('lessons','clases')+' · '+money(c.price)+'</small><span class="studio-course-manage">'+t('Manage course','Gestionar curso')+' '+icon('arrow-up-right',15)+'</span></div></summary><form class="form" data-course-edit="'+c.id+'"><label>Title<input class="field" name="title" required value="'+esc(c.title)+'"></label><label>Slug<input class="field" name="slug" required value="'+esc(c.slug)+'"></label><label>Description<textarea class="field" name="description">'+esc(c.description)+'</textarea></label><label>Price in US cents<input class="field" type="number" name="price" min="0" required value="'+c.price+'"></label><label>Guru package price (USD cents)<input class="field" type="number" name="guru_price" min="0" required value="'+c.guru_price+'"></label><button class="btn btn-dark">SAVE COURSE</button></form>'+ (c.active===1?'<a class="btn btn-outline btn-small" href="#/'+courseRoute(c)+'">'+t('OPEN COURSE PAGE','ABRIR PÁGINA DEL CURSO')+'</a><p class="description">'+t('Archiving stops new sales while preserving access for existing purchasers. Resolve pending orders first.','Archivar detiene las ventas y conserva el acceso de compradores. Resuelve los pedidos pendientes.')+'</p><button type="button" class="btn btn-outline" data-archive-course="'+Number(c.id)+'">'+t('ARCHIVE SALES','ARCHIVAR VENTAS')+'</button>':c.active===2?'<p class="description">'+t('Archived: existing purchasers retain access. Restore sales to make the course public again.','Archivado: los compradores conservan el acceso. Restaura las ventas para volver a publicarlo.')+'</p><button type="button" class="btn btn-outline" data-restore-course="'+Number(c.id)+'">'+t('RESTORE SALES','RESTAURAR VENTAS')+'</button>':'<p class="description">'+t('Save all edits before publication. Approved lessons will appear in the catalog.','Guarda los cambios antes de publicar. Las clases aprobadas aparecerán en el catálogo.')+'</p><button type="button" class="btn btn-outline" data-publish-course="'+Number(c.id)+'">'+t('PUBLISH COURSE','PUBLICAR CURSO')+'</button>')+'</details>'}).join('')+'</div>';
 const lessonHasVideo=l=>typeof l.video_ready==='boolean'?l.video_ready:Number(l.structured_video_count)>0||Boolean(String(l.video_url||'').trim());
 const lessonRows=(lessons,courseTitle)=>lessons.map((l,index)=>'<details class="item-row admin-edit-lesson" id="admin-lesson-detail-'+Number(l.id)+'" data-search="'+esc((l.title+' '+l.category+' '+(l.tags||'')).toLowerCase())+'" data-has-video="'+(lessonHasVideo(l)?'1':'0')+'" data-has-cover="'+(String(l.cover_url||'').trim()?'1':'0')+'" data-published="'+(l.published===1?'1':'0')+'" tabindex="-1"><summary><input class="admin-bulk-lesson-check" type="checkbox" value="'+Number(l.id)+'" aria-label="'+esc(t('Select lesson','Seleccionar clase')+': '+l.title)+'"><span class="admin-order-badge">'+String(index+1).padStart(2,'0')+'</span><span class="admin-lesson-thumb">'+(adminLessonArtwork(l)?'<img src="'+esc(adminLessonArtwork(l))+'" loading="lazy" decoding="async" alt="">':icon('video',18))+'</span><span class="admin-lesson-summary-title">'+esc(l.title)+'<small>'+Number(l.duration||0)+' min · '+(l.free?t('Free','Gratis'):money(l.price))+'</small></span><span class="admin-lesson-summary-meta">'+studioLessonStatusMarkup(l,lessonHasVideo(l))+'</span><span class="studio-lesson-row-arrow" aria-hidden="true">'+icon('chevron-right',18)+'</span></summary><div class="admin-lesson-order-actions" role="group" aria-label="Arrange '+esc(l.title)+'"><span>In '+esc(courseTitle)+' · step '+(index+1)+'</span><button type="button" class="btn btn-outline btn-small" data-admin-reorder="'+l.id+'" data-direction="up" '+(index===0?'disabled':'')+' aria-label="Move '+esc(l.title)+' earlier in course" title="'+t('Move up','Mover arriba')+'">'+icon('chevron-up',18)+'</button><button type="button" class="btn btn-outline btn-small" data-admin-reorder="'+l.id+'" data-direction="down" '+(index===lessons.length-1?'disabled':'')+' aria-label="Move '+esc(l.title)+' later in course" title="'+t('Move down','Mover abajo')+'">'+icon('chevron-down',18)+'</button></div><form class="form" data-lesson-full="'+l.id+'" data-lesson-preview="1"><label>Title<input class="field" name="title" required value="'+esc(l.title)+'"></label><div class="grid grid-2"><label>Category<input class="field" name="category" required value="'+esc(l.category)+'"></label><label>Type<input class="field" name="kind" required value="'+esc(l.kind)+'"></label><label>Level<input class="field" name="level" required value="'+esc(l.level)+'"></label><label>Duration in minutes<input class="field" name="duration" type="number" min="1" max="600" required value="'+l.duration+'"></label><input type="hidden" name="sort_order" value="'+Number(l.sort_order??0)+'"></div><label>Price in cents<input class="field" name="price" type="number" min="0" required value="'+l.price+'"></label><div class="grid grid-2"><label>Teacher<input class="field" name="teacher" value="'+esc(l.teacher||'Svitlana Yurchak')+'"></label><label>Equipment<input class="field" name="equipment" value="'+esc(l.equipment||'Any support')+'"></label><label>Training focus (comma-separated)<input class="field" name="focus" placeholder="Feet, Strength" value="'+esc(l.focus||'')+'"></label><label>Hashtags (comma-separated)<input class="field" name="tags" placeholder="#kneecircle" value="'+esc(l.tags||'')+'"></label></div><label>YouTube video link (public or unlisted)<input class="field" name="video_url" type="url" placeholder="https://www.youtube.com/watch?v=..." value="'+esc(l.video_url||'')+'"></label><details class="studio-video-help"><summary>'+t('Video privacy','Privacidad del vídeo')+'</summary><p class="description">'+(state.lang==='es'?'Los enlaces de YouTube ocultos no aparecen en búsquedas, pero pueden compartirse si alguien los obtiene. La escuela protege el acceso a esta página.':'Unlisted YouTube links do not appear in search, but anyone who extracts the link can share it. The school only restricts access to this lesson page.')+'</p></details><label>Public cover image URL<input class="field" name="cover_url" type="text" placeholder="https:// or /media/..." value="'+esc(l.cover_url||'')+'"></label><label>Or upload a cover from your computer (JPEG / PNG / WebP, max 6 MB)<input class="field" type="file" name="upload_image" accept="image/jpeg,image/png,image/webp"></label><label><input name="free" type="checkbox" '+(l.free?'checked':'')+'> Introductory free lesson (account required)</label>'+lessonPreviewMarkup+'<button class="btn btn-dark" type="submit">SAVE LESSON</button></form>'+ (l.published===1?(!l.free||l.sale_paused===1?'<div class="admin-lesson-order-actions"><button type="button" class="btn btn-outline btn-small" data-lesson-sale="'+Number(l.id)+'" data-sale-action="'+(l.sale_paused===1?'restore-sale':'pause-sale')+'">'+(state.lang==='uk'?(l.sale_paused===1?'Відновити продаж':'Призупинити продаж'):(l.sale_paused===1?t('Restore lesson sales','Restaurar ventas'):t('Pause lesson sales','Pausar ventas')))+'</button></div>':''):'<p class="description">'+t('Save the lesson details before publishing. If the course is still a draft, the lesson stays hidden until the course is published.','Guarda los detalles antes de publicar. Si el curso es un borrador, la clase seguirá oculta hasta que se publique el curso.')+'</p><button type="button" class="btn btn-outline" data-publish-lesson="'+Number(l.id)+'">'+t('PUBLISH LESSON','PUBLICAR CLASE')+'</button>')+'</details>').join('');
 const groupedLessonRows=a.courses.map(course=>{
  const lessons=a.lessons.filter(l=>Number(l.course_id)===Number(course.id))
    .sort((x,y)=>Number(x.sort_order)-Number(y.sort_order)||Number(x.id)-Number(y.id));
  if(!lessons.length)return '';
  const incomplete=lessons.filter(l=>!lessonHasVideo(l)||!String(l.cover_url||'').trim()).length;
  return '<section class="admin-course-group" data-admin-course-group="'+course.id+'"><div class="admin-course-group-heading"><h4>'+esc(course.title)+'</h4><span>'+lessons.length+' lessons · '+lessons.filter(l=>l.published!==1).length+' '+t('drafts','borradores')+' · '+incomplete+' need materials</span></div>'+
   lessonRows(lessons,course.title)+'</section>';
 }).join('');
 const filterOptions=[
  ['all','All lessons','Todas las clases','Усі уроки'],
  ['missing-video','Missing video','Sin vídeo','Без відео'],
  ['missing-cover','Missing cover','Sin portada','Без обкладинки'],
  ['complete','Video and cover ready','Vídeo y portada listos','Є відео й обкладинка'],
  ['draft','Drafts','Borradores','Чернетки'],
  ['published','Published','Publicadas','Опубліковані']
 ];
 const editLessons='<h3 id="adminLessonEditor" class="studio-lesson-editor-anchor" tabindex="-1">'+label('Video lessons','Videoclases','Відеоуроки')+'</h3><div class="admin-lesson-tools studio-lesson-tools"><label class="studio-lesson-search">'+label('Search lessons','Buscar clases','Пошук уроків')+'<input class="field" id="adminLessonSearch" type="search" placeholder="'+label('Title or keyword','Título o palabra clave','Назва або ключове слово')+'" autocomplete="off"></label><label>'+label('Course','Curso','Курс')+'<select class="field" id="adminLessonCourse"><option value="all">'+label('All courses','Todos los cursos','Усі курси')+'</option>'+a.courses.map(c=>'<option value="'+Number(c.id)+'">'+esc(c.title)+'</option>').join('')+'</select></label><label class="studio-lesson-status-filter">'+label('Filter','Filtrar','Фільтр')+'<select class="field" id="adminLessonStatus">'+filterOptions.map(([value,...words])=>'<option value="'+value+'">'+label(...words)+'</option>').join('')+'</select></label></div>'+
  '<details class="studio-catalog-optional studio-bulk-tools"><summary>'+label('Bulk edit','Edición masiva','Масове редагування')+'</summary>'+adminLessonBulkMarkup()+'</details><p class="admin-lesson-count" id="adminLessonCount" role="status"></p><div class="stack" id="adminLessonList">'+groupedLessonRows+'<div id="adminLessonNoResults" hidden><p>'+label('No lessons found','No se encontraron clases','Уроків не знайдено')+'</p><button type="button" class="btn btn-outline btn-small" id="adminLessonClearFilters">'+label('Clear search and filters','Borrar búsqueda y filtros','Очистити пошук і фільтри')+'</button></div></div>';

 // Render the lesson editors before waiting for independent review queues.
 root.insertAdjacentHTML('beforeend',editCourses+editLessons);
 if(a.courses.length===1){const select=root.querySelector('#adminLessonCourse');if(select){select.value='all';select.closest('label').hidden=true;select.closest('.admin-lesson-tools')?.classList.add('studio-single-program-tools')}root.querySelector('#adminLessonList')?.classList.add('studio-single-program-lessons');}
 root.querySelector('#adminLessonClearFilters').onclick=()=>{
  const search=root.querySelector('#adminLessonSearch');
  search.value='';root.querySelector('#adminLessonStatus').value='all';root.querySelector('#adminLessonCourse').value='all';
  updateAdminLessonFilter();search.focus();
 };
 updateAdminLessonFilter();
 for(const form of root.querySelectorAll('form[data-course-edit]')){
  displayUsdPrices(form,['price','guru_price']);
  for(const [name,...words] of [
   ['title','Course name','Nombre del curso','Назва курсу'],
   ['slug','Page address','Dirección de la página','Адреса сторінки'],
   ['description','Description','Descripción','Опис'],
   ['price','Independent','Independiente','Independent'],
   ['guru_price','Guru','Guru','Guru']
  ])form.elements.namedItem(name).closest('label').firstChild.textContent=loc(...words);
  const advanced=collapseEditorFields(form,['slug'],loc('Page address','Dirección de la página','Адреса сторінки'));
  const card=form.parentElement,submit=form.querySelector('button'),view=card.querySelector('a');
  const courseName=form.elements.title.closest('label'),intro=document.createElement('header');
  intro.className='studio-program-intro';
  intro.innerHTML='<h3>'+label('Course details','Detalles del curso','Про курс')+'</h3>';
  if(view){view.className='studio-program-public';view.textContent=loc('View public page','Ver página pública','Відкрити публічну сторінку');view.insertAdjacentHTML('beforeend',icon('arrow-up-right',16));intro.append(view)}
  courseName.before(intro);
  const pricing=document.createElement('fieldset');
  pricing.className='studio-program-prices';
  pricing.innerHTML='<legend>'+label('Plan prices · USD','Precios de los planes · USD','Ціни тарифів · USD')+'</legend>';
  form.elements.price.closest('label').before(pricing);
  pricing.append(form.elements.price.closest('label'),form.elements.guru_price.closest('label'));
  const actions=document.createElement('div');actions.className='studio-program-save';
  submit.type='submit';submit.className='btn btn-red';submit.textContent=loc('Save changes','Guardar cambios','Зберегти зміни');
  submit.before(actions);actions.append(submit);pricing.after(advanced);
  const lifecycle=card.querySelector('[data-archive-course]');
  if(lifecycle){
   const details=document.createElement('details');details.className='studio-editor-options studio-program-sales';
   const summary=document.createElement('summary');summary.textContent=loc('Manage availability','Gestionar disponibilidad','Керування доступністю');
   const body=document.createElement('div');body.className='studio-program-sales-body';
   const description=lifecycle.previousElementSibling;description.before(details);details.append(summary,body);body.append(description,lifecycle);
  }
 }
 for(const form of root.querySelectorAll('form[data-lesson-full]')){
  displayUsdPrices(form,['price']);form.elements.price.closest('label').firstChild.textContent=loc('Price (USD)','Precio (USD)','Ціна (USD)');
  collapseEditorFields(form,['category','kind','level','teacher','equipment','focus','tags'],loc('Lesson settings','Ajustes de la clase','Налаштування уроку'));
  const preview=form.querySelector('[data-preview-root]'),options=form.querySelector('.studio-editor-options');if(options&&preview)preview.before(options);if(preview){const details=document.createElement('details');details.className='studio-editor-options';const summary=document.createElement('summary');summary.textContent=loc('Preview','Vista previa','Попередній перегляд');preview.before(details);details.append(summary,preview)}
 }
 for(const row of root.querySelectorAll('.admin-edit-lesson')){
  const id=Number(row.id.replace('admin-lesson-detail-',''));
  const form=row.querySelector('form[data-lesson-full]');if(!form||!id)continue;
  const sections=document.createElement('div');sections.className='studio-lesson-sections';
  sections.innerHTML='<details class="studio-editor-options" data-lesson-section="content"><summary>'+esc(loc('Videos & homework','Vídeos y tareas','Відео та домашні завдання'))+'</summary><div class="admin-lesson-content"></div></details><details class="studio-editor-options" data-lesson-section="materials"><summary>'+esc(loc('PDF materials','Materiales PDF','PDF-матеріали'))+'</summary><div class="admin-study-files" data-lesson-id="'+id+'"></div></details>';
  form.after(sections);
  const content=sections.querySelector('[data-lesson-section="content"]'),materials=sections.querySelector('[data-lesson-section="materials"]');
  const loadContent=async()=>{
   if(!content.open||content.dataset.loaded||!content.isConnected)return;
   content.dataset.loaded='loading';const panel=content.querySelector('.admin-lesson-content');panel.textContent=loc('Loading lesson…','Cargando clase…','Завантаження уроку…');
   try{
    const {mountLessonContentEditor}=await import('./admin-lesson-content.js?v=20261209-rotation');
    if(!panel.isConnected||root!==$('#adminMount')||state.admin!==a)return;
    panel.replaceChildren();mountLessonContentEditor(panel,a.lessons||[],{api,notice,lang:state.lang,courses:a.courses||[],lessonId:id,onSaved:updates=>updateStructuredReadiness(a,root,updates)});
    content.dataset.loaded='true';
   }catch(error){delete content.dataset.loaded;panel.textContent=loc('Unable to load. Close and reopen to retry.','No se pudo cargar. Cierra y vuelve a abrir.','Не вдалося завантажити. Закрийте та відкрийте повторно.');}
  };
  content.addEventListener('toggle',loadContent);
  materials.addEventListener('toggle',()=>{if(!materials.open||materials.dataset.loaded)return;materials.dataset.loaded='true';mountLessonMaterials(materials.querySelector('.admin-study-files'),id)});
 }
 const tools=root.querySelector('.studio-bulk-tools');
 if(tools){
  tools.addEventListener('toggle',()=>{if(!tools.open){for(const input of bulkLessonChecks())input.checked=false;updateAdminBulkSelection()}});

  const repair=document.createElement('details');repair.className='studio-editor-options';repair.innerHTML='<summary>'+esc(loc('Restore missing videos','Restaurar vídeos faltantes','Відновити відсутні відео'))+'</summary><div class="admin-lesson-content" data-video-repair><p class="description">'+esc(loc('Upload the private lesson JSON. Only empty, exactly matched lessons can be restored. Prices and access will not change.','Sube el JSON privado. Solo se restauran clases vacías con coincidencia exacta. No cambian precios ni accesos.','Завантажте приватний JSON. Відновлюються лише порожні уроки з точним збігом. Ціни й доступи не змінюються.'))+'</p><input class="field" type="file" accept=".json,application/json" aria-label="'+esc(loc('Private lesson file','Archivo privado','Приватний файл уроків'))+'"><div role="status" class="description"></div><div data-repair-results></div><button type="button" class="btn btn-red" data-repair-apply disabled>'+esc(loc('Restore matched videos','Restaurar vídeos coincidentes','Відновити знайдені відео'))+'</button></div>';tools.append(repair);
  const panel=repair.querySelector('[data-video-repair]'),file=panel.querySelector('input'),status=panel.querySelector('[role=status]'),results=panel.querySelector('[data-repair-results]'),apply=panel.querySelector('[data-repair-apply]');
  const stage=document.createElement('button');stage.type='button';stage.className='btn btn-outline';stage.hidden=true;stage.textContent=loc('Create missing lessons as drafts','Crear clases faltantes como borradores','Створити відсутні уроки як чернетки');apply.after(stage);
  const missing=()=>new Set((plan?.rows||[]).filter(row=>row.status==='unmatched'&&!row.demo&&row.video_count>0).map(row=>row.title));
  stage.onclick=async()=>{if(busy||!source||!plan)return;const titles=missing(),items=source.filter(row=>titles.has(row.title.trim()));const course=(a.courses||[]).find(c=>c.slug==='legwork-lab'&&c.active===1);if(!course||!items.length)return;if(dirtyAdminEditors(root).length){notice(loc('Save other edits first.','Guarda primero otros cambios.','Спочатку збережіть інші зміни.'));return}if(!await confirmAction(loc('Create '+items.length+' original lessons privately as drafts? Existing lessons and access will not change. Review prices and publication before publishing.','¿Crear '+items.length+' clases originales como borradores privados? No cambia el acceso existente. Revisa precios y publicación.','Створити '+items.length+' вихідних уроків як приватні чернетки? Наявні доступи не зміняться. Перевірте ціни перед публікацією.')))return;if(!panel.isConnected||busy)return;
   busy=true;stage.disabled=true;apply.disabled=true;file.disabled=true;try{const result=await api('/admin/lesson-content/import-drafts','PUT',{course_id:Number(course.id),items,confirm:true});if(!panel.isConnected)return;notice(result.saved.length+' '+loc('draft lessons created','clases creadas como borrador','уроків створено як чернетки'),'success');busy=false;source=null;plan=null;await adminPanel();}catch(error){status.textContent=error.message;plan=null;source=null;results.replaceChildren();file.value='';}finally{busy=false;file.disabled=false;stage.disabled=true;apply.disabled=true;}
  };
  let source=null,plan=null,busy=false,request=0;
  panel._hasUnsavedLessonContent=()=>busy;
  const labels={ready:loc('Ready','Lista','Готово'),existing:loc('Existing content kept','Contenido conservado','Наявний контент збережено'),unmatched:loc('No matching lesson','Sin coincidencia','Немає збігу'),ambiguous:loc('Ambiguous title','Título ambiguo','Неоднозначна назва'),ineligible:loc('Access mismatch','Acceso incompatible','Невідповідний доступ'),'no-tutorial':loc('No tutorial','Sin tutorial','Немає відеоуроку')};
  const show=data=>{results.replaceChildren();const list=document.createElement('ul');list.className='studio-repair-results';for(const row of data.rows||[]){const li=document.createElement('li');li.textContent=row.title+' — '+(labels[row.status]||row.status);list.append(li)}results.append(list);status.textContent=data.ready.length+' '+loc('lessons ready to restore','clases listas para restaurar','уроків готові до відновлення');apply.disabled=!data.ready.length||busy;const count=missing().size;stage.hidden=!count;stage.disabled=busy||!count;if(count)status.textContent+=' · '+count+' '+loc('source lessons do not exist in the catalog. Create them as drafts instead of attaching unrelated videos.','clases originales no existen en el catálogo. Crea borradores en lugar de vincular vídeos incorrectos.','вихідних уроків немає в каталозі. Створіть чернетки замість прив’язування чужих відео.');};
  const repairRequest=async body=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);try{return await api('/admin/lesson-content/repair','PUT',body,{signal:controller.signal})}finally{clearTimeout(timer)}};
  file.onchange=async()=>{const ticket=++request;source=null;plan=null;results.replaceChildren();apply.disabled=true;stage.hidden=true;stage.disabled=true;status.textContent='';const selected=file.files?.[0];if(!selected)return;
   try{if(selected.size>1000000)throw Error(loc('File too large','Archivo demasiado grande','Завеликий файл'));const parsed=JSON.parse(await selected.text());if(parsed.schema!=='legwork-lesson-content-v1'||!Array.isArray(parsed.lessons))throw Error(loc('Choose the original private lesson JSON','Elige el JSON privado original','Оберіть вихідний приватний JSON'));if(ticket!==request||!panel.isConnected)return;source=parsed.lessons;busy=true;file.disabled=true;status.textContent=loc('Checking lesson matches…','Comprobando coincidencias…','Перевірка збігів…');const data=await repairRequest({lessons:source});if(ticket!==request||!panel.isConnected)return;plan=data;show(data);}
   catch(error){source=null;plan=null;status.textContent=error.message;}
   finally{busy=false;file.disabled=false;apply.disabled=!plan?.ready?.length;stage.disabled=!missing().size;}
  };
  apply.onclick=async()=>{if(busy||!source||!plan?.ready?.length)return;if(dirtyAdminEditors(root).length){notice(loc('Save other edits before restoring videos.','Guarda otros cambios antes de restaurar vídeos.','Збережіть інші зміни перед відновленням відео.'));return;}if(!window.confirm(loc('Restore only the listed empty lessons? This also updates published lessons.','¿Restaurar solo las clases vacías indicadas? También actualiza las clases publicadas.','Відновити лише перелічені порожні уроки, зокрема опубліковані?')))return;
   busy=true;file.disabled=true;apply.disabled=true;
   try{const data=await repairRequest({lessons:source,apply:true,expected:plan.ready});if(!panel.isConnected)return;updateStructuredReadiness(a,root,data.saved);for(const update of data.saved){const editor=root.querySelector('#admin-lesson-detail-'+update.id+' [data-lesson-section="content"]');if(editor){editor.open=false;delete editor.dataset.loaded;const host=editor.querySelector('.admin-lesson-content');if(host){delete host._hasUnsavedLessonContent;host.replaceChildren();}}}status.textContent=data.saved.length+' '+loc('lessons restored. Reopen a lesson to verify playback.','clases restauradas. Abre una clase para verificar la reproducción.','уроків відновлено. Відкрийте урок для перевірки відео.');notice(status.textContent);source=null;plan=null;results.replaceChildren();file.value='';}
   catch(error){status.textContent=error.message+' '+loc('Select the file again to refresh the preview.','Selecciona el archivo de nuevo.','Оберіть файл повторно для перевірки.');source=null;plan=null;file.value='';}
   finally{busy=false;file.disabled=false;apply.disabled=true;stage.disabled=true;stage.hidden=true;}
  };
 }
 if(tools&&(a.lessons||[]).some(l=>Number(l.id)===25&&!l.published)){
  const cutover=document.createElement('details');
  cutover.className='studio-editor-options';
  cutover.innerHTML='<summary>Restore LEGWORK catalog</summary><p>Publish the lessons verified against the original file. Keep the free demo and any old lesson with orders, access or progress. Unverified durations and covers stay blank.</p><button type="button" class="btn btn-outline" data-video-plan>Preview catalog changes</button> <button type="button" class="btn btn-red" data-video-publish hidden>Apply catalog changes</button><p role="status" aria-live="polite"></p>';
  tools.append(cutover);
  const preview=cutover.querySelector('[data-video-plan]'),publish=cutover.querySelector('[data-video-publish]'),status=cutover.querySelector('[role=status]');
  let revision=null;
  const run=async apply=>{
   preview.disabled=publish.disabled=true;
   try{
    if(dirtyAdminEditors(root).length)throw Error('Save or close other edits before restoring the catalog.');
    const data=await api('/admin/catalog-video-cutover','POST',{apply,...(apply?{revision}:{})});
    revision=data.revision;
    status.textContent=(apply?'Applied: ':'Preview: ')+data.publish.length+' lessons '+(apply?'published':'to publish')+' · '+data.clips+' saved video entries · '+data.hide.length+' empty cards '+(apply?'hidden':'to hide')+' · '+data.protected.length+' linked cards kept. '+data.unknownDuration+' durations and '+data.missingCover+' covers not supplied.';
    if(!apply&&data.protected.length)status.textContent+=' Kept IDs: '+data.protected.join(', ')+'.';
    publish.hidden=apply||!(data.publish.length||data.hide.length);
   }catch(error){revision=null;publish.hidden=true;status.textContent=error.message;}
   finally{preview.disabled=false;publish.disabled=!revision;}
  };
  preview.onclick=()=>run(false);
  publish.onclick=()=>{if(revision)run(true)};
 }
 const bulk=root.querySelector('#adminLessonBulkForm');if(bulk){displayUsdPrices(bulk,['price']);bulk.elements.price.closest('label').firstChild.textContent=loc('Price (USD)','Precio (USD)','Ціна (USD)');}
 updateAdminBulkSelection();
}
async function adminHomeworkPanel(a){
 const section=$('#adminMount > #studio-homework');if(!section)return;
 const {mountHomeworkWorkspace}=await import('./admin-homework-workspace.js?v=20261226-purchases1');
 if(!section.isConnected)return;
 // A slow homework request must not render outside its own Studio view.
 const panel=document.createElement('section');panel.id='studioHomeworkHeading';section.append(panel);
 await mountHomeworkWorkspace(panel,{api,esc,t,state,notice,askConfirmation,courses:a.courses||[],lessons:a.lessons||[]});
 if(panel.isConnected)translatePage(panel,state.lang);

}

function mentorRecommendationFields(m){
 const selected=new Set((m.recommendations||[]).map(ref=>ref.kind+':'+ref.id));
 const products=[...state.bundles.map(product=>({kind:'bundle',product})),...state.lessons.map(product=>({kind:'lesson',product}))];
 const active=new Set(products.map(({kind,product})=>kind+':'+product.id));
 const options=products.map(({kind,product})=>'<option value="'+kind+':'+Number(product.id)+'" '+(selected.has(kind+':'+product.id)?'selected':'')+'>'+esc((kind==='bundle'?'Bundle · ':'Class · ')+product.title)+'</option>').join('');
 const missing=[...selected].filter(key=>!active.has(key)).length;
 return '<label>Recommended classes or bundles (optional, up to 5)<select name="recommendations" class="field mentor-recommendation-select" multiple size="5">'+options+'</select></label><p class="description">Choose up to five products using Ctrl / Cmd or your mobile selection controls. Current catalog prices apply. No discount or access is granted.'+(missing?' '+missing+' previously recommended unavailable product(s) will be removed if you save.':'')+'</p>';
}
async function adminMentorshipQueuePanel(){
 const root=$('#adminMentorshipQueue');if(!root)return;
 const {mountMentorshipWorkspace}=await import('./admin-mentorship-workspace.js?v=20261226-ui-reconcile-mentor2');
 if(root!==$('#adminMentorshipQueue'))return;
 await mountMentorshipWorkspace(root,{state,api,esc,t,notice,askConfirmation,onOfferSaved:invalidateMentorshipOffers});
}

function adminMaterialRows(materials){
 return (materials||[]).map(m=>'<div class="item-row row"><span><strong>'+esc(m.title)+'</strong> · '+Math.ceil(m.bytes/1024)+' KB</span><span class="row"><a class="btn btn-outline btn-small" href="/api/learning/materials/'+Number(m.id)+'/download" download>PDF ↓</a><button type="button" class="btn btn-outline btn-small" data-remove-material="'+Number(m.id)+'">REMOVE</button></span></div>').join('')||'<p class="description">No PDF notes published for this lesson.</p>';
}
async function refreshAdminMaterials(panel,id){
 const list=panel.querySelector('[data-material-list]'),submit=panel.querySelector('button[type="submit"]');
 if(!list||!submit||!panel.isConnected||Number(panel.dataset.lessonId)!==id)return;
 const sequence=(panel._materialSequence||0)+1;panel._materialSequence=sequence;
 submit.disabled=true;list.textContent=t('Loading PDF notes…','Cargando apuntes PDF…');
 try{
  const result=await api('/learning/'+id+'/materials');
  if(!panel.isConnected||panel._materialSequence!==sequence||Number(panel.dataset.lessonId)!==id)return;
  list.innerHTML=adminMaterialRows(result.materials);translatePage(list,state.lang);
 }catch(error){
  if(!panel.isConnected||panel._materialSequence!==sequence)return;
  list.textContent=t('PDF notes could not be loaded.','No se pudieron cargar los apuntes.');const retry=document.createElement('button');retry.type='button';retry.className='btn btn-outline btn-small';retry.textContent=t('Retry','Reintentar');retry.onclick=()=>refreshAdminMaterials(panel,id);list.append(retry);notice(error.message,'error');
 }finally{if(panel.isConnected&&panel._materialSequence===sequence)submit.disabled=false}
}
function mountLessonMaterials(panel,id){
 if(!panel||!panel.isConnected||Number(panel.dataset.lessonId)!==id)return;
 panel.innerHTML='<p class="description">'+esc(t('Private PDFs · up to 1 MiB each, 10 per lesson. Only authorized students can download them.','PDF privados · hasta 1 MiB por archivo, 10 por clase. Solo alumnos autorizados pueden descargarlos.'))+'</p><div class="stack" data-material-list></div><form data-lesson-material class="form"><label>'+t('Material title','Título del material')+'<input class="field" type="text" name="title" maxlength="100" required></label><label>PDF<input class="field" type="file" name="pdf" accept="application/pdf" required></label><button type="submit" class="btn btn-dark">'+t('Add private PDF','Añadir PDF privado')+'</button></form>';
 mountEditorWarnings(panel);translatePage(panel,state.lang);refreshAdminMaterials(panel,id);
}

async function adminMailPanel(){
 const loc=(en,es,uk)=>state.lang==="uk"?uk:t(en,es);
 const response=await api('/admin/email-outbox'),root=$('#adminMount');if(!root)return;
 const counts=Object.fromEntries((response.stats||[]).map(row=>[row.status,row.n]));
 const failed=Number(counts.failed||0);
 const mailStatus=response.enabled?(failed?loc('Failed emails: ','Correos fallidos: ','Не надіслано листів: ')+failed:loc('Configured','Configurado','Налаштовано')):loc('Not configured','Sin configurar','Не налаштовано');
 const rows=[[loc('Student registration','Registro de alumnas','Реєстрація учениць'),response.registration_open?loc('Open','Abierto','Відкрита'):loc('Closed','Cerrado','Закрита')],[loc('Email delivery','Envío de correo','Надсилання листів'),mailStatus]];
 root.insertAdjacentHTML('beforeend','<div class="admin-mail-health">'+rows.map(([label,value],i)=>'<div class="studio-setting-row"><span>'+esc(label)+'</span><strong class="'+(i===1&&failed?'studio-setting-error':'')+'">'+esc(value)+'</strong></div>').join('')+(failed?'<div class="studio-settings-footer"><button class="btn btn-outline btn-small" id="retryEmailDelivery" type="button" data-no-action-icon '+(response.enabled?'':'disabled')+'>'+esc(loc('Retry failed emails','Reintentar correos fallidos','Повторити надсилання'))+'</button></div>':'')+'</div>');
 if(Number(response.suppressed||0)>0){
  const data=await api('/admin/email-suppressions');
  const rows=(data.suppressed||[]).map(item=>
   '<form class="form admin-suppressed-address" data-release-suppression="'+esc(item.email)+'">'+
    '<p><strong>'+esc(item.email)+'</strong> · '+esc(item.reason)+' · '+esc(new Date(item.recorded_at).toLocaleString())+'</p>'+
    '<label>Confirm administrator password<input type="password" class="field" name="password" autocomplete="current-password" required></label>'+
    '<button type="submit" class="btn btn-outline btn-small">Release local suppression</button></form>').join('');
  root.insertAdjacentHTML('beforeend','<section class="admin-suppressions"><h3>BOUNCED / COMPLAINT ADDRESSES</h3>'+
   '<p class="description">Release only after verifying a corrected address and checking the sending provider’s suppression list. Releasing does not re-subscribe anyone to marketing.</p>'+
   '<div class="stack">'+rows+'</div></section>');
 }

}
async function adminLaunchPanel(){
 const root=$('#adminMount'),user=state.user;if(!root)return;
 const [payments,email,offers,paymentDetails,mailDetails]=await Promise.allSettled([api('/payments/config'),api('/email/config'),api('/admin/mentorship/offers'),api('/admin/payments/readiness'),api('/admin/email-outbox')]);
 if(root!==$('#adminMount')||user!==state.user||state.tab!=='admin')return;
 const value=r=>r.status==='fulfilled'?r.value:null;
 const p=value(payments),e=value(email),o=value(offers),pd=value(paymentDetails),md=value(mailDetails);
 const media=state.media||{},legal=['school_contact','school_privacy','school_terms','school_refunds'];
 const legalCount=legal.filter(key=>Boolean(publicLink(key))||(['school_privacy','school_terms','school_refunds'].includes(key)&&['en','es'].every(lang=>availablePolicy(key.replace('school_',''),lang)))).length;
 const offerCount=Array.isArray(o?.offers)?o.offers.filter(x=>x.published&&Number(x.price_usd_cents)>0&&Number(x.turnaround_business_days)>0).length:null;
 const configured=t('Configured','Configurado'),missing=t('Not configured','Sin configurar'),unknown=t('Unable to check','No se pudo verificar');
 const flagship=state.courses.find(c=>c.slug==='legwork-lab');
 const sourcePriceMatch=!!flagship&&Number(flagship.price)===16000&&Number(flagship.guru_price)===48000;
 const checks=[
  [t('Legwork Lab source pricing','Precios originales de Legwork Lab'),flagship?sourcePriceMatch?t('Matches source','Coincide con el documento'):t('Review prices','Revisar precios'):unknown,sourcePriceMatch,t('November 2026 source: Independent $160, Guru $480. Review current catalog and confirm before accepting payments.','Documento de noviembre de 2026: Independiente $160, Guru $480. Revisa el catálogo y confirma antes de cobrar.')],
  [t('Online checkout','Pago en línea'),p?p.enabled?configured:pd?.checkout_paused?t('Paused','En pausa'):missing:unknown,p?.enabled===true,t('Verify an actual test payment and webhook before launch.','Verifica un pago de prueba y su webhook antes del lanzamiento.')],
  ...Object.entries(pd?.checks&&Object.hasOwn(pd.checks,'webhook_secret')?{secret_key:t('Stripe API key','Clave API de Stripe'),webhook_secret:t('Stripe signing secret','Secreto de firma de Stripe'),site_origin:t('Public HTTPS origin','Origen HTTPS público'),mode:t('Stripe environment','Entorno de Stripe')}:{merchant_account:t('Merchant account','Cuenta del comercio'),secret_key:t('Merchant secret','Clave del comercio'),merchant_domain:t('Merchant domain','Dominio del comercio'),site_origin:t('Public HTTPS origin','Origen HTTPS público'),conversion_rate:t('Approved conversion rate','Tipo de cambio aprobado')}).map(([key,label])=>[label,pd?.checks?pd.checks[key]?configured:missing:unknown,pd?.checks?.[key]===true,t('Local configuration only. No credential values are displayed.','Solo configuración local. No se muestran credenciales.')]),
  [t('Signed payment callbacks','Notificaciones de pago firmadas'),pd?pd.callbacks_enabled?configured:missing:unknown,pd?.callbacks_enabled===true,t('Provider delivery has not been verified by this check.','Esta comprobación no verifica la entrega del proveedor.')],
  [t('Email delivery','Envío de correo'),e?e.enabled?configured:missing:unknown,e?.enabled===true,t('Send a real verification email and password reset.','Envía un correo de verificación y de recuperación reales.')],
  [t('Resend delivery webhook','Webhook de entrega de Resend'),md?md.provider==='resend'?(md.webhook_configured?configured:missing):t('Not applicable','No aplicable'):unknown,md?.provider==='resend'&&md.webhook_configured===true,t('Verify actual delivery events in the provider dashboard.','Verifica los eventos de entrega en el panel del proveedor.')],
  [t('Public registration','Registro público'),e?e.registration_open?t('Open','Abierto'):t('Closed','Cerrado'):unknown,e?.registration_open===true,t('Account creation is independent of email delivery; purchases still require verification.','Crear cuentas no depende del correo; las compras requieren verificación.')],
  [t('Mentorship terms','Condiciones de mentoría'),offerCount===null?unknown:offerCount+' / 2',offerCount===2,t('Publish only approved package prices and response times.','Publica solo precios y plazos aprobados.')],
  [t('Contact and legal pages','Contacto y páginas legales'),legalCount+' / 4',legalCount===4,t('Check that each link leads to an approved current document.','Comprueba que cada enlace lleva a un documento vigente y aprobado.')],
  [t('Independent backup','Copia de seguridad independiente'),t('Manual verification','Verificación manual'),false,t('Export an encrypted copy and verify restoration separately.','Exporta una copia cifrada y verifica la restauración por separado.')]
 ];
 root.insertAdjacentHTML('beforeend','<section class="admin-release-check"><h3>'+t('COMMERCIAL LAUNCH CHECK','REVISIÓN DEL LANZAMIENTO COMERCIAL')+'</h3><p class="description">'+t('Live configuration checks, not a launch approval. A configured service still needs end-to-end verification. No settings are changed here.','Comprobaciones de configuración, no una aprobación del lanzamiento. Los servicios configurados requieren pruebas completas. Aquí no se cambia ninguna configuración.')+'</p><div class="admin-release-rows">'+checks.map(([label,status,ok,detail])=>'<div class="admin-release-row"><div><strong>'+esc(label)+'</strong><p>'+esc(detail)+'</p></div><span class="account-state '+(ok?'positive':'pending')+'">'+esc(status)+'</span></div>').join('')+'</div></section>');
}
async function adminPaymentPanel(){
 const response=await api('/admin/payments');
 const root=$('#adminMount');if(!root)return;
 const rows=response.payments.map(p=>'<div class="item-row row"><div><b>'+esc(p.reference)+'</b><p class="meta">'+esc(p.email)+' · '+esc(p.status.toUpperCase())+' · '+(p.currency==='USD'?(p.usd_cents/100).toFixed(2)+' USD':(p.uah_kopecks/100).toFixed(2)+' UAH')+'</p></div><a class="btn btn-small btn-outline" href="#/payment/'+p.id+'">VIEW STATUS</a></div>').join('');
 root.insertAdjacentHTML('beforeend','<h3 id="studioPaymentHeading">PAYMENT RECONCILIATION</h3><p class="description">Status is verified from signed payment provider events. A customer return URL never confirms payment. Review refunds and disputes outside this dashboard before revoking access.</p><div class="stack">'+(rows||'<p>No online payment attempts.</p>')+'</div>');
}
async function adminBundlePanel(a){
 const response=await api('/admin/bundles');
 const publishedCourseIds=new Set(a.courses.filter(c=>c.active===1).map(c=>Number(c.id)));
 const optionList=selected=>a.lessons.filter(l=>(publishedCourseIds.has(Number(l.course_id))&&l.published===1)||selected.includes(l.id)).map(l=>'<option value="'+l.id+'" '+(selected.includes(l.id)?'selected':'')+'>'+esc(l.title)+' · '+esc(l.category)+'</option>').join('');
 const fields=(bundle=null)=>{
  const b=bundle||{title:'',slug:'',description:'',direction:'Legwork',price:'',original_price:'',lesson_ids:[],active:true};
  return '<label>Bundle title<input class="field" name="title" required value="'+esc(b.title)+'"></label>'+
   '<label>URL slug<input class="field" name="slug" required value="'+esc(b.slug)+'" placeholder="legwork-foundations"></label>'+
   '<label>Direction<input class="field" name="direction" required value="'+esc(b.direction)+'"></label>'+
   '<label>Description<textarea class="field" name="description">'+esc(b.description)+'</textarea></label>'+
   '<div class="grid grid-2"><label>Sale price · USD cents<input class="field" type="number" min="0" name="price" required value="'+b.price+'"></label><label>Original price · USD cents<input class="field" type="number" min="0" name="original_price" required value="'+b.original_price+'"></label></div>'+
   '<label>Select 2–30 lessons (hold Command or Ctrl to choose multiple)<select class="field" name="lesson_ids" size="9" multiple required>'+optionList(b.lesson_ids)+'</select></label>'+
   (bundle?'<label><input name="active" type="checkbox" '+(b.active?'checked':'')+'> Visible in the public shop</label>':'');
 };
 const bundles=response.bundles.map(b=>'<details class="item-row"><summary><b>'+esc(b.title)+'</b> · '+money(b.price)+' · '+(b.active?'VISIBLE':'HIDDEN')+'</summary><form class="form" data-bundle-edit="'+b.id+'">'+fields(b)+'<button class="btn btn-dark">SAVE BUNDLE</button></form></details>').join('');
 const root=$('#adminMount');if(!root)return;
 root.insertAdjacentHTML('beforeend','<h3>LESSON BUNDLES · SHOP</h3><p class="description">Combine elements, preparation and warm-up into a discounted package. Sold bundle membership becomes immutable.</p><div class="stack">'+(bundles||'<p>No bundles created yet.</p>')+'</div><h3>CREATE A BUNDLE</h3><form class="form" id="bundleCreateForm">'+fields()+'<button class="btn btn-red">CREATE BUNDLE</button></form>');
}
function parseYouTube(url){try{const u=new URL(url);let id='';if(['youtu.be','www.youtu.be'].includes(u.hostname))id=u.pathname.slice(1);else if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(u.hostname))id=u.searchParams.get('v')||u.pathname.match(/\/(?:embed|shorts)\/([^/]+)/)?.[1]||'';return /^[\w-]{11}$/.test(id)?id:null}catch{return null}}
let cartPreviousFocus=null,pendingCartCatalogFocus=false,returnToBag=false,cartUndo=null,cartRevision=0,cartRequestPending=false,paymentRequestPending=false;
function setMobileMenu(open){if(!open){document.querySelector('.header-course-menu')?.classList.remove('is-open');document.querySelector('#courseMenuToggle')?.setAttribute('aria-expanded','false');}
 const nav=$('#nav'),toggle=$('#menuBtn');
 if(!nav||!toggle)return;
 nav.classList.toggle('open',open);
 toggle.setAttribute('aria-expanded',String(open));
 toggle.setAttribute('aria-label',open?t('Close navigation menu','Cerrar menú de navegación'):t('Open navigation menu','Abrir menú de navegación'));
}
function cartOwnership(){
 const d=state.user&&state.dashboard;
 const fresh=state.user&&state.catalogAccess?.user===state.user?state.catalogAccess:null;
 const courses=fresh?(fresh.courses||new Set()):new Set((d?.enrollments||[]).map(c=>Number(c.id)));
 const lessons=fresh?(fresh.lessons||new Set()):new Set((d?.lessonAccess||[]).map(Number));
 const owns=l=>!!l&&(l.free===1||l.free===true||courses.has(Number(l.course_id))||lessons.has(Number(l.id)));
 const ownedBundle=b=>b.lesson_ids.length>0&&b.lesson_ids.every(id=>owns(state.lessons.find(l=>Number(l.id)===Number(id))));
 return {owns,ownedBundle};
}
const checkoutPromo=()=>{try{return sessionStorage.getItem('legwork_checkout_promo')||''}catch{return ''}};
const retainPromo=value=>{try{if(value)sessionStorage.setItem('legwork_checkout_promo',String(value).slice(0,40));else sessionStorage.removeItem('legwork_checkout_promo')}catch{}};
const checkoutActive=()=>currentRoute().split('?')[0]==='checkout'&&!!$('#checkoutPage');
const checkoutPresentation=()=>{const page=$('#checkoutPage'),promo=page?.querySelector('#checkoutPromoCode');return promo?{promo:promo.value,promoOpen:page.querySelector('.checkout-promo-details')?.open,termsChecked:page.querySelector('#checkoutTerms')?.checked}:null};
const checkoutQuoteKnown=(quote,subtotal,code)=>typeof quote?.code==='string'&&quote.code.trim().toUpperCase()===code.trim().toUpperCase()&&Number.isSafeInteger(subtotal)&&subtotal>=0&&Number.isSafeInteger(quote.discount)&&quote.discount>0&&Number.isSafeInteger(quote.total)&&quote.total>0&&quote.discount+quote.total===subtotal;
const checkoutQuoteUnknown=()=>new Error(explicitCopy(state.lang,'The discount quote could not be verified against current prices. Review your selection and try again.','No se pudo verificar el descuento con los precios actuales. Revisa tu selección e inténtalo de nuevo.','Не вдалося перевірити знижку за поточними цінами. Перевірте вибір і спробуйте ще раз.'));
const directCheckout=()=>{const m=(new URLSearchParams(location.hash.split('?')[1]||'').get('buy')||'').match(/^(lesson|bundle):([1-9]\d*)$/);if(!m||!Number.isSafeInteger(Number(m[2])))return null;return {kind:m[1],id:Number(m[2])}};
const checkoutRefs=()=>{const direct=directCheckout();if(!direct&&new URLSearchParams(location.hash.split('?')[1]||'').has('buy'))return [];if(direct)return [{...direct,item:(direct.kind==='lesson'?state.lessons:state.bundles).find(x=>Number(x.id)===direct.id)}];return [...state.cart.map(id=>({kind:'lesson',id,item:state.lessons.find(l=>l.id===id)})),...state.bundleCart.map(id=>({kind:'bundle',id,item:state.bundles.find(b=>b.id===id)}))]}
const validPaymentLedger=data=>Array.isArray(data?.payments)&&new Set(data.payments.map(p=>p?.id)).size===data.payments.length&&data.payments.every(p=>p&&Number.isSafeInteger(p.id)&&p.id>0&&['pending','review_required','approved','declined','cancelled'].includes(p.status)&&Number.isSafeInteger(p.usd_cents)&&p.usd_cents>=0&&(p.provider==='stripe'&&p.currency==='USD'||p.provider==='wayforpay'&&p.currency==='UAH')&&Number.isSafeInteger(p.order_epoch)&&p.order_epoch>=0&&Array.isArray(p.order_ids)&&p.order_ids.length>0&&new Set(p.order_ids).size===p.order_ids.length&&p.order_ids.every(id=>Number.isSafeInteger(id)&&id>0));
const purchaseActionsKnown=()=>state.user?.role==='student'&&state.tab==='orders'&&state.purchaseActionContext?.user===state.user&&state.purchaseActionContext.hash===location.hash;
const validCheckoutConfig=config=>config?.enabled===false||config?.enabled===true&&(config.provider==='Stripe'&&config.currency==='USD'||config.provider==='WayForPay'&&config.currency==='UAH'&&typeof config.rate_uah_per_usd==='string'&&/^\d+\.\d{2}$/.test(config.rate_uah_per_usd)&&Number.isFinite(Number(config.rate_uah_per_usd))&&Number(config.rate_uah_per_usd)>0);
const commerceReviewKey=(kind,user)=>'legwork_recovery_'+kind+'_'+Number(user.id);
const commerceReviews=new Map();
function commerceReview(kind,user=state.user){
 if(!user||user.role!=='student')return null;
 const key=commerceReviewKey(kind,user);let saved=commerceReviews.get(key);
 if(!saved)try{saved=JSON.parse(sessionStorage.getItem(key))}catch{}
 if(!saved||!Number.isFinite(saved.until)||saved.until<Date.now()||!Array.isArray(saved.refs))return null;
 saved.refs=saved.refs.filter(ref=>typeof ref==='string'&&/^(?:(?:lesson|bundle):[1-9]\d*|course:[1-9]\d*:(?:self|guru))$/.test(ref)).slice(0,60);
 return saved;
}
function rememberCommerceReview(kind,user,refs=[]){
 if(user!==state.user||user?.role!=='student'||!['order','payment'].includes(kind))return false;
 const key=commerceReviewKey(kind,user),validRef=ref=>typeof ref==='string'&&/^(?:(?:lesson|bundle):[1-9]\d*|course:[1-9]\d*:(?:self|guru))$/.test(ref);
 try{
  const store=window.sessionStorage,raw=store.getItem(key),prior=raw===null?null:JSON.parse(raw);
  // Never overwrite an unreadable prior outcome or rely on RAM for a charge-related request.
  if(raw!==null&&(!prior||!Number.isFinite(prior.until)||!Array.isArray(prior.refs)||prior.refs.length>60||!prior.refs.every(validRef)||(kind==='order'&&!prior.refs.length)))throw Error();
  const active=p=>p&&p.until>Date.now()?p.refs:[];
  if(prior?.until>Date.now()&&(kind==='payment'||refs.some(ref=>prior.refs.includes(ref)))){
   notice(explicitCopy(state.lang,'Review the previous request in Purchases before trying again.','Revisa la solicitud anterior en Compras antes de volver a intentarlo.','Перевірте попередній запит у покупках перед повторною спробою.'),'error');return false;
  }
  const all=[...new Set([...active(prior),...active(commerceReviews.get(key)),...refs])];
  if(all.length>60||!all.every(validRef)||(kind==='order'&&!all.length))throw Error();
  const saved={until:Date.now()+24*3600000,refs:all},encoded=JSON.stringify(saved);
  store.setItem(key,encoded);if(store.getItem(key)!==encoded)throw Error();
  commerceReviews.set(key,saved);return true;
 }catch{
  notice(kind==='order'?explicitCopy(state.lang,'No order request was sent because browser storage could not be verified. Review Purchases before trying again.','No se envió la solicitud: no se pudo verificar el almacenamiento del navegador. Revisa tus compras antes de volver a intentarlo.','Запит на покупку не надіслано: не вдалося перевірити сховище браузера. Перегляньте покупки перед повторною спробою.'):explicitCopy(state.lang,'No payment was started because browser storage could not be verified. Review Purchases before trying again.','No se inició el pago: no se pudo verificar el almacenamiento del navegador. Revisa tus compras antes de volver a intentarlo.','Оплату не розпочато: не вдалося перевірити сховище браузера. Перегляньте покупки перед повторною спробою.'),'error');return false;
 }
}
function forgetCommerceReview(kind,user=state.user){
 if(!user)return;const key=commerceReviewKey(kind,user);commerceReviews.delete(key);try{sessionStorage.removeItem(key)}catch{}
}
function resolveOrderReview(user,refs){const review=commerceReview('order',user);if(!review)return;const remaining=review.refs.filter(ref=>!refs.includes(ref));if(!remaining.length){forgetCommerceReview('order',user);return}
 // Keep the conservative older marker if reducing it fails. Never erase unrelated unsettled requests.
 const key=commerceReviewKey('order',user),saved={until:review.until,refs:remaining},raw=JSON.stringify(saved);
 try{sessionStorage.setItem(key,raw);if(sessionStorage.getItem(key)===raw)commerceReviews.set(key,saved)}catch{}
}
let checkoutRenderSequence=0;
async function checkoutPage(isCurrent=()=>true,preserved=null){
 if(!state.user){beginLogin({hash:location.hash||'#/checkout'});return}
 const user=state.user,hash=location.hash,version=++checkoutRenderSequence;
 const retained=checkoutActive()&&state.checkoutDisplayedHash===hash?checkoutPresentation():null;
 preserved=preserved?{...retained,...preserved}:retained;
 const current=()=>version===checkoutRenderSequence&&location.hash===hash&&state.user===user&&isCurrent();
 state.checkoutReady=false;state.checkoutConfig=null;
 if(user.role==='admin'){location.replace('#/account?preview=student&tab=explore');return}
 const loc=(en,es,uk)=>esc(state.lang==='uk'?uk:state.lang==='es'?es:en);
 const title=loc('Checkout','Finalizar compra','Оплата');
 const back='<a class="checkout-icon" href="#/account?tab=explore" aria-label="'+loc('Back to Explore','Volver a Explorar','Назад до каталогу')+'">'+icon('arrow-left',22)+'</a>';
 const heading='<header class="checkout-heading">'+back+'<h1>'+title+'</h1><span aria-hidden="true">'+icon('lock',20)+'</span></header>';
 layout(studentShell('<section class="commerce-checkout" id="checkoutPage">'+heading+skeletonMarkup('checkout',t('Loading checkout…','Cargando compra…'))+'</section>','explore'));
 let config=null,dashboard=null,email=null;
 const results=await Promise.allSettled([api('/payments/config'),api('/dashboard'),api('/account/email-status')]);
 if(!current()||!checkoutActive())return;
 if(results[0].status==='fulfilled'&&validCheckoutConfig(results[0].value))config=results[0].value;
 if(results[1].status==='fulfilled'&&Array.isArray(results[1].value?.enrollments)&&Array.isArray(results[1].value?.lessonAccess)){dashboard=results[1].value;state.dashboard=dashboard;state.catalogAccess=null}
 if(results[2].status==='fulfilled'&&typeof results[2].value?.verified==='boolean'&&typeof results[2].value?.verification_required==='boolean')email=results[2].value;
 const checksKnown=!!config&&!!dashboard&&!!email;
 const direct=directCheckout(),refs=checkoutRefs(),{owns,ownedBundle}=cartOwnership(),unavailable=refs.some(r=>!r.item||(r.kind==='lesson'?(r.item.playback_ready===false||r.item.sale_paused===1):!bundlePlayable(r.item))),owned=refs.some(r=>r.item&&(r.kind==='lesson'?owns(r.item):ownedBundle(r.item))),total=refs.reduce((sum,r)=>sum+(r.item?.price||0),0),terms=state.documents?.terms?.[editorialLang()];
 const publishedTerms=typeof terms==='string'&&terms.trim().length>0;
 const rows=refs.filter(r=>r.item).map(({kind,id,item})=>{const partial=dashboard&&kind==='bundle'&&!ownedBundle(item)?item.lesson_ids.filter(id=>owns(state.lessons.find(l=>Number(l.id)===Number(id)))).length:0;const artwork=kind==='bundle'?bundleArtwork(item):lessonArtwork(item)?'<img data-lesson-artwork src="'+esc(lessonArtwork(item))+'" alt="" loading="lazy" decoding="async">':'';return '<div class="checkout-product"><a class="cart-item-cover" href="#/'+kind+'/'+id+'" aria-label="'+esc(item.title)+'"><span class="checkout-product-art" aria-hidden="true"><span class="checkout-art-placeholder">'+icon(kind==='bundle'?'book-open':'image',19)+'</span>'+artwork+'</span></a><div class="checkout-product-copy"><strong data-no-i18n>'+esc(item.title)+'</strong><small>'+(kind==='bundle'?loc('Bundle','Paquete','Комплект'):loc('Video lesson','Videoclase','Відеоурок'))+'</small>'+(partial?'<small class="cart-ownership">'+partial+' / '+item.lesson_ids.length+' '+loc('classes already accessible; full bundle price applies.','clases ya disponibles; se aplica el precio completo.','уроків уже доступні; діє повна ціна комплекту.')+'</small>':'')+'</div><strong>'+money(item.price)+'</strong></div>'}).join('');
 const totalKnown=refs.length>0&&refs.every(r=>Number.isSafeInteger(r.item?.price)&&r.item.price>=0)&&Number.isSafeInteger(total),totalText=totalKnown?money(total):'—';

 const verificationBlocked=!email||(email.verification_required&&!email.verified);
 if(dashboard&&direct&&owned&&!unavailable){clearVerificationReturn(user);location.replace(direct.kind==='lesson'?'#/study/'+direct.id:'#/account?tab=lessons');return}
 if(direct&&email){if(verificationBlocked)saveVerificationReturn(user,location.hash);else clearVerificationReturn(user)}
 const review=commerceReview('order',user),reviewRefs=review?.refs||[],selectedReviewRefs=refs.map(r=>r.kind+':'+r.id).filter(ref=>reviewRefs.includes(ref)),reviewBlocked=selectedReviewRefs.length>0;
 const ordersKnown=Array.isArray(dashboard?.orders),matching=ordersKnown&&reviewBlocked&&dashboard.orders.some(o=>selectedReviewRefs.includes(o.kind+':'+Number(o.item_id))&&['pending','approved','paid'].includes(o.status));
 const ready=checksKnown&&totalKnown&&!reviewBlocked&&!verificationBlocked&&!unavailable&&!owned&&refs.length>0&&refs.length<=30;
 if(email?.verification_required&&!email.verified){const hash=location.hash,page=$('#checkoutPage');let checking=false;const valid=()=>page?.isConnected&&location.hash===hash&&state.user===user&&isCurrent();const cleanup=()=>{document.removeEventListener('visibilitychange',checkOnReturn);window.removeEventListener('focus',checkOnReturn)};const checkOnReturn=()=>{if(!valid()){cleanup();return}if(checking||document.visibilityState!=='visible')return;checking=true;void api('/account/email-status').then(status=>{if(status.verified&&valid()){cleanup();void checkoutPage(isCurrent)}}).catch(()=>{}).finally(()=>{checking=false})};document.addEventListener('visibilitychange',checkOnReturn);window.addEventListener('focus',checkOnReturn);}
 state.checkoutRenderedRevision=cartRevision;state.checkoutDisplayedHash=hash;
 state.checkoutRenderedItems=refs.map(r=>({kind:r.kind,id:r.id,amount:r.item?.price,ownedCount:r.kind==='bundle'&&r.item? r.item.lesson_ids.filter(id=>owns(state.lessons.find(l=>Number(l.id)===Number(id)))).length:0}));
 state.checkoutConfig=config;state.checkoutReady=ready;


 const online=config?.enabled===true;
 const termsMarkup=publishedTerms?'<label class="checkout-consent"><input type="checkbox" id="checkoutTerms" '+(preserved?.termsChecked===false?'':'checked')+'> <span>'+loc('I agree to the ','Acepto las ','Я погоджуюся з ')+'<a href="#/policy/terms" target="_blank" rel="noopener">'+loc('terms of purchase','condiciones de compra','умовами покупки')+'</a>.</span></label>':'';
 const termsNotice=!publishedTerms?'<p role="status" class="checkout-notice checkout-terms-unpublished">'+(config?loc('Purchase terms are not published.','Las condiciones de compra no están disponibles.','Умови покупки не опубліковані.'):loc('Purchase terms are not published. Online payment cannot start until they are published.','Las condiciones de compra no están disponibles. No se puede iniciar el pago online hasta su publicación.','Умови покупки не опубліковані. Онлайн-оплата недоступна до їх публікації.'))+'</p>':'';
 const verificationMarkup=email?.verification_required&&!email.verified?'<div class="notice checkout-verification" role="status" data-no-i18n><div class="checkout-verification-head"><span class="checkout-status-icon" aria-hidden="true">'+icon('mail',20)+'</span><div><strong>'+loc('Confirm your email','Confirma tu correo','Підтвердьте електронну пошту')+'</strong>'+(typeof user.email==='string'&&user.email.trim()?'<p class="checkout-account-email">'+esc(user.email)+'</p>':'')+(email.delivery_enabled!==true?'<p>'+loc('Email delivery is unavailable. Check your confirmation status or contact the school.','No se pueden enviar correos. Comprueba la confirmación o contacta con la escuela.','Надсилання листів недоступне. Перевірте статус підтвердження або зверніться до школи.')+'</p>':'')+'</div></div>'+verificationControls(email.delivery_enabled===true,true)+'</div>':'';
 const statusRow=(heading,detail,glyph='credit-card',extra='')=>'<div class="checkout-payment-status" role="status"><span class="checkout-status-icon" aria-hidden="true">'+icon(glyph,20)+'</span><div><strong>'+heading+'</strong>'+(detail?'<p>'+detail+'</p>':'')+extra+'</div></div>';
 const paymentMarkup=!config?statusRow(loc('Payment options unavailable','Opciones de pago no disponibles','Способи оплати недоступні'),loc('Payment options could not be verified. Retry the checks before continuing.','No se pudieron verificar las opciones de pago. Repite las comprobaciones antes de continuar.','Не вдалося перевірити способи оплати. Повторіть перевірку.'),'info'):online&&!publishedTerms?statusRow(loc('Online payment is unavailable','El pago online no está disponible','Онлайн-оплата недоступна'),'','credit-card',termsNotice):online?'<div class="checkout-method"><span class="checkout-method-icon">'+icon('credit-card',24)+'</span><div><strong>'+loc('Credit or debit card','Tarjeta de crédito o débito','Банківська картка')+'</strong><small>'+(config.currency==='USD'?loc('Secure payment via Stripe','Pago seguro con Stripe','Безпечна оплата через Stripe'):loc('Secure payment via WayForPay','Pago seguro con WayForPay','Безпечна оплата через WayForPay'))+'</small></div>'+icon('circle-check',20)+'</div>'+(config.currency==='USD'?'':'<p class="checkout-rate">'+loc('Store rate: 1 USD = ','Cambio: 1 USD = ','Курс магазину: 1 USD = ')+esc(config.rate_uah_per_usd)+' UAH</p>'):statusRow(loc('Online payment is unavailable','El pago online no está disponible','Онлайн-оплата недоступна'),publishedTerms?loc('You can submit a purchase request; no money is charged.','Puedes enviar una solicitud; no se cobra nada.','Можна надіслати запит на покупку без списання коштів.'):'','credit-card',termsNotice);
 const initialPromo=preserved?.promo??(direct?'':checkoutPromo());
 const promoOpen=preserved?.promoOpen??Boolean(initialPromo);
 const countLabel=state.lang==='uk'?refs.length+' '+(refs.length%10===1&&refs.length%100!==11?'позиція':[2,3,4].includes(refs.length%10)&&![12,13,14].includes(refs.length%100)?'позиції':'позицій'):state.lang==='es'?refs.length+' '+(refs.length===1?'artículo':'artículos'):refs.length+' '+(refs.length===1?'item':'items');
 const productNotice=(!totalKnown&&refs.length?'<p role="alert" class="checkout-notice">'+loc('The current price could not be verified. Review your selection before continuing.','No se pudo verificar el precio actual. Revisa tu selección antes de continuar.','Не вдалося перевірити актуальну ціну. Перевірте вибір перед продовженням.')+'</p>':'')+(unavailable?'<p role="alert" class="checkout-notice">'+loc('Some selected products are unavailable. Review your selection before continuing.','Algunos productos seleccionados no están disponibles. Revisa tu selección antes de continuar.','Деякі вибрані продукти недоступні. Перевірте вибір перед продовженням.')+'</p>':'')+(dashboard&&owned?'<p role="alert" class="checkout-notice">'+loc('Some selected products are already in your library. Review your selection.','Algunos productos ya están en tu biblioteca. Revisa tu selección.','Деякі вибрані продукти вже є у вашій бібліотеці. Перевірте вибір.')+'</p>':'')+(refs.length>30?'<p role="alert" class="checkout-notice">'+loc('Review your selection before continuing.','Revisa tu selección antes de continuar.','Перевірте вибір перед продовженням.')+'</p>':'');
 const verificationHint=email?.verification_required&&!email.verified?'<p class="checkout-action-note">'+icon('info',15)+(online?loc('Confirm your email before continuing to payment.','Confirma tu correo antes de continuar al pago.','Щоб перейти до оплати, підтвердьте пошту.'):loc('Confirm your email before submitting a purchase request.','Confirma tu correo antes de enviar una solicitud.','Щоб надіслати запит, спочатку підтвердьте пошту.'))+'</p>':'';

 const reviewMarkup=reviewBlocked?'<div class="notice" role="alert"><p>'+loc('Your earlier request may already have been received. Review your purchases before sending another request.','Es posible que ya se haya recibido tu solicitud anterior. Revisa tus compras antes de volver a enviar.','Можливо, попередній запит уже отримано. Перевірте покупки перед повторним запитом.')+'</p><a class="btn btn-outline btn-small" href="#/account?tab=orders">'+loc('View purchases','Ver compras','Переглянути покупки')+'</a>'+(ordersKnown&&!matching?'<p>'+loc('No matching pending or paid request was found in this account refresh. This does not guarantee that a delayed request failed.','No se encontró una solicitud pendiente o pagada en esta consulta. Esto no garantiza que la solicitud anterior fallara.','Під час перевірки не знайдено відповідного запиту. Це не гарантує, що попередній запит не пройшов.')+'</p><button type="button" id="acknowledgeOrderReview" class="btn btn-outline btn-small">'+loc('I checked — unlock request','Ya revisé — desbloquear solicitud','Перевірено — розблокувати запит')+'</button>':'')+'</div>':'';
 const retryMarkup=!checksKnown?'<div class="notice" role="status"><p>'+loc('We could not verify checkout information. Your selection is unchanged.','No pudimos verificar la información de compra. Tu selección no ha cambiado.','Не вдалося перевірити дані покупки. Ваш вибір збережено.')+'</p><button type="button" id="retryCheckoutChecks" class="btn btn-outline btn-small">'+loc('Retry checks','Volver a comprobar','Повторити перевірку')+'</button></div>':'';
 $('#checkoutPage').innerHTML=heading+(!refs.length?'<p class="checkout-notice">'+(direct?loc('Product unavailable','Producto no disponible','Продукт недоступний'):loc('Your bag is empty.','Tu cesta está vacía.','Кошик порожній.'))+'</p><a href="#/account?tab=explore" class="btn btn-outline">'+loc('Continue shopping','Seguir comprando','До каталогу')+'</a>':'<div class="checkout-content"><div class="checkout-order-column"><section class="checkout-block checkout-items" aria-label="'+loc('Order summary','Resumen del pedido','Ваше замовлення')+'"><div class="checkout-order-head"><h2>'+loc('Your order','Tu pedido','Ваше замовлення')+'</h2><div class="checkout-order-meta"><small>'+esc(countLabel)+'</small>'+(!direct?'<button type="button" class="checkout-text-button" id="editCheckoutBag">'+loc('Edit bag','Editar cesta','Редагувати кошик')+'</button>':'')+'</div></div>'+rows+'</section><details class="checkout-promo-details"'+(promoOpen?' open':'')+'><summary><span>'+icon('tag',20)+loc('Promo code','Código promocional','Промокод')+'</span>'+icon('plus',19)+'</summary><div class="checkout-promo"><input class="field" id="checkoutPromoCode" maxlength="40" autocomplete="off" aria-label="'+loc('Promo code','Código promocional','Промокод')+'" value="'+esc(initialPromo)+'"><button type="button" class="btn btn-outline" id="applyCheckoutPromo" data-no-action-icon>'+loc('Apply','Aplicar','Застосувати')+'</button></div><p id="checkoutQuoteMessage" role="status"></p></details></div><div class="checkout-decision-column"><section class="checkout-block checkout-payment"><h2>'+loc('Payment method','Método de pago','Спосіб оплати')+'</h2>'+paymentMarkup+(!config?termsNotice:'')+verificationMarkup+retryMarkup+reviewMarkup+productNotice+'</section><section class="checkout-block checkout-summary"><dl class="checkout-totals"><div class="checkout-subtotal"><dt>'+loc('Subtotal','Subtotal','Проміжна сума')+'</dt><dd>'+totalText+'</dd></div><div id="checkoutDiscountRow" hidden><dt>'+loc('Discount','Descuento','Знижка')+'</dt><dd id="checkoutDiscount">—</dd></div><div class="checkout-total-line"><dt>'+loc('Total','Total','Разом')+'</dt><dd><span id="checkoutTotal">'+totalText+'</span><small class="checkout-currency">USD</small></dd></div></dl><p id="checkoutUAH" class="checkout-rate" aria-live="polite"></p></section><div class="checkout-purchase-footer">'+termsMarkup+verificationHint+'<button class="btn btn-red" id="continueCheckout" '+(!ready||(online&&!publishedTerms)||preserved?.termsChecked===false?'disabled':'')+'>'+icon('lock',17)+'<span id="checkoutPayLabel">'+(!checksKnown?loc('Checkout checks unavailable','No se pudo verificar la compra','Перевірки покупки недоступні'):online?loc('Continue to payment','Continuar al pago','Перейти до оплати'):loc('Request purchase','Solicitar compra','Запит на покупку'))+'</span></button>'+(online&&publishedTerms?'<p class="checkout-secure">'+icon('shield-check',16)+loc('Secure payment','Pago seguro','Безпечна оплата')+'</p>':config?.enabled===false?'<p class="checkout-secure">'+loc('No money is charged when submitting a purchase request.','No se cobra nada al enviar una solicitud de compra.','Кошти не списуються під час надсилання запиту.')+'</p>':'')+'</div></div></div>');

 translatePage($('#checkoutPage'),state.lang);
 const submit=$('#continueCheckout'),termsControl=$('#checkoutTerms'),promo=$('#checkoutPromoCode');if(termsControl)termsControl.onchange=()=>submit.disabled=!ready||!termsControl.checked;
 const acknowledge=$('#acknowledgeOrderReview');if(acknowledge)acknowledge.onclick=()=>{if(!current()||!ordersKnown||matching||!askConfirmation(t('The earlier request may still be processing. Only unlock if you have checked your purchase history. Unlock without submitting?','La solicitud anterior puede seguir procesándose. Desbloquea solo si has revisado tus compras. ¿Desbloquear sin enviar?')))return;resolveOrderReview(user,refs.map(r=>r.kind+':'+r.id));void checkoutPage(isCurrent,{promo:promo?.value||'',termsChecked:termsControl?.checked})};
 const retry=$('#retryCheckoutChecks');if(retry)retry.onclick=()=>{retry.disabled=true;void checkoutPage(isCurrent,{promo:promo?.value||'',termsChecked:termsControl?.checked})};
 const resetQuote=()=>{if(!direct)retainPromo(promo.value.trim());$('#checkoutDiscountRow').hidden=true;$('#checkoutDiscount').textContent='—';$('#checkoutTotal').textContent=totalText;$('#checkoutQuoteMessage').textContent='';showEstimate(totalKnown?total:null)};
 function showEstimate(cents){const rate=String(config?.rate_uah_per_usd||'');if(checksKnown&&config?.enabled&&/^\d+\.\d{2}$/.test(rate)&&Number.isSafeInteger(cents)){const value=Number((BigInt(cents)*BigInt(rate.replace('.',''))+50n)/100n);$('#checkoutUAH').textContent=t('Estimated payment: ','Pago estimado: ')+(value/100).toFixed(2)+' UAH';$('#checkoutPayLabel').textContent=ready&&publishedTerms?loc('Pay ','Pagar ','Сплатити ')+(value/100).toFixed(2)+' UAH':loc('Continue to payment','Continuar al pago','Перейти до оплати')}else{$('#checkoutUAH').textContent='';$('#checkoutPayLabel').textContent=!checksKnown?loc('Checkout checks unavailable','No se pudo verificar la compra','Перевірки покупки недоступні'):online?loc('Continue to payment','Continuar al pago','Перейти до оплати'):loc('Request purchase','Solicitar compra','Запит на покупку')}}
 if(!promo)return;promo.oninput=resetQuote;showEstimate(totalKnown?total:null);
 if(!checksKnown||!totalKnown){$('#applyCheckoutPromo').disabled=true;return}
 $('#applyCheckoutPromo').onclick=async ev=>{const button=ev.currentTarget,code=promo.value.trim(),revision=cartRevision;if(!code){resetQuote();return}button.disabled=true;try{const quote=await api('/discounts/quote','POST',{code,items:refs.map(r=>({kind:r.kind,id:r.id,amount:r.item?.price}))});if(!current()||revision!==cartRevision||promo.value.trim()!==code)return;if(!checkoutQuoteKnown(quote,total,code))throw checkoutQuoteUnknown();if(!direct)retainPromo(quote.code);$('#checkoutDiscountRow').hidden=!(quote.discount>0);$('#checkoutDiscount').textContent='−'+money(quote.discount);$('#checkoutTotal').textContent=money(quote.total);$('#checkoutQuoteMessage').textContent=t('Code applied','Código aplicado');showEstimate(quote.total)}catch(err){if(current()){$('#checkoutQuoteMessage').textContent=err.message;$('#checkoutDiscountRow').hidden=true;$('#checkoutDiscount').textContent='—';$('#checkoutTotal').textContent=totalText;showEstimate(totalKnown?total:null)}}finally{button.disabled=false}};
 if(promo.value.trim())$('#applyCheckoutPromo').click();
}
function showCart({removedButton=null,promoOverride=null}={}){
 closeQuickPreview();stopHoverPreviews();
 const drawer=$('#cartDrawer'),wasOpen=drawer.classList.contains('open');
 const scrollContainer=$('#cartBody');
 const priorScroll=wasOpen?scrollContainer.scrollTop:0,promo=promoOverride??(wasOpen?($('#bagPromoCode')?.value??cartUndo?.promo??checkoutPromo()):checkoutPromo());
 const promoExpanded=wasOpen?Boolean($('#bagPromoDetails')?.open||promo):Boolean(promo);
 const active=removedButton||document.activeElement,removeButtons=[...drawer.querySelectorAll('[data-remove],[data-remove-bundle]')];
 const removeIndex=wasOpen?removeButtons.indexOf(active):-1;
 const activeId=wasOpen&&drawer.contains(active)?active.id:'';
 closeShopFilters(false);setMobileMenu(false);
 const catalogUnknown=state.cart.length+state.bundleCart.length>0&&(!publicLoaded.has('lessons')||!publicLoaded.has('bundles'));
 const lessons=state.cart.map(id=>state.lessons.find(l=>l.id===id)).filter(Boolean);
 const bundles=state.bundleCart.map(id=>state.bundles.find(b=>b.id===id)).filter(Boolean);
 const total=lessons.reduce((sum,l)=>sum+l.price,0)+bundles.reduce((sum,b)=>sum+b.price,0);
 const unavailable=state.cart.length+state.bundleCart.length-lessons.length-bundles.length+lessons.filter(l=>l.playback_ready===false||l.sale_paused===1).length+bundles.filter(b=>b.lesson_ids.some(id=>!state.lessons.some(l=>Number(l.id)===Number(id)&&l.playback_ready!==false))).length;
 const itemCount=lessons.length+bundles.length;
 const {owns,ownedBundle}=cartOwnership();
 const ownershipUnknown=itemCount>0&&catalogAccessUnknown();
 const ownedItems=ownershipUnknown?0:lessons.filter(owns).length+bundles.filter(ownedBundle).length;
 const row=(item,isBundle)=>{
  const owned=!ownershipUnknown&&(isBundle?ownedBundle(item):owns(item));
  const partial=!ownershipUnknown&&isBundle&&!owned?item.lesson_ids.filter(id=>owns(state.lessons.find(l=>Number(l.id)===Number(id)))).length:0;
  const image=isBundle?bundleArtwork(item):lessonArtwork(item)?'<img data-lesson-artwork src="'+esc(lessonArtwork(item))+'" alt="" loading="lazy">':'<span aria-hidden="true">'+(isBundle?icon('book-open',18):icon('play',18))+'</span>';
  return '<article class="item-row cart-item"><a class="cart-item-cover" href="#/'+(isBundle?'bundle':'lesson')+'/'+item.id+'" aria-label="'+esc(item.title)+'">'+image+'</a><div class="cart-item-info"><strong>'+esc(item.title)+'</strong><small>'+(isBundle?t('Bundle','Paquete')+' · '+item.lesson_ids.length+' '+t('classes','clases'):t('Lesson','Clase')+' · '+durationLabel(item.duration))+'</small>'+(owned?'<small class="cart-ownership">'+t('Already accessible','Ya disponible')+'</small>':partial?'<small class="cart-ownership">'+partial+' / '+item.lesson_ids.length+' '+t('classes already accessible; full bundle price applies.','clases ya disponibles; se aplica el precio completo.')+'</small>':'')+'<strong class="cart-item-price">'+money(item.price)+'</strong></div><div class="cart-item-end"><button type="button" class="cart-remove" '+(isBundle?'data-remove-bundle':'data-remove')+'="'+item.id+'" aria-label="'+esc(t('Remove ','Eliminar ')+item.title)+'">'+icon('trash-2',18)+'</button></div></article>';
 };
 const ownedWarning=ownedItems?'<div class="cart-unavailable" role="status"><p>'+ownedItems+' '+t('items are already accessible. Remove them before purchase.','artículos ya están disponibles. Elimínalos antes de comprar.')+'</p><button type="button" class="btn btn-outline btn-small" id="cartRemoveOwned">'+t('Remove accessible items','Eliminar artículos disponibles')+'</button></div>':'';
 const undoMarkup=cartUndo?'<div class="cart-unavailable cart-undo-row" data-no-i18n><p role="status">'+t('Item removed from your bag.','Artículo eliminado de tu cesta.')+'</p><button type="button" class="btn btn-outline btn-small" id="cartUndo">'+t('Undo removal','Deshacer eliminación')+'</button></div>':'';
 const warning=unavailable&&!ownershipUnknown?'<div class="cart-unavailable" role="status"><p>'+unavailable+' '+t('items are currently unavailable. Remove them before requesting purchase.','artículos no están disponibles. Elimínalos antes de solicitar la compra.')+'</p><button type="button" class="btn btn-outline btn-small" id="cartRemoveUnavailable">'+t('Remove unavailable items','Eliminar artículos no disponibles')+'</button></div>':'';
 const ownershipWarning=ownershipUnknown?'<div class="cart-unavailable" role="status"><p>'+esc(catalogAccessMessage())+'</p><button id="cartRetryAccess" type="button" class="btn btn-outline btn-small">'+esc(state.lang==='uk'?'Перевірити доступ':t('Retry access check','Volver a comprobar el acceso'))+'</button></div>':'';
 const temporaryNote=cartTemporary?'<p class="description" role="status" data-temporary-bag>'+publicLoc('Your latest bag changes may not be saved after you reload this page.','Los últimos cambios de la cesta pueden perderse si recargas esta página.','Останні зміни в кошику можуть не зберегтися після оновлення сторінки.')+'</p>':'';
 $('#cartBody').innerHTML=temporaryNote+'<div class="cart-items">'+(itemCount?lessons.map(l=>row(l,false)).join('')+bundles.map(b=>row(b,true)).join(''):'<div class="cart-empty"><span class="cart-empty-icon" aria-hidden="true">'+icon('shopping-bag',24)+'</span><h3>'+t('Your bag is empty.','Tu cesta está vacía.')+'</h3><a class="btn btn-red" href="'+esc(state.user?.role==='student'?'#/account?tab=explore':catalogKey()||'#/shop')+'" id="cartExplore">'+t('Explore classes','Explorar clases')+'</a></div>')+warning+ownedWarning+ownershipWarning+undoMarkup+'</div>'+(itemCount?'<div class="cart-summary"><details id="bagPromoDetails" class="cart-promo" '+(promoExpanded?'open':'')+'><summary id="bagPromoToggle">'+icon('tag',18)+'<span>'+t('Promo code (optional)','Código promocional (opcional)')+'</span>'+icon('chevron-down',16)+'</summary><input class="field" id="bagPromoCode" aria-label="'+esc(t('Promo code (optional)','Código promocional (opcional)'))+'" placeholder="'+esc(t('Promo code','Código promocional'))+'" maxlength="40" autocomplete="off"></details><div class="cart-subtotal"><span>'+t('Total:','Total:')+' · USD</span><strong>'+money(total)+'</strong></div><button class="btn btn-red" id="requestCart" '+(unavailable||ownedItems||ownershipUnknown||itemCount>30?'disabled':'')+ '>'+t('Checkout','Finalizar compra')+'</button><button type="button" class="btn cart-continue-link" id="cartContinueShopping">'+t('Continue shopping','Seguir comprando')+'</button></div>':'');if(catalogUnknown)$('#cartBody').innerHTML='<div class="cart-unavailable" role="status"><p>'+t('Your saved bag is safe. We could not load the catalog. Try again before changing or checking out.','Tu cesta guardada está a salvo. No pudimos cargar el catálogo. Reintenta antes de cambiarla o finalizar la compra.')+'</p><button type="button" class="btn btn-outline btn-small" id="cartRetryCatalog">'+t('Try again','Reintentar')+'</button></div>';translatePage($('#cartDrawer'),state.lang);
 if(!wasOpen)cartPreviousFocus=document.activeElement;
 if($('#bagPromoCode')){$('#bagPromoCode').value=promo;$('#bagPromoCode').oninput=ev=>retainPromo(ev.target.value.trim())}
 drawer.inert=false;drawer.classList.add('open');document.body.classList.add('cart-open');
 for(const el of [$('.header'),app,$('.site-footer')])if(el)el.inert=true;
 $('#shade').hidden=false;$('#cartBtn').setAttribute('aria-expanded','true');
 const nextButtons=[...drawer.querySelectorAll('[data-remove],[data-remove-bundle]')];
 const nextFocus=wasOpen?(removeIndex>=0?nextButtons[Math.min(removeIndex,nextButtons.length-1)]:activeId?document.getElementById(activeId):null):null;
 (nextFocus&&!nextFocus.disabled?nextFocus:removedButton&&$('#cartUndo')?$('#cartUndo'):$('#closeCart')).focus({preventScroll:true});
 scrollContainer.scrollTop=priorScroll;
 const focused=document.activeElement;
 if(focused&&scrollContainer.contains(focused)){
  const bounds=scrollContainer.getBoundingClientRect(),target=focused.getBoundingClientRect();
  if(target.top<bounds.top)scrollContainer.scrollTop-=bounds.top-target.top;
  else if(target.bottom>bounds.bottom)scrollContainer.scrollTop+=target.bottom-bounds.bottom;
 }
}
function focusHomeProgramDestination(){
 if(pendingHomeProgramDestination!==location.hash)return;
 pendingHomeProgramDestination=null;
 const target=app.querySelector('.single-program-offer>summary')||app.querySelector('h1');
 if(!target)return;
 if(target.tagName!=='SUMMARY')target.tabIndex=-1;
 target.focus({preventScroll:true});
 const bounds=target.getBoundingClientRect();
 const headerBottom=$('.shared-header')?.getBoundingClientRect().bottom||0;
 if(bounds.top<headerBottom||bounds.bottom>window.innerHeight)target.scrollIntoView({block:'center',behavior:'instant'});
}
function focusCatalogFromBag(){
 if(!pendingCartCatalogFocus)return;
 pendingCartCatalogFocus=false;
 const heading=app.querySelector('h1');
 if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
}
function closeCart(restoreFocus=true){const drawer=$('#cartDrawer'),wasOpen=drawer.classList.contains('open');$('#shade').hidden=true;drawer.classList.remove('open');drawer.inert=true;document.body.classList.remove('cart-open');if(wasOpen)for(const el of [$('.header'),app,$('.site-footer')])if(el)el.inert=false;$('#cartBtn').setAttribute('aria-expanded','false');if(wasOpen&&restoreFocus){const target=cartPreviousFocus?.isConnected?cartPreviousFocus:$('#cartBtn');target?.focus()}cartPreviousFocus=null;cartUndo=null;if(wasOpen&&restoreFocus&&checkoutActive()&&state.checkoutRenderedRevision!==cartRevision)void checkoutPage(()=>true,directCheckout()?null:{promo:checkoutPromo()})}
function closeShopFilters(restoreFocus=true){
 const panel=$('#shopFilterPanel'),shade=$('#shopFilterShade'),toggle=$('#shopFiltersToggle');
 if(!panel?.classList.contains('is-open'))return;
 panel.classList.remove('is-open');panel.hidden=true;panel.inert=true;panel.removeAttribute('aria-modal');panel.removeAttribute('role');if(shade)shade.hidden=true;toggle?.setAttribute('aria-expanded','false');document.body.classList.remove('shop-filters-open');
 for(const el of [$('.header'),$('.site-footer'),$('.shop-heading'),$('.shop-catalog'),$('.skip-link'),$('#toast')])if(el)el.inert=false;
 if(restoreFocus)(toggle&&!toggle.hidden?toggle:$('#shopSearch'))?.focus({preventScroll:true});
}
// A bag label is an action, not an entitlement. Keep duplicate cards in sync
// without rerendering the page or moving keyboard focus.
function syncBagButtons(){
 for(const button of app.querySelectorAll('button[data-cart],button[data-cart-bundle]')){
  const bundle=button.hasAttribute('data-cart-bundle'),id=Number(bundle?button.dataset.cartBundle:button.dataset.cart);
  const direct=bundle?state.bundleCart.includes(id):state.cart.includes(id);
  const included=!bundle&&!direct&&state.bundleCart.some(bid=>state.bundles.find(b=>b.id===bid)?.lesson_ids.includes(id));
  if(button.classList.contains('public-catalog-action')){const added=direct||included,actionLabel=state.lang==='uk'?(added?'У кошику · Переглянути кошик':'Додати в кошик'):(added?t('In bag · View bag','En la cesta · Ver cesta'):t('Add to bag','Añadir a la cesta')),label=actionLabel+(button.dataset.catalogTitle?': '+button.dataset.catalogTitle:'');button.innerHTML=icon(added?'check':'shopping-bag',19)+(button.closest('[data-shop-card]')?'<span class="public-catalog-action-label">'+(added?publicLoc('In bag','En cesta','У кошику'):publicLoc('Add','Añadir','Додати'))+'</span>':'');button.setAttribute('aria-label',label);button.title=label;button.setAttribute('aria-pressed',String(added));continue}
  if(!button.hasAttribute('data-bag-original-label'))button.dataset.bagOriginalLabel=button.textContent;
  const label=direct?t('In bag · View bag','En la cesta · Ver cesta'):included?t('In bundle · View bag','En paquete · Ver cesta'):button.dataset.bagOriginalLabel;
  if(button.textContent!==label)button.textContent=label;
 }
}
function updateCart(){
 cartRevision++;
 const savedLessons=writeUi(uiLocal,'legwork_cart',JSON.stringify(state.cart)),savedBundles=writeUi(uiLocal,'legwork_bundle_cart',JSON.stringify(state.bundleCart));
 cartTemporary=!savedLessons||!savedBundles;syncHeader();syncBagButtons();
}
const publicOptionalLoads={};
function invalidateMentorshipOffers(){delete publicOptionalLoads.mentorship;state.mentorshipOffers=[]}
async function loadOptionalPublic(key){
 const cached=publicOptionalLoads[key];
 if(cached)return cached;
 const promise=(key==='mentorship'?api('/mentorship/offers'):api('/email/config')).then(data=>{
  if(key==='mentorship'){
   if(publicOptionalLoads.mentorship!==promise)return publicOptionalLoads.mentorship||false;
   if(!Array.isArray(data?.offers))throw Error('Incomplete mentorship offers');
   state.mentorshipOffers=data.offers;
  }
  else {state.registrationOpen=typeof data?.registration_open==='boolean'?data.registration_open:null;state.emailDelivery=typeof data?.enabled==='boolean'?data.enabled:null;state.emailVerificationRequired=typeof data?.verification_required==='boolean'?data.verification_required:null;if([state.registrationOpen,state.emailDelivery,state.emailVerificationRequired].includes(null))throw Error('Incomplete email configuration');}
  return true;
 }).catch(()=>{if(key==='mentorship'&&publicOptionalLoads.mentorship!==promise)return publicOptionalLoads.mentorship||false;state.serviceIssue=true;delete publicOptionalLoads[key];return false;});
 publicOptionalLoads[key]=promise;
 return promise;
}
let navigationSequence=0;
const publicLoaded=new Set(),publicPending=new Map();
let bundlePublicRevision=0;
function invalidatePublicBundles(){bundlePublicRevision++;publicLoaded.delete('bundles');publicPending.delete('bundles');state.bundles=[]}
const publicKeys=['courses','lessons','bundles','content','media'];
const publicDataReady=()=>publicKeys.every(key=>publicLoaded.has(key));
function knownEmptyCourseBag(){
 if(state.cart.length+state.bundleCart.length>0||purchaseReturnValid(loginDestination?.hash))return false;
 // Unknown/unreadable or nonempty persisted bag is not a confirmed empty bag.
 try{return ['legwork_cart','legwork_bundle_cart'].every(key=>{const raw=uiLocal.getItem(key);if(raw===null)return true;const ids=JSON.parse(raw);return Array.isArray(ids)&&ids.length===0})}catch{return false}
}
const routePublicKeys=route=>{const keys=publicRouteKeys(route,{hasCart:state.cart.length+state.bundleCart.length>0||purchaseReturnValid(loginDestination?.hash),confirmedGuest:isPublicCourseRoute(route)&&confirmedAnonymous&&!state.user&&knownEmptyCourseBag()});if(/^policy\//.test(route)&&!keys.includes('media'))keys.push('media');return keys.filter(key=>!/^lesson\/\d+$/.test(route)||key!=='bundles')};
function loadPublicKey(key){
 if(publicLoaded.has(key))return Promise.resolve(true);
 if(publicPending.has(key))return publicPending.get(key);
 const bundleRevision=bundlePublicRevision;
 const retired=()=>key==='bundles'&&(bundleRevision!==bundlePublicRevision||publicPending.get(key)!==request);
 const request=api('/'+key).then(data=>{
  if(retired())return loadPublicKey('bundles');
  if(['courses','lessons','bundles'].includes(key)){
   if(!Array.isArray(data?.[key]))throw Error('Invalid catalog response');
   // A broken course record is not an authoritative empty or unpublished list.
   if(key==='courses'&&data.courses.some(c=>!c||!Number.isSafeInteger(c.id)||c.id<=0||typeof c.slug!=='string'||!c.slug.trim()||typeof c.title!=='string'||!c.title.trim()))throw Error('Invalid course response');
   state[key]=data[key];
  }else if(key==='content'){
   if(!data?.pages||typeof data.pages!=='object')throw Error('Invalid content response');
   state.content=data.pages;state.documents=data.documents||{};
  }else{
   if(!data?.assets||typeof data.assets!=='object')throw Error('Invalid media response');
   state.media=data.assets;
  }
  if(key==='courses')state.courseServiceIssue=false;publicLoaded.add(key);return true;
 }).catch(()=>{if(retired())return loadPublicKey('bundles');if(key==='content'&&!state.content)state.content=EDITORIAL_DEFAULTS;if(key==='courses')state.courseServiceIssue=true;else state.serviceIssue=true;return false;}).finally(()=>{if(key!=='bundles'||publicPending.get(key)===request)publicPending.delete(key)});
 publicPending.set(key,request);return request;
}
async function ensurePublicData(route=null,{identityReady=null}={}){
 const keys=route===null?publicKeys:routePublicKeys(route);
 if(/^lesson\/\d+$/.test(route))void loadPublicKey('bundles');
 // On a direct course link we can start the four required reads in parallel
 // with /me, and decide whether bundles are essential once identity is known.
 // Signed-in, unknown identity and any unconfirmed/nonempty bag still await it.
 const deferBundle=identityReady&&keys.includes('bundles')&&isPublicCourseRoute(route)&&!state.user&&knownEmptyCourseBag();
 const reads=keys.filter(key=>!deferBundle||key!=='bundles').map(loadPublicKey);
 if(deferBundle)reads.push(identityReady.then(()=>routePublicKeys(route).includes('bundles')?loadPublicKey('bundles'):true));
 await Promise.all(reads);
 const required=deferBundle?routePublicKeys(route):keys;
 if(required.includes('lessons')&&required.includes('bundles'))state.catalogFailed=!publicLoaded.has('lessons')||!publicLoaded.has('bundles');
}
async function navigate({publicAttempted=null,courseAccessSnapshot=null}={}){const navigation=++navigationSequence,expectedHash=location.hash,expectedUser=state.user;if(pendingHomeProgramDestination!==expectedHash)pendingHomeProgramDestination=null;const currentNavigation=()=>navigation===navigationSequence&&location.hash===expectedHash&&state.user===expectedUser;releaseAdminLessonPreviews();closeCart(false);closeShopFilters(false);setMobileMenu(false);window.scrollTo({top:0,left:0,behavior:'instant'});const route=currentRoute().split('?')[0];if(route!=='shop')pendingCartCatalogFocus=false;if(!state.catalogReady){renderPageLoading(route);return}
 if(selectedCoursePlan){
  if(expectedHash!==selectedCoursePlan.hash||expectedUser?.role!=='student')selectedCoursePlan=null;
  else{renderPageLoading(route);const outcome=await refreshCurrentCourseOffers(currentNavigation);if(!currentNavigation()||outcome==='stale')return;
   if(outcome!=='ready'){selectedCoursePlan=null;showCourseOfferUnavailable();return}
   if(!resolveCoursePlan({hash:expectedHash,plan:selectedCoursePlan}))selectedCoursePlan=null;
  }
 }
 if(publicAttempted!==route&&!(expectedUser&&route.startsWith('study/'))&&routePublicKeys(route).some(key=>!publicLoaded.has(key))){renderPageLoading(route);await ensurePublicData(route);if(!currentNavigation())return}if((route==='courses'||route==='course'||route.startsWith('course#')||route.startsWith('course/'))&&!publicLoaded.has('courses')){renderCourseReadUnavailable();return}if((/^lesson\/\d+$/.test(route)&&!publicLoaded.has('lessons'))||(/^(?:shop|bundle\/\d+)$/.test(route)&&(!publicLoaded.has('lessons')||!publicLoaded.has('bundles')))){renderCatalogUnavailable();if(route==='shop')focusCatalogFromBag();return}clearTimeout(catalogScrollTimer);const key=catalogKey();const saved=validCatalogView(pendingCatalogReturn?.hash===key?pendingCatalogReturn:history.state?.legworkCatalog);pendingCatalogReturn=null;const isDetail=/^(lesson|bundle)\/\d+$/.test(route);const previousOrigin=history.state?.legworkCatalogOrigin;catalogOrigin=isDetail?validCatalogView(pendingCatalogOrigin?.target===expectedHash?pendingCatalogOrigin.view:previousOrigin?.target===expectedHash?previousOrigin.view:null):null;pendingCatalogOrigin=null;if(catalogOrigin){try{history.replaceState({...history.state,legworkCatalogOrigin:{target:expectedHash,view:catalogOrigin}},'')}catch{}}try{const courseDetail=isPublicCourseRoute(route)&&route!=='courses';if(route==='shop'||isDetail||courseDetail){if(expectedUser&&expectedUser.role!=='admin')renderPageLoading(route);const reuse=courseDetail&&courseAccessSnapshot?.user===expectedUser&&courseAccessSnapshot.hash===expectedHash&&courseAccessSnapshot.access===state.catalogAccess;if(!reuse)await loadCatalogAccess(expectedUser,currentNavigation);if(!currentNavigation())return}else state.catalogAccess=null;if(route==='')home();else if(route==='about')aboutPage();else if(route==='course'||route.startsWith('course#')||route.split('#')[0]==='course/legwork-lab')course();else if(route==='courses'){if(state.courses.length===1){location.replace('#/'+courseEntryRoute());return}courseDirectory();}else if(route.startsWith('course/'))dynamicCourse(route.split('#')[0]);else if(route==='shop'){const url=new URLSearchParams(expectedHash.split('?')[1]||''),lockedId=Number(url.get('lesson'));if(Number.isSafeInteger(lockedId)&&lockedId>0){location.replace('#/lesson/'+lockedId);return}if(url.get('program')==='1'&&url.size===1&&state.courses.length===1){location.replace('#/'+courseRoute(state.courses[0])+'#prices');return}shop();if(saved?.hash===key)window.scrollTo({top:saved.y,behavior:'instant'});saveCatalogPosition();if(returnToBag){returnToBag=false;showCart()}else focusCatalogFromBag()}else if(route.startsWith('lesson/'))lessonLanding(route);else if(route.startsWith('bundle/'))bundlePage(route);else if(route.startsWith('policy/'))policyPage(route.split('/')[1]);else if(route.startsWith('verify-certificate/')){renderPageLoading(route);await verifyCertificateView(route.split('/')[1],{api,layout,isCurrent:currentNavigation})}else if(route==='checkout'){await checkoutPage(currentNavigation)}else if(route.startsWith('payment/')){if(!state.user){loginDestination={hash:'#/payment/'+Number(route.split('/')[1])};authPage(false)}else{renderPageLoading(route);await renderPaymentStatus(Number(route.split('/')[1]),{api,layout,notice,t,schoolLinks:schoolPublicLinks,isCurrent:currentNavigation})}}else if(route.startsWith('study/')){const studyId=Number(route.split('/')[1]),studyItem=state.lessons.find(l=>Number(l.id)===studyId);if(!state.user&&studyItem&&!studyItem.free){redirectLockedLesson(studyId)}else if(!state.user){loginDestination={hash:'#/study/'+studyId};rememberLoginReturn(loginDestination.hash);location.replace('#/register')}else{renderPageLoading(route);await renderStudy(Number(route.split('/')[1]),{api,layout,notice,lang:state.lang,practice:practice(),teacherPortrait:state.media?.mentorship_portrait?.url||'',isCurrent:currentNavigation})}}else if(route.startsWith('mentorship')){const hash=location.hash;renderPageLoading(route);await loadOptionalPublic('mentorship');if(currentNavigation()&&location.hash===hash)mentorship();}else if(route==='forgot-password'){const hash=location.hash;renderPageLoading(route);await loadOptionalPublic('registration');if(location.hash===hash)forgotPasswordPage();}else if(route.startsWith('reset-password/'))resetPasswordPage(route.split('/')[1]);else if(route.startsWith('verify-email/'))await verifyEmailPage(route.split('/')[1],currentNavigation);else if(route.startsWith('unsubscribe/'))unsubscribePage(route.split('/')[1]);else if(route==='login')authPage();else if(route==='register'){const hash=location.hash;renderPageLoading(route);await loadOptionalPublic('registration');if(location.hash===hash)authPage(true);}else if(studioRoute('#/'+route))await openAdminWorkspace(studioRoute('#/'+route));else if(route==='account'){const tab=new URLSearchParams(location.hash.split('?')[1]||'').get('tab');if(['overview','lessons','explore','homework','reviews','achievements','orders','profile','staff'].includes(tab))state.tab=tab;else if(state.tab==='admin')state.tab='overview';await account()}else home();if(selectedCoursePlan&&(route.startsWith('course')||route==='shop')){
 const selection=selectedCoursePlan;selectedCoursePlan=null;
 const chosen=app.querySelector('[data-order="course"][data-id="'+selection.id+'"][data-plan="'+selection.plan+'"]');
 if(chosen){chosen.closest('.price-card,.single-program-plan')?.classList.add('is-resumed-plan');chosen.scrollIntoView({block:'nearest',behavior:'auto'});chosen.focus({preventScroll:true});notice(t('Your selected plan is ready. Confirm it to send a purchase request.','Tu plan está seleccionado. Confírmalo para enviar una solicitud de compra.'))}
 }
 if(currentNavigation())focusHomeProgramDestination();
 if(/#(?:prices|request)$/.test(expectedHash))setTimeout(()=>{if(currentNavigation())scrollPublicSection(expectedHash)},50)}catch(e){if(currentNavigation()){if(route.startsWith('study/')&&e.status===403&&!publicDataReady()){await ensurePublicData();if(!currentNavigation())return}if(route.startsWith('study/')&&e.status===403&&state.lessons.some(l=>Number(l.id)===Number(route.split('/')[1])&&!l.free)){const id=Number(route.split('/')[1]);redirectLockedLesson(id);}else layout(publicState(t('Unable to load','No se pudo cargar'),e.status>=400&&e.status<500?e.message:t('The service is temporarily unavailable. Try again.','El servicio no está disponible temporalmente. Inténtalo de nuevo.'),'<button type="button" class="btn btn-outline" data-route-retry>'+t('Try again','Reintentar')+'</button> '+btn(t('View website','Ver sitio web'),'','btn-outline'),true));}}}
async function init(){
 state.catalogReady=false;state.catalogFailed=false;publicLoaded.clear();state.serviceIssue=false;state.courseServiceIssue=false;confirmedAnonymous=false;
 const spanishPath=/^\/es(?:\/|$)/.test(location.pathname);
 if(!location.hash.startsWith('#/')){
  state.lang=spanishPath?'es':'en';
  if(spanishPath||storedLanguage!==null)writeUi(uiLocal,'legwork_lang',state.lang);
 }else if(!localeBootstrapped&&!supportsLanguage(storedLanguage)&&spanishPath){
  state.lang='es';writeUi(uiLocal,'legwork_lang','es');
 }
 localeBootstrapped=true;
 const requestedLanguage=state.lang;
 // The static skeleton covers slow language loads. Start public data and identity
 // concurrently; never render an interactive page with a half-loaded dictionary.
 let localeFailed=false;
 const localeReady=loadLanguage(requestedLanguage).catch(()=>{state.lang='en';localeFailed=true}).then(()=>renderPageLoading());
 // A direct classroom link needs identity and the selected lesson, not the
 // entire storefront, editorial documents, or media catalog.
 const initialRoute=currentRoute().split('?')[0],directStudy=initialRoute.startsWith('study/');
 const identityReady=(async()=>{
  try{const identity=await api('/me');state.user=identity?.user||null;state.features=identity?.features||{};confirmedAnonymous=identity?.user===null}
  catch{state.user=null;state.features={};state.serviceIssue=true;confirmedAnonymous=false}
 })();
 const publicLoad=directStudy?null:ensurePublicData(initialRoute,{identityReady});
 await Promise.all([localeReady,publicLoad,identityReady]);
 state.catalogReady=true;
 await navigate({publicAttempted:publicLoad?initialRoute:null});
 if(localeFailed)notice(languageLoadError(requestedLanguage));
}
const formData=form=>Object.fromEntries(new FormData(form));
function adminLessonBulkMarkup(){
 const fields=[['category',t('Category','Categoría'),50],['kind',t('Type','Tipo'),50],['level',t('Level','Nivel'),50],['equipment',t('Equipment','Equipo'),50],['teacher',t('Teacher','Docente'),100],['focus',t('Training focus','Enfoque'),80],['tags',t('Tags','Etiquetas'),280]];
 return '<section class="admin-bulk-panel" aria-labelledby="adminBulkHeading"><div class="admin-bulk-heading"><h4 id="adminBulkHeading">'+t('Bulk edit lessons','Editar varias clases')+'</h4><span id="adminBulkCount" role="status">'+t('0 selected','0 seleccionadas')+'</span></div><p class="description">'+t('Select up to 50 visible lessons. Empty fields stay unchanged. Save any individual lesson edits first.','Selecciona hasta 50 clases visibles. Los campos vacíos no cambian. Guarda primero los cambios individuales.')+'</p><div class="admin-bulk-actions"><button type="button" class="btn btn-outline btn-small" id="adminBulkSelect">'+t('Select visible (max. 50)','Seleccionar visibles (máx. 50)')+'</button><button type="button" class="btn btn-outline btn-small" id="adminBulkClear">'+t('Clear selection','Borrar selección')+'</button></div><form class="form admin-bulk-form" id="adminLessonBulkForm"><div class="admin-bulk-fields">'+fields.map(([name,label,max])=>'<label>'+label+'<input class="field" name="'+name+'" maxlength="'+max+'" placeholder="'+t('Keep unchanged','Sin cambios')+'"></label>').join('')+'<label>'+t('Price · USD cents','Precio · centavos USD')+'<input class="field" type="number" name="price" min="0" max="100000000" step="1" placeholder="'+t('Keep unchanged','Sin cambios')+'"></label></div><label class="admin-bulk-publish"><input type="checkbox" name="publish"> '+t('Publish selected drafts with saved video and cover','Publicar borradores seleccionados con vídeo y portada guardados')+'</label><button class="btn btn-dark" type="submit" disabled>'+t('Apply to selected lessons','Aplicar a clases seleccionadas')+'</button></form></section>';
}
function bulkLessonChecks(visibleOnly=false){
 return [...document.querySelectorAll('#adminLessonList .admin-bulk-lesson-check')].filter(input=>!visibleOnly||!input.closest('.admin-edit-lesson')?.hidden);
}
function updateAdminBulkSelection(){
 const visible=bulkLessonChecks(true),selected=visible.filter(input=>input.checked);
 const count=$('#adminBulkCount'),submit=$('#adminLessonBulkForm button[type="submit"]');
 if(count)count.textContent=selected.length+' / 50 '+t('selected','seleccionadas');
 if(submit)submit.disabled=selected.length===0;
 const select=$('#adminBulkSelect'),clear=$('#adminBulkClear');
 if(select)select.disabled=!visible.length||selected.length===Math.min(visible.length,50);
 if(clear)clear.disabled=!selected.length;
}
function updateAdminLessonFilter(){
 const search=($('#adminLessonSearch')?.value||'').trim().toLowerCase();
 const status=$('#adminLessonStatus')?.value||'all',course=$('#adminLessonCourse')?.value||'all';
 const cards=[...document.querySelectorAll('#adminLessonList .admin-edit-lesson')];
 let shown=0;
 for(const card of cards){
  const hasVideo=card.dataset.hasVideo==='1',hasCover=card.dataset.hasCover==='1';
  const matches=(course==='all'||card.closest('[data-admin-course-group]')?.dataset.adminCourseGroup===course)&&(!search||search.split(/\s+/).every(word=>(card.dataset.search||'').includes(word)))&&(
   status==='all'||(status==='draft'&&card.dataset.published==='0')||(status==='published'&&card.dataset.published==='1')||(status==='missing-video'&&!hasVideo)||
   (status==='missing-cover'&&!hasCover)||(status==='complete'&&hasVideo&&hasCover)
  );
  card.hidden=!matches;
  if(!matches){const input=card.querySelector('.admin-bulk-lesson-check');if(input)input.checked=false;}
  if(matches)shown++;
 }
 document.querySelectorAll('#adminLessonList .admin-course-group').forEach(group=>{
  group.hidden=![...group.querySelectorAll('.admin-edit-lesson')].some(card=>!card.hidden);
 });
 const noResults=$('#adminLessonNoResults');
 if(noResults){
  noResults.hidden=shown>0;
  const filtered=Boolean(search||status!=='all'||course!=='all'),hasProgram=Boolean(state.admin?.courses?.length);
  noResults.querySelector('p').textContent=!cards.length?(hasProgram?(state.lang==='uk'?'Уроків ще немає. Додайте перший урок.':t('No lessons yet. Add your first lesson.','Todavía no hay clases. Añade la primera clase.')):(state.lang==='uk'?'Створіть програму, щоб додати уроки.':t('Create a program before adding lessons.','Crea un programa antes de añadir clases.'))):(state.lang==='uk'?'Уроків не знайдено':t('No lessons found','No se encontraron clases'));
  noResults.querySelector('button').hidden=!cards.length||!filtered;
 }
 const label=$('#adminLessonCount');
 if(label)label.textContent=state.lang==='uk'?'Уроків: '+shown+' із '+cards.length:t('Showing ','Mostrando ')+shown+t(' of ',' de ')+cards.length;
 updateAdminBulkSelection();
}

// Reloading a large admin workspace must not lose the exact lesson being edited.
function captureAdminEditorContext(form){
 return {
  workspace:$('#adminMount')?._courseWorkspaceContext?.()||null,
  id:form.closest('details')?.id||'',
  isLesson:!!form.dataset.lessonFull,
  search:$('#adminLessonSearch')?.value||'',
  status:$('#adminLessonStatus')?.value||'all',course:$('#adminLessonCourse')?.value||'all'
 };
}
async function refreshAdminEditor(context){
 if(await adminPanel()===false)return;
 if(context.workspace){const root=$('#adminMount');await root?._activateStudio('courses');root?._openCourseWorkspace?.(context.workspace.id,context.workspace.tab,context.workspace.lessonId);return}
 if(context.isLesson){
  const search=$('#adminLessonSearch'),status=$('#adminLessonStatus');
  if(search)search.value=context.search;
  if(status)status.value=context.status;
  const course=$('#adminLessonCourse');if(course)course.value=context.course||'all';
  updateAdminLessonFilter();
 }
 const detail=context.id?document.getElementById(context.id):null;
 if(!detail)return;
 const studio=detail.closest('.admin-studio-group'),mount=$('#adminMount');if(studio&&mount?.dataset.activeGroup!=='all')mount?._activateStudio(studio.id.replace('studio-',''));
 if(detail.hidden){
  // A saved video/cover may no longer belong to "missing" results.
  const search=$('#adminLessonSearch'),status=$('#adminLessonStatus');
  if(search)search.value='';
  if(status)status.value='all';
  if($('#adminLessonCourse'))$('#adminLessonCourse').value='all';
  updateAdminLessonFilter();
 }
 detail.open=true;
 updateAdminLessonPreview(detail.querySelector('form[data-lesson-preview]'));
 const summary=detail.querySelector('summary');
 summary?.scrollIntoView({block:'center',behavior:'auto'});
 summary?.focus({preventScroll:true});
}
async function action(e){const target=e.target,form=target.closest('form'),button=target.closest('button,a');try{
 if(target.id==='shopFilterShade'){closeShopFilters();return}
 if(button?.id==='quickAddLesson'){openQuickLesson();return}
 if(button?.closest('#quickLessonDialog'))return;
 if(button?.dataset.mentorEntry&&e.type==='click'&&!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0){e.preventDefault();const pack=button.dataset.mentorEntry;if(!['Basic','Deep'].includes(pack))return;const hash='#/account?tab=reviews&package='+pack;if(state.user?.role==='student')location.hash=hash;else if(state.user?.role==='admin')location.hash='#/account?preview=student&tab=reviews';else beginLogin({hash},true);return}
 if(button?.dataset.catalogPurchase&&e.type==='click'&&!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0){e.preventDefault();openStudentPurchase(button.dataset.catalogPurchase,button);return}
if(form&&e.type==='submit'){e.preventDefault();const data=formData(form);
if(form.id==='catalogFinder'){
 const params=new URLSearchParams(location.hash.split('?')[1]||'');
 for(const key of ['focus','level','equipment','duration']){const value=String(data[key]||'');if(value)params.set(key,value);else params.delete(key)}
 refreshShopFilter(params,form.querySelector('button[type="submit"]'));return
}
else if(form.id==='forgotPasswordForm'){
 if(form.dataset.sending==='true'||state.emailDelivery!==true)return;
 const submit=form.querySelector('button[type=submit]'),error=form.querySelector('.auth-form-error'),status=form.querySelector('.auth-recovery-status');
 form.dataset.sending='true';submit.disabled=true;submit.setAttribute('aria-busy','true');error.hidden=true;status.hidden=true;
 try{const response=await authApi('/auth/forgot-password',{email:data.email,language:editorialLang()});if(response?.ok!==true)throw Error(t('The reset request could not be confirmed. Check your email before trying again.','No se pudo confirmar la solicitud. Revisa tu correo antes de volver a intentarlo.'));if(form.isConnected){status.textContent=response.message||t('If an account exists, check your email for a reset link.','Si existe una cuenta, revisa tu correo para obtener el enlace.');status.hidden=false;form.reset()}}
 catch(e){error.textContent=e.message;error.hidden=false}
 finally{delete form.dataset.sending;submit.disabled=false;submit.removeAttribute('aria-busy')}return
}
else if(form.id==='resetPasswordForm'){
 if(form.dataset.sending==='true')return;
 const submit=form.querySelector('button[type=submit]'),error=form.querySelector('.auth-form-error');error.hidden=true;
 if(data.password!==data.confirm_password){error.textContent=t('Passwords do not match','Las contraseñas no coinciden');error.hidden=false;form.elements.confirm_password.focus();return}
 const expectedHash=location.hash,expectedUser=state.user,token=expectedHash.split('/').pop();
 form.dataset.sending='true';submit.disabled=true;submit.setAttribute('aria-busy','true');
 try{const response=await authApi('/auth/reset-password',{token,password:data.password});if(location.hash!==expectedHash||state.user!==expectedUser||!form.isConnected)return;if(response?.ok!==true||typeof response.message!=='string')throw Error(t('The password change could not be confirmed. Try signing in before resetting again.','No se pudo confirmar el cambio. Intenta iniciar sesión antes de restablecer otra vez.'));clearAccountState();location.hash='#/login';await navigate();notice(response.message)}
 catch(e){error.textContent=e.message;error.hidden=false}
 finally{delete form.dataset.sending;submit.disabled=false;submit.removeAttribute('aria-busy')}return
}
else if(form.id==='authForm'){if(form.dataset.sending==='true'||(data.mode==='register'&&state.registrationOpen!==true))return;const submit=form.querySelector('button[type=submit]'),error=form.querySelector('.auth-form-error');form.dataset.sending='true';submit.disabled=true;submit.setAttribute('aria-busy','true');error.hidden=true;const authHash=location.hash,authUser=state.user;let r;try{r=await authApi('/auth/'+data.mode,{...data,language:editorialLang()});}catch(e){if(form.isConnected){error.textContent=e.message;error.hidden=false;if(/authenticator|recovery code|two.factor|2fa|autenticador|autenticaci[oó]n|автентифікац|код відновлення/i.test(e.rawMessage||e.message))form.querySelector('.auth-otp-disclosure')?.setAttribute('open','');error.scrollIntoView({block:'nearest'});notice(e.message,'error')}return}finally{delete form.dataset.sending;submit.disabled=false;submit.removeAttribute('aria-busy')}if(!r?.user||!Number.isSafeInteger(r.user.id)||!['student','admin'].includes(r.user.role)){if(form.isConnected){error.textContent=t('The sign-in response was incomplete. Try again.','La respuesta de inicio de sesión está incompleta. Inténtalo de nuevo.');error.hidden=false}return}if(state.user!==authUser)return;const stayed=location.hash===authHash&&form.isConnected;clearAccountState();state.user=r.user;rememberLoginReturn(null);if(!stayed){loginDestination=null;mentorshipDraft=null;selectedCoursePlan=null;removeUi(uiSession,'legwork_return_to_bag');await navigate();return}if(r.user?.role==='admin'){const requested=loginDestination?.hash||'',studentTarget=/^#\/account\?tab=(overview|lessons|explore|homework|reviews|achievements|orders|profile)$/.exec(requested);const destination=studioRoute(requested)?requested:studentTarget?'#/account?preview=student&tab='+studentTarget[1]:'#/admin/overview';loginDestination=null;mentorshipDraft=null;selectedCoursePlan=null;removeUi(uiSession,'legwork_return_to_bag');if(location.hash===destination)await navigate();else location.hash=destination;return}if(loginDestination){const destination=loginDestination;loginDestination=null;if(data.mode==='register'&&state.emailVerificationRequired===true&&purchaseReturnValid(destination.hash))saveVerificationReturn(state.user,destination.hash);if(destination.plan&&validCoursePlan({...destination.plan,hash:destination.hash}))selectedCoursePlan={...destination.plan,hash:destination.hash};if(location.hash===destination.hash)await navigate();else location.hash=destination.hash;return}if(mentorshipDraft){location.hash='#/mentorship#request';return}if(readUi(uiSession,'legwork_return_to_bag')==='1'){removeUi(uiSession,'legwork_return_to_bag');location.hash='#/shop';returnToBag=true;return}if(location.hash==='#/account')await navigate();else location.hash='#/account'}
else if(form.id==='studentMentorshipForm'){
 if(!state.user||state.user.role!=='student'||form.dataset.sending==='true'||form.dataset.resultUncertain==='true')return;
 const field=form.elements.video_url,errorNode=form.querySelector('#mentorFormError'),showError=message=>{if(errorNode){errorNode.textContent=message;errorNode.hidden=false}};
 if(errorNode){errorNode.textContent='';errorNode.hidden=true}field.removeAttribute('aria-invalid');
 try{const u=new URL(data.video_url);if(u.protocol!=='https:'||u.username||u.password)throw Error()}catch{showError(t('Enter a valid HTTPS video link without a username or password.','Introduce un enlace HTTPS válido sin nombre de usuario ni contraseña.'));field.setAttribute('aria-invalid','true');field.focus();return}
 const user=state.user,hash=location.hash,controls=[...form.querySelectorAll('input,textarea,select,button')],prior=controls.map(control=>control.disabled);
 const previousIds=new Set([...form.closest('#studentMentorship').querySelectorAll('[data-mentor-request-id]')].map(el=>Number(el.dataset.mentorRequestId)));
 const current=()=>state.user===user&&location.hash===hash&&form.isConnected;
 const loc=(en,es,uk)=>explicitCopy(state.lang,en,es,uk);
 form.dataset.sending='true';controls.forEach(control=>control.disabled=true);form.setAttribute('aria-busy','true');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 const unlock=()=>{delete form.dataset.sending;controls.forEach((control,i)=>control.disabled=form.dataset.resultUncertain==='true'&&control.type==='submit'||prior[i]);form.removeAttribute('aria-busy')};
 const positiveId=id=>Number.isSafeInteger(id)&&id>0;
 const validReceipt=result=>positiveId(result?.id)&&typeof result.message==='string'&&!!result.message.trim()&&(
  result.order_id===null&&result.quote===null||
  positiveId(result.order_id)&&Number.isSafeInteger(result.quote?.price_usd_cents)&&result.quote.price_usd_cents>=100&&
  Number.isSafeInteger(result.quote.turnaround_business_days)&&result.quote.turnaround_business_days>=1&&result.quote.turnaround_business_days<=60
 );
 function showRecovery(){
  if(!current())return;
  form.dataset.resultUncertain='true';
  const panel=document.createElement('div');panel.dataset.mentorshipRecovery='';panel.className='notice';panel.setAttribute('role','status');
  const message=document.createElement('p');message.textContent=loc('We could not confirm whether your mentorship request was received. Check your requests before submitting again.','No pudimos confirmar si se recibió tu solicitud. Revisa tus solicitudes antes de volver a enviar.','Не вдалося підтвердити, чи отримано ваш запит на менторство. Перевірте свої запити, перш ніж надсилати повторно.');
  const outcome=document.createElement('p');outcome.hidden=true;
  const action=(name,attr)=>{const button=document.createElement('button');button.type='button';button.className='btn btn-outline btn-small';button.textContent=name;button.setAttribute(attr,'');return button};
  const check=action(loc('Refresh requests','Actualizar solicitudes','Оновити запити'),'data-check-mentorship');
  const show=(button,visible)=>{button.hidden=!visible;button.style.display=visible?'':'none'};
  const edit=action(loc('Return to editable draft','Volver al borrador','Повернутися до чернетки'),'data-retry-mentorship');show(edit,false);
  const view=action(loc('View requests','Ver solicitudes','Переглянути запити'),'data-open-mentorship-requests');show(view,false);
  const isRecovery=()=>current()&&panel.isConnected&&form.dataset.resultUncertain==='true';
  // Read the actual current account ledger before offering any further write.
  // The submitted snapshot, not later edits in the form, is the lookup key.
  check.onclick=async()=>{
   if(!isRecovery()||check.disabled)return;
   check.disabled=true;show(edit,false);show(view,false);outcome.hidden=false;outcome.textContent=loc('Checking your requests…','Comprobando tus solicitudes…','Перевіряємо ваші запити…');
   try{
    const dashboard=await api('/dashboard');if(!isRecovery())return;
    const rows=dashboard?.mentorships;
    if(!Array.isArray(rows)||rows.some(r=>!r||!positiveId(r.id)||r.user_id!==user.id||!['Basic','Deep'].includes(r.package)||typeof r.video_url!=='string'||typeof r.status!=='string'||!r.status.trim()))throw Error('Invalid request list');
    const matching=rows.filter(r=>r.package===data.package&&r.video_url===String(data.video_url).trim()&&(!previousIds.has(r.id)||!['answered','reviewed','cancelled'].includes(r.status)));
    if(matching.length){
     outcome.textContent=loc('A matching request is already in your account: ','Ya existe una solicitud coincidente en tu cuenta: ','У вашому акаунті вже є відповідний запит: ')+matching.map(r=>'#'+r.id).join(', ')+'. '+loc('Review it before sending again. Your draft remains here.','Revísala antes de volver a enviar. Tu borrador se conserva aquí.','Перегляньте його перед повторним надсиланням. Ваша чернетка залишається тут.');
     show(view,true);
    }else{
     outcome.textContent=loc('No matching request appeared in the current list. The original request may still be processing. Your draft is preserved; you can check again or return to it.','No apareció ninguna solicitud coincidente en la lista actual. La solicitud original aún podría estar procesándose. Conservamos tu borrador; puedes volver a comprobarlo o retomarlo.','У поточному списку відповідного запиту не знайдено. Початковий запит усе ще може оброблятися. Чернетку збережено; можна перевірити ще раз або повернутися до неї.');
     show(edit,true);
    }
   }catch{
    if(isRecovery())outcome.textContent=loc('Could not check your requests. Your draft is preserved. Try refreshing again.','No se pudieron comprobar tus solicitudes. Tu borrador se conserva. Vuelve a actualizar.','Не вдалося перевірити ваші запити. Чернетку збережено. Спробуйте оновити ще раз.');
   }finally{if(isRecovery())check.disabled=false}
  };
  // A read never submits an order/request or opens a payment route. A new
  // submission requires a separate explicit choice after a successful check.
  edit.onclick=()=>{if(!isRecovery()||edit.hidden)return;delete form.dataset.resultUncertain;form.querySelector('button[type=submit]').disabled=false;panel.remove();form.querySelector('[name=video_url]').focus()};
  view.onclick=()=>{if(isRecovery()&&!view.hidden&&form._confirmMentorshipLeave?.())void account()};
  panel.append(message,outcome,check,edit,view);form.append(panel);
 }
 try{
  const result=await api('/mentorships','POST',data,{signal:controller.signal});
  if(!current())return;
  if(!validReceipt(result)){showRecovery();return}
  notice(result.message);unlock();form._markMentorshipSubmitted?.();form.closest('dialog')?.close();
  if(result.quote){location.hash='#/account?tab=orders'}else await account();
 }catch(error){
  if(controller.signal.aborted||!Number.isInteger(error.status)||error.status>=500)showRecovery();
  else if(current())showError(error.message);
 }finally{clearTimeout(timer);unlock()}return
}
else if((form.id==='subscribeForm'||form.id==='footerSubscribeForm'||form.id==='bookSubscribeForm')){const r=await api('/subscribe','POST',{email:data.email,purpose:data.purpose,consent:form.elements.consent?.checked===true});notice(r.message);form.reset();if(data.purpose==='free-lesson'){const free=state.lessons.find(l=>l.free);if(free){const current=$('#freeLessonNext');current?.remove();form.insertAdjacentHTML('afterend','<p id="freeLessonNext" role="status" class="free-lesson-next"><a href="#/lesson/'+free.id+'">Open your free lesson →</a></p>')}}}
else if(form.id==='unsubscribeForm'){const result=await api('/subscriptions/unsubscribe','POST',{token:data.token});layout(section('EMAIL PREFERENCES','<p>'+esc(result.message)+'</p>'+btn('Return to the school',''),'','','muted-section'));notice(result.message);return}
else if(form.id==='manageDeviceForm'){const actions=[...form.querySelectorAll('[data-device-choice]')].filter(x=>x.value);if(actions.length!==1){const message=t('Choose exactly one device action','Elige exactamente una acción');if(!showStudentProfileValidation(form,message))notice(message);return}const item=actions[0];await api('/account/sessions/manage','POST',{id:item.dataset.deviceChoice,action:item.value,password:data.password});notice(t('Device updated','Dispositivo actualizado'));await account();return}
else if(form.id==='revokeSessionsForm'){const r=await api('/account/sessions/revoke-others','POST',{password:data.password});notice(r.message);if(state.user?.role==='admin'){form.reset();form.closest('dialog')?.close()}else await account();return}
else if(form.id==='deletionRequestForm'){if(!await confirmAction(t('Send an account closure request for manual review? Your account will stay active until the school processes it.','¿Enviar una solicitud de cierre para revisión manual? Tu cuenta seguirá activa hasta que la escuela la procese.'),{title:t('Request account closure','Solicitar cierre de cuenta'),danger:true}))return;const result=await api('/account/deletion-request','POST',{password:data.password});await account();notice(result.message);return}
else if(form.id==='profileForm'){
 const owner=state.user,hash=location.hash,dialog=form.closest('dialog');
 if(!owner||!form.isConnected||!dialog?.open||form.dataset.sending==='true')return;
 if(profileWrites.has(owner)){notice(explicitCopy(state.lang,'Your previous profile save is still pending.','El cambio de perfil anterior sigue pendiente.','Попередні зміни профілю ще зберігаються.'));return}
 const current=()=>state.user===owner&&location.hash===hash&&form.isConnected&&dialog.open;
 const errorBox=form.querySelector('[data-profile-error]');errorBox.hidden=true;errorBox.textContent='';
 const submit=form.querySelector('button'),fields=[form.elements.name,form.elements.instagram],controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
 profileWrites.add(owner);form.dataset.sending='true';form.setAttribute('aria-busy','true');submit.disabled=true;fields.forEach(input=>input.readOnly=true);
 try{
  const result=await api('/profile','PATCH',data,{signal:controller.signal});
  if(state.user!==owner)return;
  const saved=result?.profile;
  if(result?.ok!==true||typeof saved?.name!=='string'||!saved.name.trim()||typeof saved.instagram!=='string')throw Error(explicitCopy(state.lang,'Could not confirm your profile changes.','No se pudieron confirmar los cambios del perfil.','Не вдалося підтвердити зміни профілю.'));
  // Preserve the authenticated identity; only the two editable server-confirmed fields belong here.
  owner.name=saved.name;owner.instagram=saved.instagram;
  if(current()){notice('Profile saved');await account()}
 }catch(error){
  if(current()){errorBox.textContent=error.name==='AbortError'?explicitCopy(state.lang,'Could not confirm the save. Reload the page to check your profile before trying again.','No se pudo confirmar el cambio. Recarga la página y revisa tu perfil antes de volver a intentarlo.','Не вдалося підтвердити збереження. Оновіть сторінку й перевірте профіль перед повторною спробою.'):error.message;errorBox.hidden=false}
 }finally{clearTimeout(timeout);profileWrites.delete(owner);delete form.dataset.sending;form.removeAttribute('aria-busy');submit.disabled=false;fields.forEach(input=>input.readOnly=false)}
}
else if(form.id==='passwordForm'){if(data.new_password!==data.confirm_password){const message=t('Passwords do not match','Las contraseñas no coinciden');if(!showStudentProfileValidation(form,message))notice(message);return;}const result=await api('/account/change-password','POST',{current_password:data.current_password,new_password:data.new_password});clearAccountState();location.hash='#/login';await navigate();notice(result.message)}
else if(form.dataset.editorPage){if(form.dataset.sending)return;const page=form.dataset.editorPage,lang=form.dataset.editorLang,revision=Number(form.dataset.revision),snapshot=editorSnapshot(form),owner=state.user,submit=form.querySelector('[type=submit]');form.dataset.sending='true';submit.disabled=true;try{await api('/admin/content/'+page+'/'+lang,'PUT',{values:data,expected_revision:revision});if(state.user!==owner)return;markEditorSaved(form,snapshot);const fresh=await api('/content');if(state.user!==owner)return;state.content=fresh.pages;state.documents=fresh.documents||{};notice('Page text updated for '+lang.toUpperCase());await adminPanel()}finally{delete form.dataset.sending;submit.disabled=false}return}
else if(form.dataset.releaseSuppression){
 if(!await confirmAction('Release this local email suppression? First verify the address and check the Resend suppression dashboard.'))return;
 const response=await api('/admin/email-suppressions/release','POST',{email:form.dataset.releaseSuppression,password:data.password});
 notice(response.message);
 await adminPanel();
 return;
}
else if(form.id==='adminMfaSetup'){
 const result=await api('/admin/mfa/setup','POST',{password:data.password});
 const root=$('#adminMfaArea');if(!root)return;
 root.querySelector('#adminMfaSetup')?.remove();
 root.insertAdjacentHTML('beforeend','<div><p><strong>STEP 1</strong> Enter this private secret into your authenticator (LEGWORK · Admin). Never share it.</p>'+
  '<p class="admin-mfa-secret"><code>'+esc(result.secret)+'</code></p>'+
  '<p><strong>STEP 2</strong> Confirm the current six-digit authenticator code.</p>'+
  '<form class="form" id="adminMfaEnable"><label>Admin password<input class="field" type="password" name="password" autocomplete="current-password" required></label>'+
  '<label>6-digit code<input class="field" name="otp" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6}"></label>'+
  '<button type="submit" class="btn btn-red">Enable two-factor authentication</button></form></div>');
 return;
}
else if(form.id==='adminMfaEnable'){
 const result=await api('/admin/mfa/enable','POST',{password:data.password,otp:data.otp});
 const region=$('#adminMfaArea');if(!region)return;
 region.innerHTML='<h3>TWO-FACTOR AUTHENTICATION ENABLED</h3>'+
  '<p><strong>Save these one-time recovery codes in your private password manager now.</strong> They cannot be displayed again.</p>'+
  '<pre class="admin-mfa-recovery">'+(result.recovery_codes||[]).map(esc).join('\\n')+'</pre>'+
  '<p>Sign out and test your authenticator and one unused recovery code only when needed.</p>';
 return;
}
else if(form.id==='adminMfaDisable'){
 if(!await confirmAction(t('Disable administrator MFA and revoke all admin sessions?','¿Desactivar la autenticación de dos factores y cerrar todas las sesiones de administración?'),{title:t('Disable two-factor authentication','Desactivar autenticación de dos factores'),danger:true}))return;
 const result=await api('/admin/mfa/disable','POST',{password:data.password,otp:data.otp});
 clearAccountState();location.hash='#/login';await navigate();notice(result.message);return;
}
else if(form.id==='recoveryCheckpointForm'){if(form.dataset.sending==='true'||!await confirmAction('Record a 30-day recovery bookmark for the Cloudflare database?'))return;const submit=form.querySelector('button[type=submit]'),user=state.user;form.dataset.sending='true';submit.disabled=true;try{const result=await api('/admin/recovery/checkpoints','POST',{label:data.label,password:data.password});if(state.user===user&&form.isConnected){form.elements.password.value='';notice(result.message);await adminPanel()}}finally{delete form.dataset.sending;submit.disabled=false;form.elements.password.value=''}return}
else if(form.hasAttribute('data-lesson-material')){
 const file=form.querySelector('[name="pdf"]')?.files?.[0];
 if(!file||file.type!=='application/pdf'||file.size>1024*1024){notice('Choose a PDF up to 1 MiB');return}
 const panel=form.closest('.admin-study-files'),submit=form.querySelector('button[type="submit"]');
 const title=String(data.title||'').trim(),id=Number(panel?.dataset.lessonId);
 if(!title||!Number.isSafeInteger(id)||id<1||!submit||submit.disabled||panel.dataset.materialBusy)return;
 submit.disabled=true;panel.dataset.materialBusy='true';
 try{
  const res=await fetch('/api/admin/lessons/'+id+'/materials?title='+encodeURIComponent(title),{
   method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/pdf'},body:file
  });
  const result=await res.json().catch(()=>({}));
  if(!res.ok)throw Error(result.error||'PDF upload failed');
  form.reset();markEditorSaved(form);await refreshAdminMaterials(panel,id);notice('Private lesson PDF published');
 }catch(error){submit.disabled=false;throw error}finally{delete panel.dataset.materialBusy}
 return;
}
else if(form.id==='adminLessonBulkForm'){
 const ids=bulkLessonChecks(true).filter(input=>input.checked).map(input=>Number(input.value));
 const changes={};for(const key of ['category','kind','level','equipment','teacher','focus','tags','price']){const value=String(data[key]??'').trim();if(value!=='')changes[key]=key==='price'?editorPriceMinor(form,key,value):value;}
 const publish=form.querySelector('[name="publish"]').checked;
 if(!ids.length||ids.length>50||(!Object.keys(changes).length&&!publish)){notice(t('Select lessons and at least one change or publication.','Selecciona clases y al menos un cambio o publicación.'));return;}
 if(!confirm(t('Apply saved changes to '+ids.length+' selected lessons? This reloads the editor and discards unsaved individual edits.','¿Aplicar cambios a '+ids.length+' clases seleccionadas? Se perderán los cambios individuales no guardados.')))return;
 const context={id:'',isLesson:true,search:$('#adminLessonSearch')?.value||'',status:$('#adminLessonStatus')?.value||'all'};
 const submit=form.querySelector('button[type="submit"]');submit.disabled=true;
 try{
  const result=await api('/admin/lessons/bulk','POST',{lesson_ids:ids,changes,publish,confirm:true});
  await refreshPublicCatalog();await refreshAdminEditor(context);
  notice(t('Updated: '+result.updated+' · Published: '+result.published,'Actualizadas: '+result.updated+' · Publicadas: '+result.published));
 }finally{updateAdminBulkSelection();}
 return;
}
else if(form.id==='enrollForm'){if(form.dataset.sending==='true')return;const uid=Number(data.user_id),cid=Number(data.course_id),student=state.admin?.users.find(u=>u.id===uid&&u.role==='student'),course=state.admin?.courses.find(c=>c.id===cid&&c.active===1);if(!student||!course){notice(t('Choose a valid student and course','Selecciona estudiante y curso válidos'));return}if(!await confirmAction(t('Grant self-study access without recording a payment?','¿Conceder acceso sin registrar un pago?')+'\n'+student.email+' · '+course.title))return;const submit=form.querySelector('button[type=submit]'),user=state.user;form.dataset.sending='true';submit.disabled=true;try{const result=await api('/admin/enroll','POST',{user_id:uid,course_id:cid});if(state.user===user&&form.isConnected){notice(result.changed===false?t('Student already has access','La estudiante ya tiene acceso'):t('Access granted','Acceso concedido'));await adminPanel()}}finally{delete form.dataset.sending;submit.disabled=false}return}
else if(form.id==='courseForm'){if(form.dataset.sending==='true')return;form.dataset.sending='true';const submit=form.querySelector('button[type=submit],button.btn-dark');if(submit)submit.disabled=true;try{await api('/admin/courses','POST',{...data,price:editorPriceMinor(form,'price',data.price),guru_price:editorPriceMinor(form,'guru_price',data.guru_price),draft:true});form._clearCreationDraft?.();state.courses=(await api('/courses')).courses;notice(t('Draft course created','Borrador creado'));await adminPanel()}finally{delete form.dataset.sending;if(submit)submit.disabled=false}}
else if(form.id==='lessonForm'){if(form.dataset.sending==='true')return;form.dataset.sending='true';const submit=form.querySelector('button[type=submit],button.btn-dark'),snapshot=editorSnapshot(form);if(submit)submit.disabled=true;try{const selected=form.querySelector('[name="upload_image"]')?.files?.[0];if(selected?.size)data.cover_url=await uploadPublicImage(selected);delete data.upload_image;await api('/admin/lessons','POST',{...data,course_id:Number(data.course_id),price:editorPriceMinor(form,'price',data.price),duration:Number(data.duration),free:form.querySelector('[name=free]').checked,draft:true});markEditorSaved(form,snapshot);form._clearCreationDraft?.();state.lessons=(await api('/lessons')).lessons;notice(t('Draft lesson created','Borrador de clase creado'));await adminPanel()}finally{delete form.dataset.sending;if(submit)submit.disabled=false}}
else if(form.dataset.feedback){
 const select=form.querySelector('[name="recommendations"]');
 const recommendations=select?[...select.selectedOptions].map(option=>{const [kind,id]=option.value.split(':');return {kind,id:Number(id)}}):undefined;
 if(recommendations&&recommendations.length>5){notice(t('Choose up to five recommendations','Elige hasta cinco recomendaciones'));return}
 const submit=form.querySelector('button[type="submit"]');if(submit?.disabled)return;if(submit)submit.disabled=true;
 try{await api('/admin/mentorships/'+form.dataset.feedback,'PATCH',{feedback:data.feedback,...(recommendations?{recommendations}:{})});notice('Feedback sent to student account');await adminPanel()}finally{if(submit)submit.disabled=false}
}
else if(form.dataset.mediaSlot){
 const submit=form.querySelector('button[type="submit"]');if(submit.disabled)return;
 submit.disabled=true;const user=state.user,key=form.dataset.mediaSlot,root=$('#adminMount'),hash=location.hash,group=root?.dataset.activeGroup,websiteTab=state.websiteTab,sequence=navigationSequence;
 const current=()=>navigationSequence===sequence&&state.user===user&&user?.role==='admin'&&root===$('#adminMount')&&root?.contains(form)&&form.isConnected&&location.hash===hash&&root.dataset.activeGroup===group&&state.websiteTab===websiteTab;
 const status=form.querySelector('.media-save-result');if(status)status.textContent=t('Saving…','Guardando…');
 try{
  const selected=form.querySelector('[name="upload_image"]')?.files?.[0];if(selected?.size)data.url=await uploadPublicImage(selected);delete data.upload_image;
  if(!current())return;
  const result=await api('/admin/media/'+encodeURIComponent(key),'PATCH',data);
  if(!current())return;
  const row=form.closest('.media-admin-row'),asset=result?.asset;
  const expected=Object.fromEntries(Object.entries({url:1100,alt:160,credit:150,source_url:1100}).map(([name,max])=>[name,typeof data[name]==='string'?data[name].trim().slice(0,max):'']));
  const confirmed=result?.ok===true&&result.slot===key&&Object.hasOwn(result,'asset')&&(expected.url?asset&&asset.type===row?.dataset.mediaType&&Object.entries(expected).every(([name,value])=>asset[name]===value):asset===null&&Object.values(expected).every(value=>value===''));
  if(!confirmed)throw Error(t('We could not confirm that your changes were saved. Check the current status before trying again.','No pudimos confirmar que los cambios se guardaran. Comprueba el estado antes de reintentar.'));
  if(asset)state.media[key]=asset;else delete state.media[key];
  const preview=form.querySelector('.media-current-preview'),badge=row?.querySelector('[data-media-status]');
  if(row)row.dataset.mediaFilled=asset?'yes':'no';
  if(badge){badge.textContent=asset?t('Configured','Configurado'):t('Missing','Sin contenido');badge.classList.toggle('is-success',!!asset);badge.classList.toggle('is-neutral',!asset)}
  for(const name of ['url','alt','credit','source_url'])if(form.elements[name])form.elements[name].value=asset?.[name]||'';
  if(form.elements.upload_image)form.elements.upload_image.value='';
  if(preview){
   preview.replaceChildren();
   if(asset){const link=document.createElement('a');link.href=asset.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=t('Open approved media','Abrir medio aprobado');preview.append(t('Current: ','Actual: '),link)}
   else preview.textContent=t('No asset set. The website uses its current fallback.','Sin medio asignado. El sitio utiliza la alternativa actual.');
  }
  if(status)status.textContent=t('Saved','Guardado');
  // Keep the saved card visible even when the missing-media filter no longer matches.
  const browser=row?.closest('.admin-media-browser'),filter=browser?.querySelector('#adminMediaStatus');
  if(filter&&filter.value!=='all'&&filter.value!==row.dataset.mediaFilled)filter.value='all';
  browser?.dispatchEvent(new Event('media-updated'));
  for(const check of root.querySelectorAll('[data-check-slots]')){
   const keys=check.dataset.checkSlots.split(','),filled=keys.filter(k=>state.media[k]?.url||(k==='mentorship_example'&&state.media.mentorship_example_video?.url)||(/^(home_workshop|home_review|course_review|mentorship_review)_\d+$/.test(k)&&state.media[k.replace(/_(\d+)$/,'_video_$1')]?.url)).length;
   const count=check.querySelector('strong');if(count){count.textContent=filled+' / '+keys.length;count.classList.toggle('is-filled',filled===keys.length)}
  }
  notice('Media updated');
 }catch(error){if(current()){if(status)status.textContent=error.message;notice(error.message,'error')}}finally{submit.disabled=false}
 return
}
else if(form.dataset.courseEdit){if(form.dataset.sending==='true')return;form.dataset.sending='true';const submit=form.querySelector('button[type=submit]'),snapshot=editorSnapshot(form),editorContext=captureAdminEditorContext(form);if(submit)submit.disabled=true;try{await api('/admin/courses/'+form.dataset.courseEdit,'PATCH',{...data,price:editorPriceMinor(form,'price',data.price),guru_price:editorPriceMinor(form,'guru_price',data.guru_price)});markEditorSaved(form,snapshot);await refreshPublicCatalog();await refreshAdminEditor(editorContext);notice('Course updated')}finally{delete form.dataset.sending;if(submit)submit.disabled=false}}
else if(form.dataset.lessonFull){if(form.dataset.sending==='true')return;const savedLesson=state.admin?.lessons?.find(row=>Number(row.id)===Number(form.dataset.lessonFull)),oldVideo=String(savedLesson?.video_url||'');if(savedLesson){data.expected_video_url=oldVideo;if(oldVideo&&String(data.video_url||'').trim()!==oldVideo&&!await confirmAction(t('Replace the existing source? Existing purchases and progress remain. Disable the old source in YouTube Studio if it was leaked.','¿Reemplazar el vídeo? Se conservan las compras y el progreso. Desactiva el vídeo anterior en YouTube Studio si se filtró.')))return;}form.dataset.sending='true';const submit=form.querySelector('button.btn-dark'),snapshot=editorSnapshot(form),editorContext=captureAdminEditorContext(form);if(submit)submit.disabled=true;try{const selected=form.querySelector('[name="upload_image"]')?.files?.[0];if(selected?.size)data.cover_url=await uploadPublicImage(selected);delete data.upload_image;await api('/admin/lessons/'+form.dataset.lessonFull+'/full','PATCH',{...data,price:editorPriceMinor(form,'price',data.price),duration:Number(data.duration),sort_order:Number(data.sort_order),free:form.querySelector('[name=free]').checked});markEditorSaved(form,snapshot);state.lessons=(await api('/lessons')).lessons;await refreshAdminEditor(editorContext);notice('Lesson details updated')}finally{delete form.dataset.sending;if(submit)submit.disabled=false}}
else if(form.id==='bundleCreateForm'||form.dataset.bundleEdit){
 const lesson_ids=[...form.querySelector('[name="lesson_ids"]').selectedOptions].map(option=>Number(option.value));
 const payload={...data,price:Number(data.price),original_price:Number(data.original_price),lesson_ids};
 if(form.dataset.bundleEdit)payload.active=form.querySelector('[name="active"]').checked;
 const url=form.dataset.bundleEdit?'/admin/bundles/'+form.dataset.bundleEdit:'/admin/bundles';
 await api(url,form.dataset.bundleEdit?'PATCH':'POST',payload);
 state.bundles=(await api('/bundles')).bundles;
 notice('Bundle saved');await adminPanel()
}
else if(form.dataset.homeworkReview){
 if(form.dataset.sending==='true')return;
 const [uid,lid]=form.dataset.homeworkReview.split('-'),snapshot=editorSnapshot(form),field=form.elements.feedback,submit=form.querySelector('button[type=submit],button.btn-red');
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),25000);
 form.dataset.sending='true';field.readOnly=true;if(submit)submit.disabled=true;
 try{
  const result=await api('/admin/homework/'+uid+'/'+lid+'/review','POST',{feedback:data.feedback},{signal:controller.signal});
  markEditorSaved(form,snapshot);notice(result.message);await adminPanel();
 }catch(error){notice(controller.signal.aborted?t('Feedback may already be saved. Check the current review before retrying.','Es posible que el comentario ya esté guardado. Comprueba la revisión antes de reintentar.'):error.message)}
 finally{clearTimeout(timeout);delete form.dataset.sending;field.readOnly=false;if(submit)submit.disabled=false}
}return}
if(target.id==='shopFilterShade'){e.preventDefault();document.querySelector('#shopFiltersClose')?.click();return}
 if(!button||e.type!=='click')return;
 if(button.dataset.quickPreview){toggleQuickPreview(button);return}
 if(button.dataset.catalogRetry){button.disabled=true;try{await init()}finally{button.disabled=false}return}
 if(button.hasAttribute('data-course-read-retry')){
  if(button.disabled)return;
  const hash=location.hash,user=state.user,sequence=navigationSequence+1;
  const restoreFocus=document.activeElement===button;button.disabled=true;
  await navigate();
  if(restoreFocus&&hash===location.hash&&user===state.user&&sequence===navigationSequence&&document.activeElement===document.body){
   const next=app.querySelector('[data-course-read-retry]')||app.querySelector('h1');if(next){if(next.tagName==='H1')next.tabIndex=-1;next.focus({preventScroll:true})}
  }
  return;
 }
 if(button.hasAttribute('data-course-tier-retry')){
  if(button.disabled)return;
  const hash=location.hash,user=state.user,sequence=navigationSequence+1,plan=button.dataset.courseTierRetry,promo=$('#coursePromoCode')?.value||'',restoreFocus=document.activeElement===button;button.disabled=true;
  await navigate();
  if(hash===location.hash&&user===state.user&&sequence===navigationSequence){
   if($('#coursePromoCode'))$('#coursePromoCode').value=promo;
   const target=app.querySelector('[data-course-tier-retry="'+plan+'"],[data-course-owned-plan="'+plan+'"],[data-order="course"][data-plan="'+plan+'"]');
   if(restoreFocus&&document.activeElement===document.body)target?.focus({preventScroll:true});
  }
  return;
 }
 if(button.hasAttribute('data-route-retry')){const hash=location.hash,email=$('#forgotPasswordForm [name=email]')?.value;button.disabled=true;try{await navigate();if(hash===location.hash&&email&&$('#forgotPasswordForm [name=email]'))$('#forgotPasswordForm [name=email]').value=email}finally{button.disabled=false}return}
 if(button.id==='adminBulkSelect'||button.id==='adminBulkClear'){
  e.preventDefault();const visible=bulkLessonChecks(true);
  if(button.id==='adminBulkClear')bulkLessonChecks().forEach(input=>input.checked=false);
  else{let selected=visible.filter(input=>input.checked).length;for(const input of visible){if(!input.checked&&selected<50){input.checked=true;selected++;}}}
  updateAdminBulkSelection();return;
 }
 if(button.id==='courseMenuToggle'){
   e.preventDefault();
   const shell=document.querySelector('.header-course-menu');
   const open=!shell?.classList.contains('is-open');
   shell?.classList.toggle('is-open',open);
   button.setAttribute('aria-expanded',String(open));
   return;
  }
  if(button.dataset.mentorStatus){
  e.preventDefault();state.mentorQueueStatus=button.dataset.mentorStatus;state.mentorQueuePage=0;await adminMentorshipQueuePanel();return;
 }
 if(button.dataset.mentorPage){
  e.preventDefault();state.mentorQueuePage=Math.max(0,Number(button.dataset.mentorPage)||0);await adminMentorshipQueuePanel();return;
 }
 if(button.dataset.homeworkStatus){
  e.preventDefault();const priorStatus=state.homeworkQueueStatus,priorPage=state.homeworkQueuePage;state.homeworkQueueStatus=button.dataset.homeworkStatus;state.homeworkQueuePage=0;if(!await adminPanel()){state.homeworkQueueStatus=priorStatus;state.homeworkQueuePage=priorPage}return;
 }
 if(button.dataset.homeworkPage){
  e.preventDefault();const priorPage=state.homeworkQueuePage;state.homeworkQueuePage=Math.max(0,Number(button.dataset.homeworkPage)||0);if(!await adminPanel())state.homeworkQueuePage=priorPage;return;
 }
 if(button.dataset.removeMaterial){
  e.preventDefault();
  if(!await confirmAction('Remove this private PDF from the lesson?'))return;
  const panel=button.closest('.admin-study-files'),submit=panel?.querySelector('button[type="submit"]');
  const id=Number(panel?.dataset.lessonId);if(!Number.isSafeInteger(id)||id<1||panel.dataset.materialBusy||button.disabled||submit?.disabled)return;
  button.disabled=true;panel.dataset.materialBusy='true';if(submit)submit.disabled=true;
  try{await api('/admin/materials/'+button.dataset.removeMaterial,'DELETE');await refreshAdminMaterials(panel,id);notice('Private lesson PDF removed')}
  finally{button.disabled=false;delete panel.dataset.materialBusy;if(submit)submit.disabled=false}return;
 }
 if(button.dataset.adminReorder){
  e.preventDefault();
  const row=button.closest('details.admin-edit-lesson');
  const form=row?.querySelector('form[data-lesson-full]');
  if(!form)return;
  const editorContext=captureAdminEditorContext(form);
  const id=Number(button.dataset.adminReorder),direction=button.dataset.direction;
  if(!Number.isSafeInteger(id)||id<1||!['up','down'].includes(direction))return;
  button.disabled=true;
  const result=await api('/admin/lessons/'+id+'/reorder','POST',{direction});
  if(!result.moved){button.disabled=false;notice('This lesson is already at the '+(direction==='up'?'beginning':'end')+' of its course');return}
  state.lessons=(await api('/lessons')).lessons;
  await refreshAdminEditor(editorContext);
  notice(direction==='up'?'Lesson moved earlier in the course':'Lesson moved later in the course');
  return;
 }
 if(button.dataset.publishLesson){
  e.preventDefault();if(button.disabled)return;button.disabled=true;
  const id=Number(button.dataset.publishLesson);
  try{
   const prepared=await reviewPublication('lesson',id,button);if(!prepared)return;
   prepared.approve.addEventListener('click',async()=>{if(prepared.approve.disabled)return;if((prepared.form&&editorDirty(prepared.form))||dirtyAdminEditors(button.closest('.admin-edit-lesson')).length){notice(t('Save changes and review again.','Guarda cambios y revisa de nuevo.'));return}prepared.approve.disabled=true;
    try{const context=captureAdminEditorContext(prepared.form);const result=await api('/admin/lessons/'+id+'/publish','POST',{confirm:true,expected_revision:prepared.review.revision});state.lessons=(await api('/lessons')).lessons;await refreshAdminEditor(context);notice(result.course_active===1?t('Lesson published','Clase publicada'):t('Lesson approved; course still a draft','Clase aprobada; curso aún en borrador'))}
    catch(error){notice(error.message,'error')}finally{prepared.approve.disabled=false}
   });
  }finally{button.disabled=false}
  return;
 }
 if(button.dataset.lessonSale){
  e.preventDefault();if(button.disabled)return;
  const id=Number(button.dataset.lessonSale),action=button.dataset.saleAction,pausing=action==='pause-sale';
  if(!Number.isSafeInteger(id)||!['pause-sale','restore-sale'].includes(action))return;
  if(dirtyAdminEditors(button.closest('.admin-edit-lesson')).length){notice(t('Save changes before changing sales.','Guarda cambios antes de cambiar las ventas.'));return}
  const message=pausing?(state.lang==='uk'?'Призупинити окремий продаж уроку? Курси, комплекти та придбаний доступ залишаться доступними.':t('Pause standalone lesson sales? Courses, bundles and purchased access stay available.','¿Pausar la venta individual de la clase? Los cursos, paquetes y el acceso comprado se conservan.')):(state.lang==='uk'?'Відновити окремий продаж уроку?':t('Restore standalone lesson sales?','¿Restaurar la venta individual de la clase?'));
  if(!confirm(message))return;
  button.disabled=true;
  try{
   const context=captureAdminEditorContext(button.closest('.admin-edit-lesson').querySelector('form[data-lesson-full]'));
   await api('/admin/lessons/'+id+'/'+action,'POST',{confirm:true});
   await refreshPublicCatalog();
   await refreshAdminEditor(context);
   notice(pausing?t('Sales paused','Ventas pausadas'):t('Sales restored','Ventas restauradas'));
  }catch(error){notice(error.message,'error')}finally{button.disabled=false}
  return;
 }
 if(button.dataset.archiveCourse||button.dataset.restoreCourse){
  e.preventDefault();
  const archiving=Boolean(button.dataset.archiveCourse),id=Number(button.dataset.archiveCourse||button.dataset.restoreCourse);
  if(!confirm(archiving?t('Archive sales for this course? Existing purchasers keep access. Public free previews and related bundle sales will stop.','¿Archivar las ventas? Los compradores conservan acceso. Se detienen las vistas gratuitas y las ventas de paquetes relacionados.'):t('Restore public sales for this course and eligible bundles?','¿Restaurar las ventas públicas del curso y sus paquetes disponibles?')))return;
  button.disabled=true;
  try{
   await api('/admin/courses/'+id+'/'+(archiving?'archive':'restore'),'POST',{confirm:true});
   await refreshPublicCatalog();
   await refreshAdminEditor({id:'admin-course-detail-'+id,isLesson:false});
   notice(archiving?t('Course sales archived','Ventas archivadas'):t('Course sales restored','Ventas restauradas'));
  }finally{button.disabled=false;}
  return;
 }
 if(button.dataset.publishCourse){
  e.preventDefault();if(button.disabled)return;button.disabled=true;const id=Number(button.dataset.publishCourse);
  try{
   const prepared=await reviewPublication('course',id,button);if(!prepared)return;
   prepared.approve.addEventListener('click',async()=>{if(prepared.approve.disabled)return;if(prepared.form&&editorDirty(prepared.form)){notice(t('Save changes and review again.','Guarda cambios y revisa de nuevo.'));return}prepared.approve.disabled=true;
    try{await api('/admin/courses/'+id+'/publish','POST',{confirm:true,expected_revision:prepared.review.revision});await refreshPublicCatalog();await refreshAdminEditor({id:'admin-course-detail-'+id,isLesson:false});notice(t('Course published','Curso publicado'))}
    catch(error){notice(error.message,'error')}finally{prepared.approve.disabled=false}
   });
  }finally{button.disabled=false}
  return;
 }
 if(button.dataset.clearMedia){
 const form=button.closest('form');if(!form||form.querySelector('button[type="submit"]').disabled)return;
 if(!await confirmAction(t('Remove this public media from the website? This does not delete the original file.','¿Eliminar este medio del sitio? No se borra el archivo original.')))return;
 for(const name of ['url','alt','credit','source_url'])form.elements[name].value='';
 if(form.elements.upload_image)form.elements.upload_image.value='';
 form.requestSubmit();return
 }
 if(button.dataset.jumpAdmin){
  e.preventDefault();
  if(button.dataset.jumpAdmin==='quickLessonCreate'){
   const mount=$('#adminMount'),courseId=Number(button.dataset.readinessCourse);
   if(state.user?.role==='admin'&&state.tab==='admin'&&mount?.contains(button)&&['school','all'].includes(mount.dataset.activeGroup)&&button.closest('.admin-content-readiness')&&Number.isSafeInteger(courseId)&&courseId>0&&state.admin?.courses?.some(c=>Number(c.id)===courseId&&c.active!==2))openQuickLesson(courseId);
   return;
  }
  const el=document.getElementById(button.dataset.jumpAdmin);
  if(el){
   const studio=el.closest('.admin-studio-group'),mount=$('#adminMount');if(studio&&mount?.dataset.activeGroup!=='all')mount?._activateStudio(studio.id.replace('studio-',''));
   // A readiness shortcut must still work after a manual lesson filter.
   if(el.hidden&&el.classList.contains('admin-edit-lesson')){
    const search=$('#adminLessonSearch'),status=$('#adminLessonStatus');
    if(search)search.value='';
    if(status)status.value='all';
    if($('#adminLessonCourse'))$('#adminLessonCourse').value='all';
    updateAdminLessonFilter();
   }
   for(let p=el.parentElement;p&&p!==mount;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
   if(el.tagName==='DETAILS')el.open=true;
   if(el.id==='lessonForm'){const dialog=el.closest('dialog');if(dialog&&!dialog.open)dialog.showModal();}
   if(el.id==='lessonForm'&&button.dataset.readinessCourse){
    const courseSelect=el.querySelector('[name="course_id"]');
    if(courseSelect&&[...courseSelect.options].some(option=>option.value===button.dataset.readinessCourse))courseSelect.value=button.dataset.readinessCourse;
   }
   const focusTarget=el.tagName==='DETAILS'?el.querySelector('summary')||el:el.id==='lessonForm'?el.querySelector('[name="title"]')||el:el;
   focusTarget.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
   focusTarget.focus({preventScroll:true});
  }
  return;
 }
 if(button.dataset.homeSlide){e.preventDefault();const track=$('#home-'+button.dataset.homeTarget+'-track'),item=track?.querySelector('.home-carousel-item');if(track&&item){const gap=parseFloat(getComputedStyle(track).columnGap)||0;track.scrollBy({left:(item.getBoundingClientRect().width+gap)*(button.dataset.homeSlide==='next'?1:-1),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}return}

 if(button.id==='shopFiltersToggle'||button.id==='shopFiltersClose'||button.id==='shopFiltersResults'||button.id==='shopFilterShade'){
  const panel=$('#shopFilterPanel'),shade=$('#shopFilterShade'),toggle=$('#shopFiltersToggle');
  if(!panel||!shade||!toggle||toggle.hidden)return;
  const open=button.id==='shopFiltersToggle'?!panel.classList.contains('is-open'):false;
  if(!open){closeShopFilters();return;}
  applyShopSearch($('#shopSearch')?.value||'');closeQuickPreview();stopHoverPreviews();closeCart(false);setMobileMenu(false);panel.hidden=false;panel.inert=false;panel.classList.add('is-open');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
  shade.hidden=false;toggle.setAttribute('aria-expanded','true');document.body.classList.add('shop-filters-open');
  for(const el of [$('.header'),$('.site-footer'),$('.shop-heading'),$('.shop-catalog'),$('.skip-link'),$('#toast')])if(el)el.inert=true;
  $('#shopFiltersClose')?.focus();
  return
 }
 if(button.dataset.shopSearchClear){
  e.preventDefault();clearTimeout(shopSearchTimer);applyShopSearch('',true);return;
 }
 if(button.dataset.shopFilter){
  const key=button.dataset.shopFilter,value=button.dataset.shopValue||'',params=new URLSearchParams(location.hash.split('?')[1]||'');
  if(key==='duration'||key==='free'||key==='cost'){params.get(key)===value?params.delete(key):params.set(key,value);if(key==='free'&&params.has('free'))params.delete('cost');if(key==='cost'&&params.has('cost'))params.delete('free')}else{const values=params.getAll(key),next=values.includes(value)?values.filter(v=>v!==value):[...values,value];params.delete(key);for(const item of next)params.append(key,item)}
  refreshShopFilter(params,button);
  return
 }
 if(button.dataset.shopClear){const p=new URLSearchParams(location.hash.split('?')[1]||'');for(const key of shopFacetKeys){if(key==='free'&&p.get('free')==='1')continue;if(key==='kind'&&p.getAll('kind').length===1&&p.get('kind')==='Bundle')continue;p.delete(key)}refreshShopFilter(p,button);return}
 if(button.dataset.message){e.preventDefault();notice(button.dataset.message)}
if(button.dataset.practiceSave){
 const id=Number(button.dataset.practiceSave);
 if(!Number.isSafeInteger(id)||id<1)return;
 const active=practice().toggle('saved',id),storageState=practice().listState();
 if(storageState==='full'){notice(t('Saved list is full. Remove a class first.','La lista está llena. Elimina una clase primero.'));return}
 document.querySelectorAll('[data-practice-save="'+id+'"]').forEach(control=>savedState(control,active));
 const shelf=$('#shopSavedShelf');
 if(shelf){
  const inside=shelf.contains(button),scroll=shelf.querySelector('.shop-lesson-rail')?.scrollLeft||0;
  if(activeQuickPreview&&shelf.contains(activeQuickPreview.panel))closeQuickPreview();
  shelf.innerHTML=practiceShelf(t('Saved classes','Clases guardadas'),practiceRows('saved',state.lessons));syncBagButtons();
  const rail=shelf.querySelector('.shop-lesson-rail');if(rail)rail.scrollLeft=scroll;setupRailControls();
  if(inside){const replacement=[...document.querySelectorAll('[data-practice-save="'+id+'"]')].find(control=>!shelf.contains(control));(replacement||shelf.querySelector('[data-practice-save]')||$('#shopSearch'))?.focus({preventScroll:true})}
 }
 notice(storageState==='temporary'?explicitCopy(state.lang,'Updated for this visit only. Browser storage is unavailable.','Actualizada solo para esta visita. El almacenamiento no está disponible.','Збережено лише на цей візит. Сховище браузера недоступне.'):active?(state.user?explicitCopy(state.lang,'Class saved','Clase guardada','Урок збережено'):explicitCopy(state.lang,'Class saved on this device','Clase guardada en este dispositivo','Урок збережено на цьому пристрої')):explicitCopy(state.lang,'Class removed from saved','Clase eliminada de guardadas','Урок видалено зі збережених'));
 if(state.tab==='lessons'&&(state.libraryFilter==='saved'||state.libraryCategory==='saved')&&$('#studentLibraryMount'))refreshStudentLibrary('saved');
 return;
}
if(button.dataset.librarySearchToggle){
 const panel=$('#studentLibrarySearchPanel'),input=$('#studentLibrarySearch');if(!panel||!input)return;
 const open=panel.hidden;panel.hidden=!open;button.setAttribute('aria-expanded',String(open));
 if(open){input.focus()}else{state.librarySearch='';input.value='';refreshStudentLibrary();button.focus({preventScroll:true})}
 return;
}
if(button.dataset.libraryFilterOpen){$('#studentLibraryFilterDialog')?.showModal();return}
if(button.dataset.libraryFilterClose){$('#studentLibraryFilterDialog')?.close();return}
if(button.dataset.libraryCategory){state.libraryCategory=button.dataset.libraryCategory;state.libraryFilter='all';refreshStudentLibrary('category');return}
if(button.dataset.libraryFilter||button.dataset.libraryReset){state.libraryFilter=button.dataset.libraryFilter||'all';if(button.dataset.libraryReset){state.librarySearch='';state.libraryCategory='all'}refreshStudentLibrary(button.dataset.libraryFilter||'all');return}
if(button.dataset.reviewFilter){
 const filter=button.dataset.reviewFilter;
 document.querySelectorAll('[data-review-group]').forEach(group=>group.hidden=filter!=='all'&&group.dataset.reviewGroup!==filter);
 document.querySelectorAll('[data-review-filter]').forEach(control=>{const active=control===button;control.setAttribute('aria-pressed',String(active));control.classList.toggle('btn-dark',active);control.classList.toggle('btn-outline',!active)});
 return;
}
if(button.dataset.tab){if(!confirmEditorLeave())return;const tab=button.dataset.tab;if(tab==='admin'){if(state.user?.role!=='admin')return;location.hash='#/admin/overview';return}const params=new URLSearchParams({tab});if(state.user?.role==='admin'&&new URLSearchParams(location.hash.split('?')[1]||'').get('preview')==='student')params.set('preview','student');const destination='#/account?'+params;if(location.hash===destination){state.tab=tab;await account()}else location.hash=destination}
if(button.dataset.reviewClosure){const result=await api('/admin/deletion-requests/'+Number(button.dataset.reviewClosure)+'/review','POST',{});notice(result.message);await adminPanel();return}
if(button.dataset.cancelOrder){const user=state.user,hash=location.hash,tab=state.tab;if(!purchaseActionsKnown()||button.disabled||!await confirmAction(t('Cancel this unpaid order request? No access will be granted for this order.','¿Cancelar este pedido sin pagar? No se concederá acceso.'),{title:t('Cancel order','Cancelar pedido'),danger:true})||!purchaseActionsKnown()||state.user!==user||location.hash!==hash||!button.isConnected)return;button.disabled=true;try{const r=await api('/orders/'+Number(button.dataset.cancelOrder)+'/cancel','POST',{});if(state.user===user&&location.hash===hash&&state.tab===tab){notice(r.message);await account()}}finally{button.disabled=false}return}
if(button.dataset.cancelMentorship){if(!await confirmAction(t('Cancel this mentorship request before payment?','¿Cancelar esta solicitud antes de pagar?'),{title:t('Cancel mentorship','Cancelar mentoría'),danger:true}))return;const r=await api('/mentorships/'+Number(button.dataset.cancelMentorship)+'/cancel','POST',{});notice(r.message);await account();return}
if(button.id==='retryEmailDelivery'){if(!await confirmAction('Retry failed emails after verifying the sender and delivery settings?'))return;const result=await api('/admin/email-outbox/retry','POST',{});notice(result.message);await adminPanel();return}
if(button.id==='createReferralCode'){button.disabled=true;try{await api('/account/referrals/code','POST',{});await account()}finally{button.disabled=false}return}
if(button.dataset.studentWithdraw){if(button.disabled||!await confirmAction(t('Withdraw this email consent?','¿Retirar este consentimiento?')))return;button.disabled=true;try{await api('/account/email-preferences/withdraw','POST',{purpose:button.dataset.studentWithdraw,confirm:true});notice(t('Consent withdrawn','Consentimiento retirado'));await account()}finally{button.disabled=false}return}
if(button.id==='resendVerification'||button.hasAttribute('data-check-verification')){
 if(button.disabled||state.user?.role!=='student')return;
 const user=state.user,hash=location.hash,group=button.closest('[data-verification-controls]'),status=group?.querySelector('[data-verification-status]'),current=()=>button.isConnected&&state.user===user&&location.hash===hash;
 if(!group)return;
 const tr=(en,es,uk)=>explicitCopy(state.lang,en,es,uk);
 const show=message=>{if(current()&&status){status.textContent=message;status.hidden=false}};
 const hadFocus=document.activeElement===button,controls=[...group.querySelectorAll('button')],prior=controls.map(b=>b.disabled);controls.forEach(b=>b.disabled=true);button.setAttribute('aria-busy','true');
 try{
  if(button.id==='resendVerification'){const answer=await authApi('/auth/resend-verification',{language:editorialLang()});if(answer?.ok!==true||typeof answer.message!=='string')throw Error(tr('The confirmation request result could not be verified. Check your status before requesting another link.','No pudimos confirmar el resultado de la solicitud. Comprueba el estado antes de solicitar otro enlace.','Не вдалося підтвердити результат запиту. Перевірте статус перед повторним запитом.'));if(answer.message==='Email already verified')show(tr('This account email is already confirmed.','El correo de esta cuenta ya está confirmado.','Пошту цього акаунта вже підтверджено.'));else show(tr('Confirmation request accepted. Email delivery is not confirmed. Check your inbox and spam folder.','Solicitud de confirmación aceptada. La entrega del correo no está confirmada. Revisa tu bandeja y spam.','Запит прийнято. Доставку листа не підтверджено. Перевірте вхідні та спам.'))}
  else{
   const result=await api('/account/email-status');if(!current())return;
   if(typeof result?.verified!=='boolean')throw Error(tr('Could not verify the current account status.','No se pudo comprobar el estado de la cuenta.','Не вдалося перевірити поточний статус акаунта.'));
   const resultMessage=result.verified?tr('This account email is confirmed.','El correo de esta cuenta está confirmado.','Пошту цього акаунта підтверджено.'):tr('This account email is not confirmed yet.','El correo de esta cuenta aún no está confirmado.','Пошту цього акаунта ще не підтверджено.');
   show(resultMessage);
   const overview=group.closest('.overview-verification');
   if(overview){
    if(result.verified||result.verification_required===false){
     overview.querySelector('h2').textContent=result.verified?tr('Email confirmed','Correo confirmado','Пошту підтверджено'):tr('Email confirmation not required','No se requiere confirmar el correo','Підтвердження пошти не потрібне');
     overview.querySelector('.overview-verification-head p').hidden=true;
     if(!result.verified)show(tr('Email confirmation is not required for your account.','No se requiere confirmar el correo de tu cuenta.','Для вашого акаунта підтвердження пошти не потрібне.'));
     const resend=group.querySelector('#resendVerification');if(resend)resend.hidden=true;
    }else if(result.verification_required===true){
     // Correct stale unavailable/disabled copy from the fresh read without
     // sending mail, moving the current button, or disturbing keyboard focus.
     const template=document.createElement('template');template.innerHTML=overviewVerificationMarkup(result);
     const fresh=template.content.querySelector('.overview-verification');
     if(fresh){
      overview.querySelector('h2').textContent=fresh.querySelector('h2').textContent;
      const copy=overview.querySelector('.overview-verification-head p');copy.hidden=false;copy.textContent=fresh.querySelector('.overview-verification-head p').textContent;
      const resend=group.querySelector('#resendVerification'),freshResend=fresh.querySelector('#resendVerification');
      if(resend)resend.hidden=!freshResend;
      else if(freshResend)group.insertBefore(freshResend,button);
     }
    }
   }
   if(result.verified){const resend=group.querySelector('#resendVerification');if(resend)resend.hidden=true;if(checkoutActive())await checkoutPage(()=>state.user===user&&location.hash===hash,{promo:$('#checkoutPromoCode')?.value||'',termsChecked:$('#checkoutTerms')?.checked})}
  }
 }catch(error){show(error.message)}
 finally{controls.forEach((b,i)=>b.disabled=prior[i]);button.removeAttribute('aria-busy');if(current()&&hadFocus&&(document.activeElement===document.body||document.activeElement===button)){const target=button.hidden?group.querySelector('[data-check-verification]'):button;if(target&&!target.disabled)target.focus({preventScroll:true})}}
 return;
}
if(button.id==='logout'){if(!confirmEditorLeave()||!await confirmAction((state.lang==='uk'?'Ви вийдете лише на цьому пристрої. Ваш прогрес збережеться.':t('You’ll only be signed out on this device. Your progress is saved.','Solo cerrarás sesión en este dispositivo. Tu progreso está guardado.')),{title:t('Log out?','¿Cerrar sesión?'),label:t('Log out','Cerrar sesión'),variant:'logout'}))return;await api('/auth/logout','POST');clearVerificationReturn(state.user);rememberLoginReturn(null);retainPromo('');loginDestination=null;mentorshipDraft=null;selectedCoursePlan=null;removeUi(uiSession,'legwork_return_to_bag');clearAccountState();location.hash='#/';await navigate()}
if(button.hasAttribute('data-acknowledge-payment-review')){if(purchaseActionsKnown()&&commerceReview('payment')&&askConfirmation(t('Only continue after reviewing pending or confirmed payment attempts. Unlock payment controls without starting a payment?','Continúa solo después de revisar los intentos pendientes o confirmados. ¿Desbloquear los controles sin iniciar un pago?'))){forgetCommerceReview('payment');await account()}return}
if(button.dataset.paySingle){if(!purchaseActionsKnown()||commerceReview('payment')||paymentRequestPending||button.disabled||state.user?.role!=='student')return;const id=Number(button.dataset.paySingle);if(!Number.isSafeInteger(id)||id<=0)return;const user=state.user,hash=location.hash,tab=state.tab,isCurrent=()=>state.user===user&&location.hash===hash&&state.tab===tab&&button.isConnected;if(!rememberCommerceReview('payment',user))return;paymentRequestPending=true;button.disabled=true;button.setAttribute('aria-busy','true');try{const sent=await beginCheckout([id],{api,isCurrent,confirmAction});if(isCurrent()){forgetCommerceReview('payment',user);if(!sent)await account()}}catch(error){if(isCurrent()){if(!error.paymentUncertain&&error.status!==409)forgetCommerceReview('payment',user);await account();notice(error.message,'error')}}finally{paymentRequestPending=false;button.disabled=false;button.removeAttribute('aria-busy')}return}
if(button.dataset.resumePayment||button.id==='beginPayment'){if(!purchaseActionsKnown()||commerceReview('payment')||paymentRequestPending||button.disabled)return;const ids=[...document.querySelectorAll('[data-pay-order]:checked:not(:disabled)')].map(el=>Number(el.value));if(button.id==='beginPayment'&&!ids.length){notice('Select at least one pending order');return}const user=state.user,hash=location.hash,tab=state.tab;const isCurrent=()=>state.user===user&&location.hash===hash&&state.tab===tab&&button.isConnected;if(!rememberCommerceReview('payment',user))return;paymentRequestPending=true;button.disabled=true;button.setAttribute('aria-busy','true');try{const sent=button.dataset.resumePayment?await resumeCheckout(Number(button.dataset.resumePayment),{api,isCurrent,confirmAction}):await beginCheckout(ids,{api,isCurrent,confirmAction});if(isCurrent()){forgetCommerceReview('payment',user);if(!sent)await account()}}catch(error){if(isCurrent()){if(!error.paymentUncertain&&error.status!==409)forgetCommerceReview('payment',user);await account();notice(error.message,'error')}}finally{paymentRequestPending=false;button.disabled=false;button.removeAttribute('aria-busy');updatePaymentSelection()}return}
if(button.dataset.paymentAccount){state.tab=button.dataset.paymentAccount;location.hash='#/account';return}
if(button.dataset.paymentRefresh){if(button.disabled)return;button.disabled=true;const user=state.user,hash=location.hash;try{await renderPaymentStatus(Number(button.dataset.paymentRefresh),{api,layout,notice,t,schoolLinks:schoolPublicLinks,isCurrent:()=>state.user===user&&location.hash===hash&&button.isConnected})}finally{button.disabled=false}return}
if(button.hasAttribute('data-open-student-bag')){showCart();return}
if(button.dataset.landingSignIn){const id=Number(button.dataset.landingSignIn),item=state.lessons.find(l=>Number(l.id)===id);if(!item||state.user||item.playback_ready===false)return;beginLogin({hash:item.free?'#/study/'+id:'#/checkout?buy=lesson:'+id});return}
if(button.dataset.freeEnroll||button.dataset.landingUnlock){const id=Number(button.dataset.freeEnroll||button.dataset.landingUnlock),item=state.lessons.find(l=>Number(l.id)===id);if(!item?.free||item.playback_ready===false)return;ux.track('free_entry');if(state.user)location.hash='#/study/'+id;else beginLogin({hash:'#/study/'+id},true);return}
if(button.dataset.order){
 const id=Number(button.dataset.id),plan=button.dataset.plan||'self',course=state.courses.find(c=>Number(c.id)===id);
 if(!state.user){
  button.closest('#lessonAccessDialog')?.close();
  if(button.dataset.order==='course'&&course)beginLogin({hash:'#/'+courseRoute(course)+'#prices',plan:{id,plan}});
  else beginLogin({hash:'#/account'});
  notice(t('Log in to continue. Your purchase will not be submitted automatically.','Inicia sesión para continuar. La compra no se enviará automáticamente.'));return;
 }
 if(button.disabled||state.user.role!=='student')return;
 const user=state.user,hash=location.hash,kind=button.dataset.order,ref=kind+':'+id+(kind==='course'?':'+plan:''),current=()=>state.user===user&&location.hash===hash&&button.isConnected;
 const promoField=$('#coursePromoCode'),requestedCode=promoField?.value.trim()||'',sameCode=()=>$('#coursePromoCode')===promoField&&(promoField?.value.trim()||'')===requestedCode;
 const codeChanged=()=>{notice(t('Promo code changed. Review it and choose again.','El código promocional cambió. Revísalo y vuelve a elegir.'));return true};
 button.disabled=true;
 try{
  if(commerceReview('order',user)?.refs.includes(ref)){
   const dashboard=await api('/dashboard');if(!current()||!Array.isArray(dashboard?.orders))return;
   const existing=dashboard.orders.some(o=>o.kind===kind&&Number(o.item_id)===id&&(kind!=='course'||o.plan===plan)&&['pending','approved','paid'].includes(o.status));
   if(existing){notice(t('An existing request was found. Review Purchases before sending another.','Se encontró una solicitud existente. Revisa tus compras antes de enviar otra.'));location.hash='#/account?tab=orders';return}
   if(askConfirmation(t('No matching request was found, but an earlier request may still be processing. Unlock only after checking your purchases?','No se encontró una solicitud, pero la anterior podría seguir procesándose. ¿Desbloquear solo después de revisar tus compras?'))&&current())resolveOrderReview(user,[ref]);
   return;
  }
  if(kind==='course'&&plan==='guru'&&Number(button.dataset.displayGuruDays)>0&&!askConfirmation(t('Guru homework submission period: ','Plazo de entregas Guru: ')+Number(button.dataset.displayGuruDays)+' '+t('days after access is granted. Confirm purchase request?','días desde el acceso. ¿Confirmar solicitud?')))return;
  if(!current())return;
  const code=requestedCode;let promo={};
  if(code){const quote=await api('/discounts/quote','POST',{code,items:[{kind,id,plan}]});if(!current()||(!sameCode()&&codeChanged())||!askConfirmation(t('Discount','Descuento')+': '+money(quote.discount)+' · '+t('Total','Total')+': '+money(quote.total))||!current())return;promo={promo_code:quote.code,expected_total:quote.total}}
  if(!current()||(!sameCode()&&codeChanged()))return;
  if(kind==='course'){
   const shown=Number(button.dataset.displayPrice),shownPeriod=Number(button.dataset.displayGuruDays)||0;
   const outcome=await refreshCurrentCourseOffers(current);if(!current()||outcome==='stale')return;
   if(outcome!=='ready'){showCourseOfferUnavailable();return}
   const fresh=state.courses.find(c=>Number(c.id)===id),price=plan==='guru'?fresh?.guru_price:fresh?.price;
   if(!fresh||fresh.slug!==course?.slug||fresh.title!==course?.title||!['self','guru'].includes(plan)||price!==shown||(plan==='guru'&&(Number(fresh.guru_feedback_days)||0)!==shownPeriod)){
    const entered=promoField?.value||'';await navigate();if(state.user===user&&location.hash===hash&&$('#coursePromoCode'))$('#coursePromoCode').value=entered;if(state.user===user&&location.hash===hash)notice(t('The program has changed. Review its current offer before choosing again.','El programa ha cambiado. Revisa la oferta actual antes de volver a elegir.'));return
   }
  }
  if(!current()||(!sameCode()&&codeChanged()))return;
  if(kind==='course'){
   // Another tab or the school may have granted access since the pricing page
   // was loaded. Never send a newly ineligible or unverified course request.
   await loadCatalogAccess(user,current);if(!current()||(!sameCode()&&codeChanged()))return;
   const eligibility=coursePlanAccess(id,plan);
   if(eligibility!=='available'){
    const entered=promoField?.value||'';
    await navigate({courseAccessSnapshot:{user,hash,access:state.catalogAccess}});
    if(state.user===user&&location.hash===hash){
     if($('#coursePromoCode'))$('#coursePromoCode').value=entered;
     notice(eligibility==='owned'?explicitCopy(state.lang,'Your current access already includes this plan. Open your library to continue.','Tu acceso actual ya incluye este plan. Abre tu biblioteca para continuar.','Ваш поточний доступ уже включає цей тариф. Відкрийте бібліотеку, щоб продовжити.'):explicitCopy(state.lang,'Could not verify your current course access. Check it before purchasing.','No se pudo verificar tu acceso actual al curso. Compruébalo antes de comprar.','Не вдалося перевірити ваш поточний доступ до курсу. Перевірте його перед покупкою.'));
    }
    return;
   }
  }
  if(!rememberCommerceReview('order',user,[ref]))return;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);let result;
  try{result=await api('/orders','POST',{kind,item_id:id,plan,...(kind==='course'&&plan==='guru'?{expected_guru_days:Number(button.dataset.displayGuruDays)||0}:{}),...promo},{signal:controller.signal});if(!result||typeof result.message!=='string')throw Error('Purchase request not confirmed')}
  catch(error){
   if(controller.signal.aborted||!Number.isInteger(error.status)||error.status>=500){if(state.user===user){notice(t('We could not confirm your purchase request. Check Purchases before trying again.','No pudimos confirmar tu solicitud. Revisa tus compras antes de volver a intentarlo.'));if(current()){const link=document.createElement('a');link.className='btn btn-outline btn-small';link.href='#/account?tab=orders';link.textContent=t('View purchases','Ver compras');link.dataset.orderRecovery='true';button.parentElement.querySelector('[data-order-recovery]')?.remove();button.after(link)}}return}
   if(state.user===user)resolveOrderReview(user,[ref]);throw error;
  }finally{clearTimeout(timer)}
  if(state.user===user)resolveOrderReview(user,[ref]);if(!current())return;notice(result.message);button.closest('#lessonAccessDialog')?.close();state.tab='orders';location.hash='#/account?tab=orders'
 }finally{button.disabled=false}
 return
}
if(button.dataset.cart){if(catalogAccessUnknown()){notice(catalogAccessMessage());return}const id=Number(button.dataset.cart);const item=state.lessons.find(l=>l.id===id);if(!item||item.free||item.sale_paused===1||item.playback_ready===false||catalogOwned(item)){notice(t('This class is not available for purchase','Esta clase no está disponible para compra'));return}if(state.cart.includes(id)||state.bundleCart.some(bid=>state.bundles.find(b=>b.id===bid)?.lesson_ids.includes(id))){showCart();return}if(state.cart.length+state.bundleCart.length>=30){notice(t('Maximum 30 items per purchase request','Máximo 30 artículos por solicitud'));return}state.cart.push(id);updateCart();notice(publicLoc('Lesson added to bag','Clase añadida a la cesta','Урок додано в кошик'),'success');if(!button.closest('[data-shop-card]'))showCart()}
if(button.dataset.cartBundle){if(catalogAccessUnknown()){notice(catalogAccessMessage());return}const id=Number(button.dataset.cartBundle),b=state.bundles.find(x=>x.id===id);if(!b||!b.lesson_ids.length||b.lesson_ids.some(lid=>!state.lessons.some(l=>Number(l.id)===Number(lid)&&l.playback_ready!==false))){notice(t('Bundle unavailable','Paquete no disponible'));return}if(state.bundleCart.includes(id)){showCart();return}if(state.bundleCart.some(bid=>state.bundles.find(x=>x.id===bid)?.lesson_ids.some(lid=>b.lesson_ids.includes(lid)))){notice('This bundle overlaps another bundle already in your bag');return}const remaining=state.cart.filter(lid=>!b.lesson_ids.includes(lid));if(remaining.length+state.bundleCart.length>=30){notice(t('Maximum 30 items per purchase request','Máximo 30 artículos por solicitud'));return}state.cart=remaining;state.bundleCart.push(id);updateCart();notice(publicLoc('Complete bundle added to bag','Paquete añadido a la cesta','Комплект додано в кошик'),'success')}
if(button.id==='cartExplore'){
 if(state.user?.role==='student'){closeCart(false);if(location.hash!=='#/account?tab=explore'){e.preventDefault();location.hash='#/account?tab=explore'}else e.preventDefault();return}
 if(catalogKey()){e.preventDefault();closeCart();return}
 pendingCartCatalogFocus=true;closeCart(false);return;
}
if(button.classList.contains('cart-item-cover')){closeCart(false);return}
if(button.id==='cartRemoveOwned'){if(catalogAccessUnknown())return;cartUndo=null;const {owns,ownedBundle}=cartOwnership();state.cart=state.cart.filter(id=>!owns(state.lessons.find(l=>l.id===id)));state.bundleCart=state.bundleCart.filter(id=>{const b=state.bundles.find(b=>b.id===id);return !b||!ownedBundle(b)});updateCart();showCart();return}
if(button.id==='cartRetryAccess'){const hash=location.hash,user=state.user;if(!catalogAccessUnknown()||button.disabled)return;const expectedNavigation=navigationSequence+1;retainPromo($('#bagPromoCode')?.value||'');button.disabled=true;try{await navigate();if(state.user===user&&location.hash===hash&&navigationSequence===expectedNavigation)showCart()}finally{button.disabled=false}return}
if(button.id==='cartRetryCatalog'){const hash=location.hash;button.disabled=true;try{await ensurePublicData('shop');if(hash===location.hash&&$('#cartDrawer').classList.contains('open'))showCart()}finally{button.disabled=false}return}
if(button.id==='cartRemoveUnavailable'){if(catalogAccessUnknown()||!publicLoaded.has('lessons')||!publicLoaded.has('bundles'))return;cartUndo=null;state.cart=state.cart.filter(id=>state.lessons.some(l=>l.id===id&&l.playback_ready!==false&&l.sale_paused!==1));state.bundleCart=state.bundleCart.filter(id=>state.bundles.some(b=>b.id===id&&b.lesson_ids.every(lid=>state.lessons.some(l=>Number(l.id)===Number(lid)&&l.playback_ready!==false))));updateCart();showCart();return}
if(button.dataset.removeBundle||button.dataset.remove){
 const bundle=!!button.dataset.removeBundle,id=Number(bundle?button.dataset.removeBundle:button.dataset.remove);
 const items=bundle?state.bundleCart:state.cart;
 const index=items.indexOf(id);
 if(index<0)return;
 cartUndo={bundle,id,index,promo:$('#bagPromoCode')?.value??cartUndo?.promo??''};
 items.splice(index,1);updateCart();showCart({removedButton:button});return
}
if(button.id==='cartUndo'){
 if(!cartUndo||!$('#cartDrawer').classList.contains('open'))return;
 const {bundle,id,index,promo}=cartUndo;cartUndo=null;
 const items=bundle?state.bundleCart:state.cart;
 if(!items.includes(id))items.splice(Math.min(index,items.length),0,id);
 updateCart();showCart({promoOverride:$('#bagPromoCode')?.value??promo});
 const restored=$('#cartDrawer').querySelector('['+(bundle?'data-remove-bundle':'data-remove')+'="'+id+'"]');
 restored?.focus({preventScroll:true});return
}
if(button.dataset.watch){
 const id=Number(button.dataset.watch),item=state.lessons.find(l=>Number(l.id)===id);
 if(!state.user&&item&&!item.free&&!button.hasAttribute('data-lesson-sign-in')){location.hash='#/lesson/'+id;return}
 if(!state.user){beginLogin({hash:'#/study/'+id});if(item?.free)notice(t('Create a free account or log in to watch lessons.','Crea una cuenta gratuita o inicia sesión para ver las clases.'));return}
 if(location.hash==='#/study/'+id)await navigate();else location.hash='#/study/'+id;return
}

if(button.dataset.homeworkApproval){const [uid,lid]=button.dataset.homeworkApproval.split('-');const approved=button.dataset.approved==='true';if(!approved||await confirmAction('Confirm that this homework was personally reviewed and accepted?')){await api('/admin/homework/'+uid+'/'+lid+'/approve','POST',{approved});notice(approved?'Homework approved':'Approval withdrawn');await adminPanel()}return}
if(button.dataset.copyCertificate){await copyCertificateLink(button.dataset.copyCertificate,notice);return}
if(button.dataset.issueCertificate){if(button.disabled)return;const [user_id,course_id]=button.dataset.issueCertificate.split('-');if(!await confirmAction(t('Issue a permanent certificate for this student? All lesson requirements have been approved.','¿Emitir un certificado permanente? Todos los requisitos están aprobados.')))return;button.disabled=true;try{const result=await api('/admin/certificates/issue','POST',{user_id:Number(user_id),course_id:Number(course_id)});button.closest('dialog')?.close();notice(t('Certificate issued','Certificado emitido')+': '+result.certificate.serial);await adminPanel()}finally{button.disabled=false}return}
if(button.dataset.revokeCertificate){if(button.disabled)return;const reason=await askReason(t('Reason for revoking this certificate (visible only to administrators):','Motivo de revocación (solo administradores):'));if(reason===null||!await confirmAction(t('Revoke this certificate permanently?','¿Revocar este certificado permanentemente?')))return;button.disabled=true;try{await api('/admin/certificates/'+button.dataset.revokeCertificate+'/revoke','POST',{reason});button.closest('dialog')?.close();notice(t('Certificate revoked','Certificado revocado'));await adminPanel()}finally{button.disabled=false}return}
if(button.dataset.approve){if(await confirmAction('Confirm payment was independently verified?')){await api('/admin/orders/'+button.dataset.approve+'/approve','POST');notice('Order approved');await adminPanel()}}
if(button.dataset.pay){if(await confirmAction('Confirm real payment verified outside the site?')){await api('/admin/mentorships/'+button.dataset.pay+'/verify-payment','POST');notice('Marked paid');await adminPanel()}}
if(button.dataset.category){const next='#/shop?category='+encodeURIComponent(button.dataset.category);if(location.hash===next)await navigate();else location.hash=next;return}

if(button.id==='cartContinueShopping'){closeCart();return}
if(button.id==='editCheckoutBag'){showCart();return}
if(button.id==='requestCart'){if(button.disabled||catalogAccessUnknown()||!publicLoaded.has('lessons')||!publicLoaded.has('bundles'))return;const promo=$('#bagPromoCode')?.value.trim()||'';retainPromo(promo);closeCart(false);if(location.hash==='#/checkout'){const user=state.user,hash=location.hash;await checkoutPage(()=>state.user===user&&location.hash===hash,{promo,promoOpen:Boolean(promo)||checkoutPresentation()?.promoOpen})}else location.hash='#/checkout';return}
if(button.id==='continueCheckout'){
 if(cartRequestPending||!state.checkoutReady||!validCheckoutConfig(state.checkoutConfig)||!checkoutActive()||($('#checkoutTerms')&&!$('#checkoutTerms').checked))return;
 cartUndo=null;$('#cartUndo')?.closest('.cart-unavailable')?.remove();
 if(!state.user){loginDestination=null;mentorshipDraft=null;writeUi(uiSession,'legwork_return_to_bag','1');location.hash='#/login';notice('Log in to request purchase');return}
 if(button.disabled)return;
 const direct=directCheckout(),checkoutHash=location.hash,promoField=$('#checkoutPromoCode'),requestedCode=promoField?.value.trim()||'',sameCode=()=>$('#checkoutPromoCode')===promoField&&(promoField?.value.trim()||'')===requestedCode;if(!direct&&new URLSearchParams(checkoutHash.split('?')[1]||'').has('buy'))return;
 const items=direct?(direct.kind==='lesson'?[direct.id]:[]):state.cart.slice(),packages=direct?(direct.kind==='bundle'?[direct.id]:[]):state.bundleCart.slice();
 if(!items.length&&!packages.length){notice('Your bag is empty');return}
 button.disabled=true;cartRequestPending=true;const revision=cartRevision;
 try{
 const user=state.user,current=()=>state.user===user&&button.isConnected&&checkoutActive()&&location.hash===checkoutHash&&(direct||(revision===cartRevision&&JSON.stringify(items)===JSON.stringify(state.cart)&&JSON.stringify(packages)===JSON.stringify(state.bundleCart)));
 const displayed=state.checkoutRenderedItems,selection=[...items.map(id=>'lesson:'+id),...packages.map(id=>'bundle:'+id)];
 if(state.checkoutDisplayedHash!==checkoutHash||!Array.isArray(displayed)||JSON.stringify(displayed.map(r=>r.kind+':'+r.id))!==JSON.stringify(selection)){await checkoutPage(()=>state.user===user&&location.hash===checkoutHash,{promo:promoField?.value||'',termsChecked:$('#checkoutTerms')?.checked});return}
 const prices=displayed.map(({kind,id,amount})=>({kind,id,amount})),partialCounts=packages.map(id=>displayed.find(r=>r.kind==='bundle'&&r.id===id)?.ownedCount||0);
 const [dashboard]=await Promise.all([api('/dashboard'),refreshPublicCatalog(current)]);
 if(!current())return;
 if(!Array.isArray(dashboard?.enrollments)||!Array.isArray(dashboard?.lessonAccess)){await checkoutPage(()=>state.user===user&&location.hash===checkoutHash,{promo:promoField?.value||'',termsChecked:$('#checkoutTerms')?.checked});return}
 state.dashboard=dashboard;state.catalogAccess=null;
 const {owns,ownedBundle}=cartOwnership();
 const changed=prices.some(ref=>{const current=(ref.kind==='lesson'?state.lessons:state.bundles).find(item=>item.id===ref.id);return !current||current.price!==ref.amount||(ref.kind==='lesson'?(current.playback_ready===false||current.sale_paused===1||owns(current)):!bundlePlayable(current)||ownedBundle(current))});
 const ownershipChanged=packages.some((id,i)=>state.bundles.find(b=>b.id===id)?.lesson_ids.filter(id=>owns(state.lessons.find(l=>Number(l.id)===Number(id)))).length!==partialCounts[i]);
 if(changed||ownershipChanged){await checkoutPage(()=>state.user===user&&location.hash===checkoutHash,{promo:promoField?.value||'',termsChecked:$('#checkoutTerms')?.checked});notice(t('Your bag has changed. Review current prices and access before confirming.','Tu cesta ha cambiado. Revisa los precios y el acceso antes de confirmar.'));return}
 if(!sameCode()){notice(t('Promo code changed. Review it and choose again.','El código promocional cambió. Revísalo y vuelve a elegir.'));return}
 const code=requestedCode;let promo={};if(code){const quote=await api('/discounts/quote','POST',{code,items:prices});if(user!==state.user||!checkoutActive()||location.hash!==checkoutHash||(!direct&&(revision!==cartRevision||JSON.stringify(items)!==JSON.stringify(state.cart)||JSON.stringify(packages)!==JSON.stringify(state.bundleCart))))return;if(!sameCode()){notice(t('Promo code changed. Review it and choose again.','El código promocional cambió. Revísalo y vuelve a elegir.'));return}if(!checkoutQuoteKnown(quote,prices.reduce((sum,ref)=>sum+ref.amount,0),code))throw checkoutQuoteUnknown();if(!askConfirmation(t('Discount','Descuento')+': '+money(quote.discount)+' · '+t('Total','Total')+': '+money(quote.total)))return;promo={promo_code:quote.code,expected_total:quote.total}}
 const online=state.checkoutConfig?.enabled===true;
 if(user!==state.user||!button.isConnected||!checkoutActive()||location.hash!==checkoutHash||!state.checkoutReady||(!direct&&(revision!==cartRevision||JSON.stringify(items)!==JSON.stringify(state.cart)||JSON.stringify(packages)!==JSON.stringify(state.bundleCart))))return;
 if(!sameCode()){notice(t('Promo code changed. Review it and choose again.','El código promocional cambió. Revísalo y vuelve a elegir.'));return}
 if($('#checkoutTerms')&&!$('#checkoutTerms').checked)return;
 const reviewKeys=prices.map(ref=>ref.kind+':'+ref.id);if(!rememberCommerceReview('order',user,reviewKeys))return;
 const writeController=new AbortController(),writeTimeout=setTimeout(()=>writeController.abort(),30000);let result;
 try{result=await api('/orders/batch','POST',{lesson_ids:items,bundle_ids:packages,expected_prices:prices,...promo},{signal:writeController.signal});if(!Array.isArray(result?.orders)||!result.orders.length)throw Error('Purchase request not confirmed')}
 catch(error){
  if(writeController.signal.aborted||!Number.isInteger(error.status)||error.status>=500){
   if(state.user===user){state.checkoutReady=false;if(checkoutActive()&&location.hash===checkoutHash)await checkoutPage(()=>state.user===user,{promo:$('#checkoutPromoCode')?.value||'',termsChecked:$('#checkoutTerms')?.checked});notice(t('We could not confirm your purchase request. Check Purchases before trying again.','No pudimos confirmar tu solicitud de compra. Revisa tus compras antes de volver a intentarlo.'))}
   return;
  }
  if(state.user===user)resolveOrderReview(user,reviewKeys);throw error;
 }finally{clearTimeout(writeTimeout)}
 if(user!==state.user)return;resolveOrderReview(user,reviewKeys);const stillInBag=checkoutActive()&&location.hash===checkoutHash;if(!direct){state.cart=state.cart.filter(id=>!items.includes(id));state.bundleCart=state.bundleCart.filter(id=>!packages.includes(id));updateCart();retainPromo('')}notice(result.message);if(stillInBag){
  const active=()=>state.user===user&&checkoutActive()&&location.hash===checkoutHash;
  if(online&&!commerceReview('payment',user)&&rememberCommerceReview('payment',user)){
   try{const sent=await beginCheckout(result.orders.map(o=>o.id),{api,confirmAction,directLessonId:direct?.kind==='lesson'?direct.id:null,isCurrent:active});if(!active())return;forgetCommerceReview('payment',user);if(sent)return}
   catch(error){if(!active())return;if(!error.paymentUncertain&&error.status!==409)forgetCommerceReview('payment',user);notice(error.message,'error')}
  }
  if(active()){state.tab='orders';location.hash='#/account?tab=orders'}
 }}
 catch(error){if(/catalog prices changed/i.test(error.rawMessage||error.message)){await refreshPublicCatalog();if(checkoutActive())await checkoutPage()}throw error}
 finally{cartRequestPending=false;if(button.isConnected)button.disabled=!state.checkoutReady}
 return
}
}catch(err){notice(err.message,'error')}}
document.addEventListener('change',e=>{
 if(e.target?.matches?.('[data-pay-order]'))updatePaymentSelection();
 const previewForm=e.target?.closest?.('form[data-lesson-preview]');
 if(previewForm)updateAdminLessonPreview(previewForm);
 
});
document.addEventListener('toggle',e=>{if(!e.target?.isConnected)return;if(e.target.matches?.('.lab-outcome-details'))syncCurriculumPreviews(e.target);else if(e.target.matches?.('.course-curriculum-group,.course-curriculum-lesson'))syncCurriculumPreviews(e.target.closest('#courseProgramAccordion'))},true);
document.addEventListener('toggle',e=>{if(e.target?.matches?.('details.admin-edit-lesson')&&e.target.open)updateAdminLessonPreview(e.target.querySelector('form[data-lesson-preview]'))},true);
document.addEventListener('click',action);
const pendingSimpleForms=new WeakSet();
const simpleFormIds=new Set(['forgotPasswordForm','resetPasswordForm','subscribeForm','footerSubscribeForm','bookSubscribeForm','unsubscribeForm','revokeSessionsForm','manageDeviceForm','deletionRequestForm','profileForm','passwordForm','progressForm']);
document.addEventListener('submit',async e=>{
 const form=e.target;
 if(e.defaultPrevented||form.method==='dialog')return;
 if(!simpleFormIds.has(form.id)){await action(e);return}
 e.preventDefault();if(pendingSimpleForms.has(form))return;
 const submit=e.submitter||form.querySelector('button[type="submit"],button:not([type])');
 if(submit?.disabled)return;
 pendingSimpleForms.add(form);form.setAttribute('aria-busy','true');if(submit)submit.disabled=true;
 try{
  if(form.id==='progressForm'){const d=formData(form);await api('/progress/'+d.lesson_id,'POST',{completed:true,homework_url:d.homework_url});notice('Progress saved')}
  else await action(e);
 }catch(err){notice(err.message,'error')}
 finally{pendingSimpleForms.delete(form);form.removeAttribute('aria-busy');if(submit)submit.disabled=false}
});
if($('#menuBtn'))$('#menuBtn').onclick=()=>setMobileMenu(!$('#nav')?.classList.contains('open'));
$('#nav')?.addEventListener('click',e=>{
 const link=e.target.closest('a');
 if(!link)return;
 const mobileOpen=e.currentTarget.classList.contains('open');
 setMobileMenu(false);
 if(mobileOpen&&!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)$('#app').focus({preventScroll:true});
});
document.addEventListener('click',e=>{if($('#nav')?.classList.contains('open')&&!e.target.closest('.header'))setMobileMenu(false);if(!e.target.closest('.header-course-menu')){$('.header-course-menu')?.classList.remove('is-open');$('#courseMenuToggle')?.setAttribute('aria-expanded','false')}});
$('#cartBtn').onclick=async()=>{const route=location.hash;showCart();if(state.cart.length+state.bundleCart.length&&(!publicLoaded.has('lessons')||!publicLoaded.has('bundles'))){const retry=$('#cartRetryCatalog');if(retry)retry.disabled=true;try{await ensurePublicData('shop');if(route===location.hash&&$('#cartDrawer').classList.contains('open'))showCart()}finally{if(retry?.isConnected)retry.disabled=false}}};$('#closeCart').onclick=()=>closeCart();$('#shade').onclick=()=>closeCart();
document.addEventListener('keydown',e=>{
 const drawer=$('#cartDrawer');
 if(e.key==='Escape'){
  if(drawer.classList.contains('open')){e.preventDefault();closeCart();return}
  if($('#shopFilterPanel')?.classList.contains('is-open')){e.preventDefault();closeShopFilters();return}
   if($('.header-course-menu')?.classList.contains('is-open')){$('.header-course-menu').classList.remove('is-open');$('#courseMenuToggle')?.setAttribute('aria-expanded','false');$('#courseMenuToggle')?.focus();return}
   if($('#nav')?.classList.contains('open')){setMobileMenu(false);$('#menuBtn')?.focus()}
 }
 const modal=drawer.classList.contains('open')?drawer:$('#shopFilterPanel.is-open');
 if(e.key==='Tab'&&modal){
  const focusables=[...modal.querySelectorAll('a[href],button:not([disabled]),summary,input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el=>el.getClientRects().length);
  if(!focusables.length){e.preventDefault();modal.focus();return}
  const first=focusables[0],last=focusables.at(-1);
  if(e.shiftKey&&(document.activeElement===first||!modal.contains(document.activeElement))){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&(document.activeElement===last||!modal.contains(document.activeElement))){e.preventDefault();first.focus()}
 }
});

const mobileNavQuery=matchMedia('(max-width:1080px)');
function syncMobileNavOrder(){
 const nav=$('#nav'),toggle=$('#menuBtn');
 if(!nav||!toggle?.parentElement)return;
 const actions=toggle.parentElement.querySelector('.actions');
 if(mobileNavQuery.matches){
  if(toggle.nextElementSibling!==nav)toggle.after(nav);
 }else{
  setMobileMenu(false);
  if(actions&&nav.nextElementSibling!==actions)actions.before(nav);
 }
}
syncMobileNavOrder();
mobileNavQuery.addEventListener('change',syncMobileNavOrder);
document.addEventListener('focusin',e=>{
 const nav=$('#nav');
 if(nav?.classList.contains('open')&&e.target!==$('#menuBtn')&&!nav.contains(e.target))setMobileMenu(false);
});
const languageLoadError=lang=>lang==='es'?'No se pudo cargar la traducción al español. Actualiza la página y vuelve a intentarlo.':'The translation could not load. Refresh the page and try again.';
let languageSelection=0;
async function selectLanguage(next){
 if(!supportsLanguage(next))return;
 const selection=++languageSelection;
 if(next===state.lang)return;
 const restore=()=>{const select=$('#studentLanguage')||document.querySelector('#studioGeneralForm [name="language"]');if(select)select.value=state.lang};
 try{await loadLanguage(next)}catch{if(selection===languageSelection){restore();notice(languageLoadError(next))}return}
 if(selection!==languageSelection)return;
 if(!confirmEditorLeave()){restore();return}
 const fullRoute=currentRoute();state.lang=next;writeUi(uiLocal,'legwork_lang',state.lang);
 const route=fullRoute.split(/[?#]/)[0];
 const path=publicRoutePath(route);
 if(path&&isLocalizedPublicRoute(route)&&(!location.hash.startsWith('#/')||indexPermission)){location.assign(path);return}
 navigate();
}

document.addEventListener('error',e=>{if(e.target.matches?.('.student-library-cover img'))e.target.remove()},true);
document.addEventListener('input',e=>{if(e.target.id!=='studentLibrarySearch')return;state.librarySearch=e.target.value.slice(0,120);refreshStudentLibrary()});
document.addEventListener('change',e=>{if(e.target.id==='studentLanguage'){selectLanguage(e.target.value);return}if(e.target.matches('.admin-bulk-lesson-check')){if(bulkLessonChecks(true).filter(input=>input.checked).length>50){e.target.checked=false;notice(t('Maximum 50 lessons per operation','Máximo 50 clases por operación'));}updateAdminBulkSelection();return;}if((e.target.id==='adminLessonStatus'||e.target.id==='adminLessonCourse')){updateAdminLessonFilter();return}if(e.target.id==='mentorshipPackage'){$('#deepFields')?.classList.toggle('hidden',e.target.value!=='Deep');writeUi(uiSession,'legwork_package',e.target.value)}if(e.target.id==='shopSort'){const p=new URLSearchParams(location.hash.split('?')[1]||'');e.target.value==='recommended'?p.delete('sort'):p.set('sort',e.target.value);refreshShopFilter(p,e.target);return}if(['filterCategory','filterLevel','filterKind','filterTeacher','filterEquipment','filterFocus','filterDuration'].includes(e.target.id)){const p=new URLSearchParams(location.hash.split('?')[1]||'');const key={filterCategory:'category',filterLevel:'level',filterKind:'kind',filterTeacher:'teacher',filterEquipment:'equipment',filterFocus:'focus',filterDuration:'duration'}[e.target.id];e.target.value?p.set(key,e.target.value):p.delete(key);refreshShopFilter(p,e.target);}});document.addEventListener('input',e=>{const previewForm=e.target?.closest?.('form[data-lesson-preview]');if(previewForm)updateAdminLessonPreview(previewForm);if(e.target.id==='adminLessonSearch'){updateAdminLessonFilter();return}if(e.target.id!=='shopSearch'||e.isComposing)return;clearTimeout(shopSearchTimer);const value=e.target.value,input=e.target;syncShopSearchClear();shopSearchTimer=setTimeout(()=>{if(input.isConnected&&input.value===value&&catalogKey())applyShopSearch(value,false)},300)});bindShopSearchComposition(document,{cancelPending:()=>clearTimeout(shopSearchTimer),applySearch:applyShopSearch});document.querySelector('.skip-link')?.addEventListener('click',e=>{e.preventDefault();$('#app').focus()});window.addEventListener('hashchange',event=>{
 const before=new URL(event.oldURL).hash,after=new URL(event.newURL).hash;
 if(!state.user&&/^#\/(?:login|register)(?:\?|$)/.test(before)&&!/^#\/(?:login|register|forgot-password|reset-password)(?:\/|\?|$)/.test(after)){loginDestination=null;rememberLoginReturn(null)}
 const group=studioRoute(after),workspace=$('#adminMount');
 const mentor=document.querySelector('#studentMentorshipForm');
 if(before!==after&&mentor?._hasUnsavedMentorshipRequest?.()&&!mentor._confirmMentorshipLeave?.()){history.replaceState(history.state,'',event.oldURL);return}
 const homeworkSheet=document.querySelector('#homeworkSheet[open]');
 if(before!==after&&homeworkSheet&&!homeworkSheet._closeHomeworkSheet?.()){history.replaceState(history.state,'',event.oldURL);return}
 const quickLesson=document.querySelector('#quickLessonDialog[open]');
 if(before!==after&&quickLesson&&!quickLesson._closeQuickLesson?.()){history.replaceState(history.state,'',event.oldURL);return}
 if(group&&studioRoute(before)&&workspace?._activateStudio&&state.user?.role==='admin'){
  workspace._activateStudio(group,{route:false,scroll:true});
  const active=workspace.dataset.activeGroup;
  if(active!==group){
   history.replaceState(history.state,'',studioRoute(before)===active?event.oldURL:'/#/admin/'+active);
   return;
  }
  workspace._lastContextEdit=null;focusStudioTarget(workspace);return
 }
 if(before!==after&&(dirtyAdminEditors().length||document.querySelector('.study-content')?._hasUnsavedStudy?.())&&!confirmEditorLeave()){history.replaceState(history.state,'',event.oldURL);return}
 clearTimeout(shopSearchTimer);
 const match=after.match(/^(#\/(?:course(?:\/[a-z0-9-]+)?|mentorship))#(prices|request)$/);
 if(match&&before.split('#').slice(0,2).join('#')===match[1]&&document.getElementById(match[2])){
  scrollPublicSection(after);
  return;
 }
 navigate();
});
document.addEventListener('click',e=>{const anchor=e.target.closest('a[href="#/course#prices"],a[href^="#/course/"][href$="#prices"],a[href="#/mentorship#request"]');if(!anchor)return;if(location.hash===anchor.getAttribute('href')){e.preventDefault();scrollPublicSection(anchor.getAttribute('href'))}});
init();
