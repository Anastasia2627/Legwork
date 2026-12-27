import {loadYouTubeApi,youtubeEmbedUrl,youtubeErrorKind,YOUTUBE_FRAME_SANDBOX} from './youtube-player.js?v=3';
import {apiErrorMessage} from './error-messages.js?v=20261209-playback';
import {headerMarkup,headerIcon,schoolBrand} from './workspace-header.js?v=20261226-module-coherence2';
import {icon,iconElement} from './ui-icons.js?v=20261213-tag';
import {skeletonMarkup} from './skeletons.js?v=20261226-purchases1';
import {medal} from './student-workspace.js?v=20261227-profile-dialog-reset1';
import {translateText} from './i18n-runtime.js?v=20261227-enes1';
import {homeworkReviewTimestamp} from './student-homework-model.js?v=1';
/**
 * Student lesson workspace: two-column desktop player, collapsible mobile syllabus.
 * Lesson metadata and individual playback grants are issued by separate authorized APIs.
 */
import {mountPracticeTools} from './practice-tools.js?v=20261226-clock1';
import {mountPracticeMode} from './practice-mode.js?v=2';
const htmlEscape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const el=(tag,attrs,children)=>{
 const element=document.createElement(tag);
 for(const [key,value] of Object.entries(attrs||{})){
  if(key==='text')element.textContent=value;
  else if(key==='className')element.className=value;
  else if(key==='id')element.id=value;
  else element.setAttribute(key,value);
 }
 if(children)for(const child of children)element.append(child);
 return element;
};

// Local controls use the official API; the iframe is not a direct interaction surface.
// YouTube attribution may still be rendered by the provider. This is not DRM.
function mountLessonControls(host,frame,label,lang){
 const shell=el('div',{className:'lgw-player-shell'});
 const viewport=el('div',{className:'lgw-player-viewport'});
 const bar=el('div',{className:'lgw-player-controls'});
 const local=(en,es,uk)=>lang==='uk'?uk:label(en,es);
 const describe=(node,text)=>{node.setAttribute('aria-label',text);node.title=text};
 const paint=(node,name,text)=>{
  if(node.dataset.playerIcon!==name){node.replaceChildren(iconElement(name,18));node.dataset.playerIcon=name}
  if(node.getAttribute('aria-label')!==text)describe(node,text);
 };
 const button=className=>el('button',{type:'button',className,'data-no-action-icon':''});
 const play=button('lgw-player-play'),mute=button('lgw-player-mute'),full=button('lgw-player-expand');
 const seek=el('input',{className:'lgw-player-seek',type:'range',min:'0',max:'100',step:'0.1',value:'0','aria-label':local('Seek','Posición de reproducción','Позиція відео')});
 const speed=el('select',{className:'lgw-player-speed','data-unstyled-field':'','aria-label':local('Playback speed','Velocidad de reproducción','Швидкість відтворення')});
 for(const rate of [.5,.75,1,1.25,1.5,2]){const o=el('option',{value:String(rate),text:rate+'×'});speed.append(o)}speed.value='1';
 const preferredRate=()=>{try{return Number(localStorage.getItem('legwork_playback_rate'))||1}catch{return 1}};
 const clock=el('span',{text:'0:00 / 0:00',className:'lgw-player-clock'});
 const volume=el('input',{className:'lgw-player-volume',type:'range',min:'0',max:'100',value:'100','aria-label':local('Volume','Volumen','Гучність')});
 let player=null,dragging=false,disposed=false,inFlight=false,expanded=false;
 const madeInert=[];
 const stamp=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
 const sync=()=>{if(!player)return;try{
  const d=player.getDuration()||0,t=player.getCurrentTime()||0;
  if(!dragging){seek.max=String(d||100);seek.value=String(t);seek.setAttribute('aria-valuetext',stamp(t)+' / '+stamp(d))}
  clock.textContent=stamp(t)+' / '+stamp(d);
  const actualRate=String(player.getPlaybackRate());if([...speed.options].some(o=>o.value===actualRate&&!o.disabled))speed.value=actualRate;
  const playing=player.getPlayerState()===1,muted=player.isMuted();
  paint(play,playing?'pause':'play',playing?local('Pause','Pausa','Пауза'):local('Play','Reproducir','Відтворити'));
  paint(mute,muted?'volume-x':'volume-2',muted?local('Unmute','Activar sonido','Увімкнути звук'):local('Mute','Silenciar','Вимкнути звук'));
 }catch{}};
 const enable=ready=>{for(const control of [play,mute,seek,speed,volume])control.disabled=!ready};
 paint(play,'play',local('Play','Reproducir','Відтворити'));paint(mute,'volume-2',local('Mute','Silenciar','Вимкнути звук'));
 enable(false);
 play.onclick=()=>{if(player)player.getPlayerState()===1?player.pauseVideo():player.playVideo()};
 mute.onclick=()=>{if(player){player.isMuted()?player.unMute():player.mute();sync()}};
 seek.oninput=()=>{dragging=true;seek.setAttribute('aria-valuetext',stamp(Number(seek.value))+' / '+stamp(Number(seek.max)))};
 seek.onchange=()=>{if(player)player.seekTo(Number(seek.value),true);dragging=false};
 seek.onblur=()=>{dragging=false};
 volume.oninput=()=>{if(player){player.setVolume(Number(volume.value));if(Number(volume.value)>0)player.unMute();sync()}};
 speed.onchange=()=>{if(player){const rate=Number(speed.value);player.setPlaybackRate(rate);try{localStorage.setItem('legwork_playback_rate',String(rate))}catch{}}};
 const skipBack=button('lgw-player-skip'),skipForward=button('lgw-player-skip');
 for(const [control,delta] of [[skipBack,-10],[skipForward,10]]){control.textContent=(delta<0?'−':'+')+'10';describe(control,delta<0?local('Back 10 seconds','Retroceder 10 segundos','Назад на 10 секунд'):local('Forward 10 seconds','Avanzar 10 segundos','Вперед на 10 секунд'));control.disabled=true;control.onclick=()=>{if(player){player.seekTo(Math.max(0,Math.min(player.getDuration()||0,player.getCurrentTime()+delta)),true);sync()}}}
 const nativeActive=()=>(document.fullscreenElement||document.webkitFullscreenElement)===shell;
 const exitNative=()=>Promise.resolve((document.exitFullscreen||document.webkitExitFullscreen)?.call(document));
 const updateFull=()=>{
  const active=nativeActive()||expanded;
  paint(full,active?'x':'maximize',active?local('Exit fullscreen','Salir de pantalla completa','Вийти з повноекранного режиму'):local('Fullscreen','Pantalla completa','На весь екран'));
 };
 const setExpanded=on=>{
  expanded=on;
  shell.classList.toggle('is-expanded',on);
  document.documentElement.classList.toggle('lgw-player-scroll-lock',on);
  if(on){
   shell.setAttribute('role','dialog');shell.setAttribute('aria-modal','true');
   shell.setAttribute('aria-label',local('Video player','Reproductor','Відеоплеєр'));
   for(let node=shell;node.parentElement&&node!==document.body;node=node.parentElement){
    for(const sibling of node.parentElement.children){
     if(sibling!==node&&sibling instanceof HTMLElement&&!sibling.inert&&!['SCRIPT','STYLE','LINK'].includes(sibling.tagName)){sibling.inert=true;madeInert.push(sibling)}
    }
   }
  }else{
   for(const sibling of madeInert.splice(0))sibling.inert=false;
   for(const attr of ['role','aria-modal','aria-label'])shell.removeAttribute(attr);
  }
  updateFull();
  if(!disposed)full.focus({preventScroll:true});
 };
 const onKey=e=>{
  if(!expanded)return;
  if(e.key==='Escape'){e.preventDefault();setExpanded(false)}
  if(e.key==='Tab'){
   const stops=Array.from(bar.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')).filter(node=>node.getClientRects().length);
   const end=e.shiftKey?stops[0]:stops.at(-1);
   if(e.target===end){e.preventDefault();(e.shiftKey?stops.at(-1):stops[0])?.focus()}
  }
 };
 full.onclick=async()=>{
  if(inFlight||disposed)return;
  if(expanded){setExpanded(false);return}
  inFlight=true;
  try{
   if(nativeActive()){await exitNative();return}
   const request=shell.requestFullscreen||shell.webkitRequestFullscreen;
   if(request&&(document.fullscreenEnabled??document.webkitFullscreenEnabled)!==false){
    try{await request.call(shell)}catch{/* Embedded browsers can deny native fullscreen. */}
   }
   if(disposed){if(nativeActive())await exitNative();return}
   if(!nativeActive())setExpanded(true);
  }catch{}finally{inFlight=false;updateFull()}
 };
 updateFull();
 document.addEventListener('fullscreenchange',updateFull);
 document.addEventListener('webkitfullscreenchange',updateFull);
 shell.addEventListener('keydown',onKey);
 frame.tabIndex=-1;
 viewport.append(frame);bar.append(seek,skipBack,play,skipForward,mute,volume,clock,speed,full);shell.append(viewport,bar);host.replaceChildren(shell);host.classList.add('lgw-custom-player');
 const interval=setInterval(sync,300);
 return {
  ready(p){player=p;enable(true);try{const rates=p.getAvailablePlaybackRates();for(const option of speed.options)option.disabled=!rates.includes(Number(option.value));volume.value=String(p.getVolume());const rate=preferredRate();if(rates.includes(rate)){p.setPlaybackRate(rate);speed.value=String(rate)}skipBack.disabled=false;skipForward.disabled=false}catch{}sync()},
  destroy(){
   disposed=true;clearInterval(interval);if(expanded)setExpanded(false);
   document.removeEventListener('fullscreenchange',updateFull);document.removeEventListener('webkitfullscreenchange',updateFull);
   if(nativeActive())exitNative().catch(()=>{});
   host.classList.remove('lgw-custom-player');
  }
 };
}

let studyRenderSequence=0,studyRequestSequence=0;
// One in-memory client identity per document, not per lesson render. A new
// tab still gets a distinct ID; no identity is persisted or shared.
let playbackClientId;
const documentPlaybackClient=()=>playbackClientId??=(crypto.randomUUID().replaceAll('-',''));
export async function renderStudy(id,{api,layout,notice,lang,practice,teacherPortrait='',isCurrent=()=>true,focusInitialTab=true,beforeReplace=()=>{}}){
 const studyHash=window.location.hash,studyPath='#/study/'+id;
 if(!isCurrent()||studyHash.split('?')[0]!==studyPath)return;
 const wantsHomework=studyHash===studyPath+'?tab=homework';
 const request=++studyRequestSequence;
 const requestCurrent=()=>request===studyRequestSequence&&isCurrent()&&window.location.hash===studyHash;
 let model;
 try{model=await api('/learning/'+encodeURIComponent(id))}catch(error){if(requestCurrent())throw error;return}
 if(!requestCurrent())return;
 beforeReplace();
 const version=++studyRenderSequence;
 const currentView=()=>version===studyRenderSequence&&isCurrent()&&window.location.hash===studyHash;
 document.querySelector('.study-content')?._releasePlayback?.();
 const l=model.lesson,course=model.course,lessons=model.syllabus;
 const showSyllabus=course.tier!=='none'&&lessons.length>1;
 const guru=course.tier==='guru';
 const freeLesson=l.free===true&&course.tier==='none';
 const displayTitle=freeLesson?l.title.replace(/\s*\(Free Demo\)\s*$/i,''):l.title;
 practice?.visit('studied',Number(l.id));practice?.activity?.record('opened',Number(l.id));
 const index=lessons.findIndex(x=>x.id===l.id);
 const accessible=lessons.filter(x=>x.accessible===true);
 const done=accessible.filter(x=>x.completed===true).length;
 const percent=accessible.length?Math.round(done/accessible.length*100):0;
 const prev=showSyllabus&&index>=0?lessons.slice(0,index).reverse().find(x=>x.accessible===true):null;
 const next=showSyllabus&&index>=0?lessons.slice(index+1).find(x=>x.accessible===true):null;
 const spanish=lang==='es';
 const feedbackExpiry=course.guru_feedback_expires_at,feedbackExpired=Number.isFinite(feedbackExpiry)&&feedbackExpiry<=Date.now();
 const privateHomework=typeof l.homework_url==='string'&&l.homework_url.startsWith('/api/learning/homework-files/');
 const feedbackTime=typeof l.reviewed_at==='number'&&l.reviewed_at>0?l.reviewed_at:typeof l.reviewed_at==='string'&&l.reviewed_at.trim()?homeworkReviewTimestamp(l.reviewed_at):NaN;
 const feedbackDate=Number.isFinite(feedbackTime)&&Number.isFinite(new Date(feedbackTime).getTime())?new Intl.DateTimeFormat(lang||'en',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(feedbackTime)):'';
 const content=l.content||{};
 const label=(en,es)=>spanish?es:lang==='uk'?translateText(en,'uk'):en;
 const classCopy=(en,es,uk)=>lang==='uk'?uk:label(en,es);
 const durationLabel=value=>(typeof value==='number'||(typeof value==='string'&&value.trim()))&&Number.isFinite(Number(value))&&Number(value)>0?Number(value)+(lang==='uk'?' хв':' min'):'';
 const groupNames={prestart:classCopy('Prestart','Preparación','Підготовка'),tutorial:classCopy('Tutorial program','Programa de tutoriales','Програма уроків'),unassigned:classCopy('Lessons','Clases','Уроки')};
 const rowStatus=row=>row.accessible===false?classCopy('Locked','Bloqueada','Заблоковано')+(row.completed===true?' · '+classCopy('Completed','Completada','Завершено'):''):row.accessible!==true?classCopy('Access status unavailable','Acceso no disponible','Статус доступу недоступний'):row.completed===true?classCopy('Completed','Completada','Завершено'):row.completed===false?classCopy('To complete','Por completar','До завершення'):classCopy('Completion status unavailable','Estado de finalización no disponible','Статус завершення недоступний');
 const hasGroups=lessons.some(row=>row.curriculum_group&&row.curriculum_group!=='unassigned');
 const groups=[];
 for(const [ordinal,row] of lessons.entries()){
  const group=row.curriculum_group||'unassigned',prevGroup=groups.at(-1);
  if(!prevGroup||prevGroup.group!==group)groups.push({group,rows:[]});
  const current=row.id===l.id,locked=row.accessible===false,complete=row.accessible===true&&row.completed===true,unknown=row.accessible!==true&&!locked;
  const details=durationLabel(row.duration);
  groups.at(-1).rows.push('<a class="study-lesson'+(current?' selected':'')+(locked?' locked':'')+(complete?' is-complete':'')+(unknown?' is-unknown':'')+'" href="#/study/'+row.id+'"'+(current?' aria-current="page"':'')+'><span class="study-check" aria-hidden="true">'+(locked?icon('lock',14):unknown?icon('info',14):complete?icon('check',14):String(ordinal+1))+'</span><span class="study-row-title"><b data-no-i18n>'+htmlEscape(row.title)+'</b><span class="sr-only" data-study-row-status>'+htmlEscape(rowStatus(row))+'</span>'+(details?'<small>'+htmlEscape(details)+'</small>':'')+(current?'<small class="study-outline-current">'+classCopy('Now','Ahora','Зараз')+'</small>':'')+'</span></a>');
 }
 const nav=groups.map(({group,rows})=>'<section class="study-outline-group">'+(hasGroups?'<h4 class="study-group-heading">'+htmlEscape(groupNames[group]||groupNames.unassigned)+'</h4>':'')+'<div class="study-outline-items">'+rows.join('')+'</div></section>').join('');
 const metadata='<span class="study-meta-line">'+[l.level?translateText(l.level,lang):'',durationLabel(l.duration),l.equipment?translateText(l.equipment,lang):''].filter(Boolean).map(htmlEscape).join(' · ')+'</span>';
 const videoList=(entries,kind)=>{
  if(!Array.isArray(entries)||!entries.length)return '';
  return '<div class="study-video-grid">'+entries.map((video,i)=>'<article class="study-video-card"><div class="study-video-host study-video-trigger" data-study-video="'+kind+'-'+i+'"><button type="button" class="study-play-button" aria-label="'+htmlEscape(label('Play ','Reproducir ')+video.title)+'">'+icon('play',18)+'<span>'+label('Play video','Reproducir vídeo')+'</span></button></div><h3>'+htmlEscape(video.title)+'</h3></article>').join('')+'</div>';
 };
 const section=(title,body,cls='')=>'<section class="study-content-block '+cls+'"><h2>'+title+'</h2>'+body+'</section>';
 const paragraph=value=>value?'<p class="study-instruction">'+htmlEscape(value)+'</p>':'';
 const preparation=content.preparation||[],tutorials=content.tutorials||[],examples=content.examples||[],introVideos=content.intro_videos||[],closingVideos=content.closing_videos||[];
 const hasStructured=!!(content.intro||content.homework||content.closing||content.preparation_notes||content.tutorial_notes||preparation.length||tutorials.length||examples.length||introVideos.length||closingVideos.length);
 const intro=content.intro||introVideos.length?section(classCopy('Introduction','Introducción','Вступ'),paragraph(content.intro)+videoList(introVideos,'introVideos')):'';
 const prep=preparation.length||content.preparation_notes?section(classCopy('Preparing exercises','Ejercicios de preparación','Підготовчі вправи'),paragraph(content.preparation_notes)+videoList(preparation,'preparation')):'';
 const structuredVideoCount=[introVideos,preparation,tutorials,examples,closingVideos].reduce((n,clips)=>n+clips.length,0);
 const main=tutorials.length?section(classCopy('Main tutorial','Tutorial principal','Основний урок'),paragraph(content.tutorial_notes)+videoList(tutorials,'tutorials'),'study-main-tutorial'):l.video_available||!structuredVideoCount?'<div id="studyVideoHost" class="study-video-host"></div>':'';
 const tasks=content.homework||examples.length?section(classCopy('Your assignment','Tu tarea','Ваше завдання'),paragraph(content.homework)+videoList(examples,'examples')):'';
 const finish=content.closing||closingVideos.length?section(classCopy('Before the next lesson','Antes de la próxima clase','Перед наступним уроком'),paragraph(content.closing)+videoList(closingVideos,'closingVideos')):'';
 const container='<div class="study-shell'+(showSyllabus?' has-syllabus':' is-single')+'">'+
 headerMarkup('study-header',{leading:headerIcon('#/account?tab=lessons','chevron-left',label('My library','Mi biblioteca')),brand:schoolBrand,context:showSyllabus?'<strong>'+htmlEscape(course.title)+'</strong>':'',actions:showSyllabus?'<button class="shared-header-action study-toggle" id="toggleSyllabus" type="button" aria-label="'+htmlEscape(classCopy('Curriculum','Programa','Програма'))+'" title="'+htmlEscape(classCopy('Curriculum','Programa','Програма'))+'" aria-controls="studySidebar" aria-expanded="false">'+icon('list',22)+'</button>':''})+
 (showSyllabus?'<aside class="study-sidebar" id="studySidebar"><div class="study-sidebar-head"><div class="study-sidebar-title"><h3>'+classCopy('Curriculum','Programa','Програма')+'</h3><button type="button" class="study-syllabus-close" data-study-syllabus-close aria-label="'+htmlEscape(classCopy('Close curriculum','Cerrar programa','Закрити програму'))+'" title="'+htmlEscape(classCopy('Close curriculum','Cerrar programa','Закрити програму'))+'">'+icon('x',20)+'</button></div><p class="meta study-outline-progress" data-study-progress-label><span>'+classCopy('Completed lessons','Clases completadas','Завершені уроки')+'</span><strong data-study-progress-count>'+done+' / '+accessible.length+'</strong></p><div class="progress-bar" role="progressbar" aria-label="'+classCopy('Course progress','Progreso del curso','Прогрес курсу')+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percent+'"><i style="width:'+percent+'%"></i></div></div><nav class="study-outline" aria-label="'+classCopy('Course curriculum','Programa del curso','Програма курсу')+'">'+nav+'</nav></aside>':'')+
 '<article class="study-content">'+
 '<div class="study-lesson-heading">'+(freeLesson?'<span class="study-demo-label">'+(lang==='uk'?'Безкоштовний урок':label('Free lesson','Clase gratis'))+'</span>':'')+(showSyllabus&&index>=0?'<div class="study-lesson-nav"><div class="study-lesson-context"><span class="study-mobile-course" data-no-i18n>'+htmlEscape(course.title)+'</span><span class="study-lesson-position-label">'+classCopy('Lesson','Clase','Урок')+' <span class="study-lesson-position">'+(index+1)+' / '+lessons.length+'</span></span></div></div>':'')+'<div class="study-title-row"><h1 class="study-title" data-no-i18n>'+htmlEscape(displayTitle)+'</h1></div><div class="study-meta">'+metadata+'<span class="study-current-state'+(l.completed?' is-complete':'')+'"'+(l.completed?'':' hidden')+'>'+label('Completed','Completada')+'</span>'+'</div></div>'+
 '<div class="study-practice-actions"><div class="study-practice-tools"><button type="button" class="btn btn-outline btn-small" id="studyRepeat" aria-pressed="'+Boolean(practice?.has('review',Number(l.id)))+'">'+icon(practice?.has('review',Number(l.id))?'check':'refresh-cw',16)+(practice?.has('review',Number(l.id))?label('Marked for repeat','Marcada para repasar'):label('Repeat later','Repasar después'))+'</button></div></div>'+
 intro+prep+main+tasks+
'<section class="study-materials"><p class="eyebrow">'+label('STUDY MATERIALS','MATERIALES')+'</p><h2>'+label('Lesson PDF notes','Guías de esta clase')+'</h2>'+
 '<div class="study-material-state" aria-live="polite" aria-busy="true">'+skeletonMarkup('panel',label('Loading study notes…','Cargando guías…'))+'</div>'+ 
 '</section>'+
 '<section class="study-homework"><p class="eyebrow">'+label('YOUR PRACTICE','PRÁCTICA')+'</p><h2>'+label('Homework submission','Entrega de tarea')+'</h2><p class="description">'+label('Share a secure link to your practice video. Personalized instructor feedback is included in the Guru plan.','Comparte un enlace seguro a tu video de práctica. El feedback personal está incluido en el plan Guru.')+'</p>'+
 '<p class="study-homework-state" role="status">'+(l.approved?label('Approved','Aprobada'):l.homework_url?label('Submitted','Entregada'):label('Not submitted','Sin entregar'))+'</p>'+
 (feedbackExpiry?'<p class="notice">'+(feedbackExpired?label('The Guru submission period has ended. Existing work and course videos remain available.','El plazo Guru ha terminado. Tus tareas y vídeos siguen disponibles.'):label('Guru submissions until ','Entregas Guru hasta ')+htmlEscape(new Date(feedbackExpiry).toLocaleDateString()))+'</p>':'')+
 '<form id="studyHomeworkForm" class="form"><label for="homeworkUrl">'+label('Homework video link (HTTPS)','Enlace de tarea (HTTPS)')+'</label><input class="field" type="url" id="homeworkUrl" name="homework" value="'+htmlEscape(privateHomework?'':l.homework_url)+'" placeholder="https://" autocomplete="off" '+(feedbackExpired?'readonly':'')+'><button type="submit" class="btn btn-dark" '+(feedbackExpired?'disabled':'')+'>'+label('Save homework link','Guardar entrega')+'</button></form>'+

 (privateHomework?'<div class="study-private-attachment"><a href="'+htmlEscape(l.homework_url)+'" download class="btn btn-outline btn-small">'+label('Download my private attachment','Descargar mi tarea adjunta')+'</a><button type="button" id="studyDeleteHomeworkFile" class="btn btn-outline btn-small">'+label('Remove attachment','Eliminar archivo')+'</button></div>':'')+
 (course.tier==='guru'&&!feedbackExpired?'<form id="studyFileUploadForm" class="study-file-form"><label for="studyUploadFile">'+label('Or upload a private PDF/image (max 1 MiB)','Adjuntar PDF o imagen (máx 1 MB)')+'</label><input type="file" class="field" id="studyUploadFile" name="practice_file" accept="application/pdf,image/jpeg,image/png,image/webp" required><button type="submit" class="btn btn-outline">'+label('Submit private attachment','Enviar archivo')+'</button><small>'+label('Large practice videos must be shared using a private HTTPS link.','Los videos grandes se envían por enlace HTTPS.')+'</small></form>':
 '<p class="description">'+(feedbackExpired?label('New uploads are closed.','Las nuevas entregas están cerradas.'):label('Private file uploads are available with the Guru plan.','La subida de archivos está disponible en el plan Guru.'))+'</p>')+
 (l.teacher_feedback?'<div class="study-feedback"><div class="study-feedback-head">'+'<span class="study-teacher-avatar" aria-hidden="true">'+icon('message-circle',20)+'</span><div><strong>'+classCopy('Instructor feedback','Comentarios del instructor','Відгук викладача')+'</strong>'+(feedbackDate?'<small>'+htmlEscape(feedbackDate)+'</small>':'')+'</div><span class="account-state '+(l.approved?'positive':'neutral')+'">'+(l.approved?label('Approved','Aprobada'):label('Feedback received','Comentarios recibidos'))+'</span></div><p>'+htmlEscape(l.teacher_feedback)+'</p></div>':'')+'</section>'+finish+
 '<div class="study-controls"><div class="study-pagination">'+(prev?'<a class="btn btn-outline" href="#/study/'+prev.id+'" aria-label="'+htmlEscape(classCopy('Previous lesson','Clase anterior','Попередній урок'))+'" title="'+htmlEscape(classCopy('Previous lesson','Clase anterior','Попередній урок'))+'">'+icon('arrow-left',20)+'</a>':'<span></span>')+(next?'<a class="btn btn-outline" href="#/study/'+next.id+'" aria-label="'+htmlEscape(classCopy('Next lesson','Clase siguiente','Наступний урок'))+'" title="'+htmlEscape(classCopy('Next lesson','Clase siguiente','Наступний урок'))+'">'+icon('arrow-right',20)+'</a>':'<span></span>')+'</div>'+
 '<button type="button" id="studyComplete" class="btn '+(l.completed?'btn-outline':'btn-red')+'">'+(l.completed?label('Completed · Undo','Completada · Desmarcar'):label('Mark as completed','Marcar como completada'))+'</button></div>'+
 '<details class="study-note"><summary>'+label('Playback information','Información de reproducción')+'</summary><p>'+label('Course access on this website is tied to your account. YouTube links cannot be fully protected from sharing or screen recording.','El acceso a esta página se comprueba con tu cuenta. Los enlaces de YouTube no pueden protegerse completamente contra compartirlos o grabar la pantalla.')+'</p></details>'+
 '</article></div>';
 layout(container);
 const study=document.querySelector('.study-content');
 const nextSuggestion=el('div',{className:'study-next-suggestion',role:'status'});
 nextSuggestion.hidden=!l.completed||(!next&&!freeLesson);
 if(next){
  nextSuggestion.append(el('a',{className:'btn btn-red',href:'#/study/'+Number(next.id),text:label('Continue to next lesson','Continuar a la siguiente clase')}));
 }else if(freeLesson){
  nextSuggestion.append(el('p',{className:'description',text:label('Nice work. Explore the full program when you are ready.','Buen trabajo. Explora el programa completo cuando quieras.')}));
  nextSuggestion.append(el('a',{className:'btn btn-outline',href:'#/courses',text:label('Explore courses','Explorar cursos')}));
  const review=el('button',{type:'button',className:'btn btn-outline',text:label('Return to video','Volver al vídeo')});
  review.onclick=()=>{const video=study.querySelector('.study-primary-video'),target=video?.querySelector('button:not([disabled]),input:not([disabled])');if(target)target.focus({preventScroll:true});video?.scrollIntoView({block:'center',behavior:'instant'})};
  if(study.querySelector('.study-primary-video'))nextSuggestion.append(review);
 }
 if(next||freeLesson)study.querySelector('.study-controls')?.after(nextSuggestion);
 const shell=study.closest('.study-shell');
 // Optional PDF notes must never delay the classroom or its player.
 const materialState=study?.querySelector('.study-material-state');
 let materialLoading=false,materialsLoaded=false;
 const loadMaterials=async()=>{
  if(!materialState||materialLoading||materialsLoaded||!currentView()||!materialState.isConnected)return;
  materialLoading=true;materialState.setAttribute('aria-busy','true');
  materialState.innerHTML=skeletonMarkup('panel',label('Loading study notes…','Cargando guías…'));
  try{
   const data=await api('/learning/'+encodeURIComponent(id)+'/materials');
   if(!currentView()||!materialState.isConnected)return;
   if(!Array.isArray(data?.materials))throw Error('Invalid materials response');
   const materials=data.materials.filter(m=>Number.isSafeInteger(m.id)&&m.id>0&&typeof m.title==='string'&&Number.isFinite(m.bytes)&&m.bytes>=0);
   if(materials.length!==data.materials.length)throw Error('Invalid materials response');
   materialsLoaded=true;
   if(!materials.length){materialState.replaceChildren(el('p',{className:'description',text:label('No study files for this lesson.','Esta clase no tiene archivos de estudio.')}));return}
   const list=el('div',{className:'study-material-list'});
   for(const m of materials){
    const link=el('a',{className:'study-material-link',href:'/api/learning/materials/'+m.id+'/download',download:''},[
     el('span',{className:'study-material-info'},[el('span',{className:'study-file-icon','aria-hidden':'true',text:'PDF'}),el('span',{},[el('strong',{text:m.title}),el('small',{text:Math.ceil(m.bytes/1024)+' KB'})])]),
     el('span',{className:'study-download-action'},[iconElement('download',16),document.createTextNode(label('Download','Descargar'))])
    ]);
    list.append(link);
   }
   materialState.replaceChildren(list);
  }catch{
   if(!currentView()||!materialState.isConnected)return;
   const retry=el('button',{type:'button',className:'btn btn-outline btn-small',text:label('Retry study notes','Reintentar guías')});
   retry.addEventListener('click',loadMaterials);
   materialState.replaceChildren(el('p',{className:'description',text:label('Study notes could not be loaded. You can still watch the lesson.','No se pudieron cargar las guías. Puedes seguir viendo la clase.')}),retry);
  }finally{
   materialLoading=false;
   if(currentView()&&materialState.isConnected)materialState.setAttribute('aria-busy','false');
  }
 };
 // Load PDFs only when the Materials tab is opened.
 study?.querySelector('#studyRepeat')?.addEventListener('click',event=>{const button=event.currentTarget,active=practice?.toggle('review',Number(l.id))===true,storageState=practice?.listState();if(storageState==='full'){notice(label('Repeat list is full. Remove a class first.','La lista está llena. Elimina una clase primero.'));return}button.setAttribute('aria-pressed',String(active));button.replaceChildren(iconElement(active?'check':'refresh-cw',16),document.createTextNode(active?label('Marked for repeat','Marcada para repasar'):label('Repeat later','Repasar después')));notice(storageState==='temporary'?label('Updated for this visit only. Browser storage is unavailable.','Actualizada solo para esta visita. El almacenamiento no está disponible.'):active?label('Added to your repeat list','Añadida a tu lista de repaso'):label('Removed from repeat list','Eliminada de la lista de repaso'))});
 // Move existing protected video hosts, forms and materials instead of recreating them.
 const originalMain=study.querySelector('#studyVideoHost');
 const clips=[];
 if(originalMain&&l.video_available)clips.push({key:'main',title:displayTitle,group:classCopy('Main tutorial','Tutorial principal','Основний урок'),poster:l.cover_url||(l.thumbnail_available?'/api/lessons/'+Number(l.id)+'/thumbnail':'')});
 const clipGroups=[['introVideos',introVideos,classCopy('Introduction','Introducción','Вступ')],['preparation',preparation,classCopy('Preparing exercises','Ejercicios de preparación','Підготовчі вправи')],['tutorials',tutorials,classCopy('Main tutorial','Tutorial principal','Основний урок')],['examples',examples,classCopy('Your assignment','Tu tarea','Ваше завдання')],['closingVideos',closingVideos,classCopy('Before the next lesson','Antes de la próxima clase','Перед наступним уроком')]];
 for(const [kind,entries,group] of clipGroups)entries.forEach((video,i)=>clips.push({key:kind+'-'+i,title:video.title,group}));
 let activeClip=clips.find(c=>c.key==='tutorials-0')||clips.find(c=>c.key==='main')||clips[0]||null;
 const primary=el('div',{className:'study-primary-video'});
 const mainHost=el('div',{id:'studyVideoHost',className:'study-video-host'});
 primary.append(mainHost);
 for(const grid of study.querySelectorAll('.study-video-grid'))grid.remove();
 originalMain?.remove();
 // Text instructions stay in their original sections; only video hosts are consolidated.
 for(const block of study.querySelectorAll(':scope > .study-content-block'))if(!block.querySelector('.study-instruction'))block.remove();
 study.querySelector('.study-lesson-heading').after(primary);
 const clipCaption=el('p',{className:'study-active-clip',text:activeClip?.title||''});clipCaption.hidden=clips.length<2;primary.append(clipCaption);
 const playlist=el('section',{className:'study-clip-list','aria-label':label('Lesson videos','Vídeos de la clase')});
 if(clips.length>1){
  playlist.append(el('h2',{text:label('Lesson videos','Vídeos de la clase')}));
  for(const clip of clips){
   const button=el('button',{type:'button',className:'study-clip-row','data-study-video-select':clip.key,'aria-pressed':String(clip===activeClip)},[
    el('span',{className:'study-clip-thumb'},[iconElement('play',20)]),
    el('span',{className:'study-clip-copy'},[el('strong',{text:clip.title}),el('small',{text:clip.group})]),
    iconElement('chevron-right',18)
   ]);
   playlist.append(button);
  }
 }

 const controls=study.querySelector('.study-controls'),actions=study.querySelector('.study-practice-actions'),playbackInfo=study.querySelector('.study-note');
 const tabs=el('div',{className:'study-tabs',role:'tablist','aria-label':label('Lesson resources','Recursos de clase')});
 const panes=new Map();
 function addTab(key,name,visibleName=name){const pane=el('section',{id:'study-tab-'+key,className:'study-tab-pane',role:'tabpanel','aria-labelledby':'study-tab-button-'+key});const button=el('button',{id:'study-tab-button-'+key,type:'button',role:'tab','aria-controls':pane.id,'aria-selected':'false',tabindex:'-1','aria-label':name,text:visibleName});tabs.append(button);panes.set(key,{pane,button});button.onclick=()=>activate(key);return pane}
 function activate(key){for(const [k,{pane,button}] of panes){pane.hidden=k!==key;button.setAttribute('aria-selected',String(k===key));button.tabIndex=k===key?0:-1}if(key==='materials')void loadMaterials();if(key==='notes')void loadNote();}
 const overview=addTab('overview',classCopy('Lesson','Clase','Урок')),materials=addTab('materials',classCopy('Materials','Materiales','Матеріали')),homework=guru?addTab('homework',classCopy('Homework','Tareas','Домашні завдання'),classCopy('Homework','Tareas','Завдання')):null,notes=addTab('notes',classCopy('Notes','Notas','Нотатки'));
 for(const block of [...study.querySelectorAll(':scope > .study-content-block')]){const task=block.querySelector('h2')?.textContent===classCopy('Your assignment','Tu tarea','Ваше завдання');if(task){if(homework)homework.append(block);else overview.append(block)}else overview.append(block)}
 if(l.description)overview.prepend(el('p',{className:'description',text:l.description}));
 if(clips.length>1)overview.prepend(playlist);
 if(!overview.children.length)overview.append(el('p',{className:'description',text:lang==='uk'?'До цього уроку немає додаткових приміток.':label('No additional lesson notes.','No hay notas adicionales.')}));
 const m=study.querySelector('.study-materials');if(m)materials.append(m);
 const hw=study.querySelector('.study-homework');if(hw){if(homework)homework.append(hw);else hw.remove()}
 study.append(tabs,...[...panes.values()].map(x=>x.pane));
 // The link may request Homework, but only the server-granted tier creates that tab.
 const initialTab=wantsHomework&&homework?'homework':'overview';
 activate(initialTab);
 if(initialTab==='homework'&&focusInitialTab)panes.get(initialTab).button.focus();
 tabs.addEventListener('keydown',ev=>{const items=[...panes.keys()],i=items.findIndex(k=>panes.get(k).button===ev.target);if(i<0)return;const j=ev.key==='ArrowRight'?(i+1)%items.length:ev.key==='ArrowLeft'?(i+items.length-1)%items.length:ev.key==='Home'?0:ev.key==='End'?items.length-1:-1;if(j<0)return;ev.preventDefault();activate(items[j]);panes.get(items[j]).button.focus()});
 const screen=document.querySelector('.study-content');
 const toolkit=el('div',{className:'study-toolkit-mount'});
 const tools=el('details',{className:'study-secondary-tools','data-no-action-icon':''},[el('summary',{text:lang==='uk'?'Інструменти уроку':label('Lesson tools','Herramientas de clase')})]);
 if(actions)tools.append(actions);
 tools.append(toolkit);if(playbackInfo)tools.append(playbackInfo);
 // Keep the primary learning action close to the current video and title.
 if(controls){primary.after(controls);if(nextSuggestion.isConnected)controls.after(nextSuggestion);const pagination=controls.querySelector('.study-pagination'),navRow=study.querySelector('.study-lesson-nav');if(pagination?.querySelector('a')&&navRow)navRow.append(pagination);
 const bookmark=el('button',{type:'button',id:'studyBookmark',className:'study-bookmark','data-no-action-icon':''});const syncBookmark=()=>{const saved=!!practice?.has('saved',Number(l.id));bookmark.setAttribute('aria-pressed',String(saved));bookmark.setAttribute('aria-label',saved?label('Remove saved lesson','Quitar clase guardada'):label('Save lesson','Guardar clase'));bookmark.title=bookmark.getAttribute('aria-label');bookmark.innerHTML=icon('bookmark',22,saved)};syncBookmark();const updateBookmark=()=>{if(bookmark.isConnected)syncBookmark();else document.removeEventListener('legwork-saved',updateBookmark)};document.addEventListener('legwork-saved',updateBookmark);bookmark.onclick=()=>{if(!practice)return;practice.toggle('saved',Number(l.id));syncBookmark();if(practice.listState()==='full')notice(label('Saved list is full. Remove a class first.','La lista está llena. Elimina una clase primero.'))};controls.append(bookmark)}

 screen.append(tools);
 let releasePractice=()=>{},practiceMounted=false;
 tools.addEventListener('toggle',()=>{if(tools.open&&!practiceMounted&&currentView()){practiceMounted=true;releasePractice=mountPracticeTools(toolkit,{label,practice,lessonId:Number(l.id)})}});
 // Preserve legacy device notes separately; server notes are private to the authenticated account.
 const noteEditor=el('textarea',{className:'field',id:'studyPrivateNote',maxlength:'4000',rows:'6','aria-label':label('My notes','Mis notas'),disabled:''});
 const noteStatus=el('p',{role:'status',text:label('Loading notes…','Cargando notas…')});
 const noteSave=el('button',{type:'button',className:'btn btn-red',disabled:'',text:label('Save note','Guardar nota')});
 const noteCopy=(en,es,uk)=>lang==='uk'?uk:label(en,es);
 const noteCheck=el('button',{type:'button',className:'btn btn-outline',hidden:'','data-no-action-icon':'',text:noteCopy('Check saved note','Comprobar nota guardada','Перевірити збережену нотатку')});
 const local=practice?.note(Number(l.id))||'';
 const noteImport=el('button',{type:'button',className:'btn btn-outline',text:label('Copy existing device note','Copiar nota del dispositivo'),hidden:''});
 notes.append(noteEditor,noteStatus,noteSave,noteCheck,noteImport);
 let noteRevision=0,noteBaseline='',noteBusy=false,noteLoaded=false,noteLoading=false,uncertainNote=null;
 const noteCurrent=()=>currentView()&&notes.isConnected;
 const validNote=note=>note&&typeof note.body==='string'&&Number.isSafeInteger(note.revision)&&note.revision>=0;
 let restoredDraft=null;
 screen._restoreNoteDraft=(value,revision)=>{restoredDraft={value,revision};if(noteEditor.disabled)void loadNote();if(!noteEditor.disabled){noteEditor.value=value;noteRevision=revision;noteEditor.oninput()}};
 const loadNote=async()=>{
  if(noteLoaded||noteLoading||!noteCurrent())return;
  noteLoading=true;noteSave.disabled=true;noteSave.setAttribute('aria-busy','true');noteStatus.textContent=label('Loading notes…','Cargando notas…');
  try{
   const {note}=await api('/learning/'+l.id+'/notes');
   if(!noteCurrent())return;
   if(!validNote(note))throw Error(noteCopy('Notes could not be loaded. Try again.','No se pudieron cargar las notas. Inténtalo de nuevo.','Не вдалося завантажити нотатки. Спробуйте ще раз.'));
   noteLoaded=true;noteRevision=note.revision;noteBaseline=note.body;noteEditor.value=restoredDraft?.value??note.body;
   if(restoredDraft)noteRevision=restoredDraft.revision;
   noteEditor.disabled=false;noteSave.onclick=persistNote;noteSave.textContent=label('Save note','Guardar nota');noteImport.hidden=!local||!!note.body;
   if(restoredDraft)noteEditor.oninput();else noteStatus.textContent=label('Private account note','Nota privada de tu cuenta');
  }catch(error){if(noteCurrent()){noteStatus.textContent=error.message;noteSave.textContent=label('Retry','Reintentar');noteSave.onclick=loadNote}}
  finally{noteLoading=false;if(noteCurrent()){noteSave.disabled=false;noteSave.removeAttribute('aria-busy')}}
 };
 const uncertainMessage=()=>noteCopy('Your note may have been saved. Check the saved note before trying again. Your draft is still here.','Es posible que tu nota se haya guardado. Comprueba la nota guardada antes de reintentar. Tu borrador sigue aquí.','Можливо, нотатку збережено. Перевірте збережену нотатку перед повторною спробою. Чернетка залишилася тут.');
 noteEditor.oninput=()=>{if(!noteBusy)noteStatus.textContent=uncertainNote?uncertainMessage():noteEditor.value===noteBaseline?label('Saved','Guardada'):label('Unsaved changes','Cambios sin guardar')};
 noteImport.onclick=()=>{if(!noteEditor.value){noteEditor.value=local;noteEditor.oninput();noteEditor.focus()}};
 const checkNote=async()=>{
  if(noteBusy||!uncertainNote||!noteCurrent())return;
  noteBusy=true;noteCheck.disabled=true;noteCheck.setAttribute('aria-busy','true');noteStatus.textContent=noteCopy('Checking saved note…','Comprobando nota guardada…','Перевірка збереженої нотатки…');
  try{
   const {note}=await api('/learning/'+l.id+'/notes');
   if(!noteCurrent())return;
   if(!validNote(note))throw Error(uncertainMessage());
   if(note.body!==noteBaseline&&note.body!==uncertainNote.value&&note.body!==noteEditor.value){
    noteStatus.textContent=noteCopy('A different version is saved. Copy your draft before reloading the lesson. Nothing was overwritten.','Hay otra versión guardada. Copia tu borrador antes de recargar la clase. No se ha sobrescrito nada.','Збережено іншу версію. Скопіюйте чернетку перед перезавантаженням уроку. Нічого не перезаписано.');
    return;
   }
   noteRevision=note.revision;noteBaseline=note.body;uncertainNote=null;noteCheck.hidden=true;noteSave.disabled=false;
   noteStatus.textContent=noteEditor.value===noteBaseline?label('Saved','Guardada'):label('Unsaved changes','Cambios sin guardar');
  }catch(error){if(noteCurrent())noteStatus.textContent=uncertainMessage()}
  finally{noteBusy=false;if(noteCurrent()){noteCheck.disabled=false;noteCheck.removeAttribute('aria-busy');if(!uncertainNote&&notes.contains(document.activeElement))noteSave.focus({preventScroll:true})}}
 };
 noteCheck.onclick=checkNote;
 const persistNote=async()=>{
  if(savingProgress){notice(label('Please wait for the lesson to finish saving.','Espera a que termine de guardarse la clase.'));return}
  if(noteBusy||noteEditor.disabled||uncertainNote||!noteCurrent())return;
  noteBusy=true;noteSave.disabled=true;noteSave.setAttribute('aria-busy','true');const value=noteEditor.value;noteStatus.textContent=label('Saving…','Guardando…');
  try{
   const {note}=await studyWrite(signal=>api('/learning/'+l.id+'/notes','PUT',{body:value,expected_revision:noteRevision},{signal}));
   if(!noteCurrent())return;
   if(!validNote(note)||note.body!==value)throw Error(uncertainMessage());
   noteRevision=note.revision;noteBaseline=note.body;noteStatus.textContent=noteEditor.value===noteBaseline?label('Saved','Guardada'):label('Unsaved changes','Cambios sin guardar');
  }catch(error){if(noteCurrent()){uncertainNote={value};noteStatus.textContent=uncertainMessage();noteCheck.hidden=false}}
  finally{noteBusy=false;if(noteCurrent()){noteSave.disabled=!!uncertainNote;noteSave.removeAttribute('aria-busy')}}
 };
 noteSave.onclick=persistNote;screen._hasPendingStudyWrite=()=>savingProgress||noteBusy;screen._hasUnsavedStudy=()=>savingProgress||Boolean(screen.querySelector('#studyUploadFile')?.files?.length)||noteBusy||!!uncertainNote||(!noteEditor.disabled&&noteEditor.value!==noteBaseline)||Boolean(screen.querySelector('#homeworkUrl')&&screen.querySelector('#homeworkUrl').value.trim()!==(l.homework_url?.startsWith('/api/learning/homework-files/')?'':l.homework_url||''));
 const releasePracticeMode=mountPracticeMode(screen,{label,toolkit});
 const playButton=(title)=>el('button',{type:'button',className:'study-play-button','aria-label':label('Play ','Reproducir ')+title},[iconElement('play',18),el('span',{text:label('Play video','Reproducir vídeo')})]);
 let current=null,busy=false,disposed=false,timer=null,watchdog=null,pendingStart=null;
 const validTtl=value=>Number.isSafeInteger(value)&&value>0&&value<=120000;
 const timedApi=async(url,data,controller,ms=15000)=>{const timeout=setTimeout(()=>controller.abort(),ms);try{return await api(url,'POST',data,{signal:controller.signal})}finally{clearTimeout(timeout)}};
 const stamp=()=>({wall:Date.now(),mono:performance.now()});
 const setDeadline=(entry,started,ttl)=>{entry.wallDeadline=started.wall+ttl;entry.monoDeadline=started.mono+ttl};
 const isExpired=entry=>Date.now()>=entry.wallDeadline||performance.now()>=entry.monoDeadline;
 const clientId=documentPlaybackClient();
 const position=entry=>{
  if(entry.finished)return 0;
  try{
   const t=entry.player?.getCurrentTime(),d=entry.player?.getDuration();
   if(entry.started && Number.isFinite(t) && t>=0 && d>0)return t>=d-2?0:Math.floor(t);
  }catch{}
 };
 const release=(lease,seconds)=>fetch('/api/learning/playback/stop',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({lease_id:lease,seconds}),keepalive:true}).catch(()=>{});
 const reset=(send=true)=>{
  clearTimeout(timer);timer=null;clearInterval(watchdog);watchdog=null;
  const old=current;current=null;
  if(old){const seconds=position(old);clearTimeout(old.loadTimer);old.controller?.abort();old.controls?.destroy();try{old.player?.destroy()}catch{}old.host.replaceChildren(old.trigger);old.status?.remove();old.connection?.remove();if(send)release(old.lease,seconds)}
 };
 const expire=()=>{if(current&&isExpired(current)){reset();notice(label('Playback expired. Start the video again.','La reproducción ha caducado. Inicia el vídeo de nuevo.'))}};
 const onVisibility=()=>{if(document.hidden){pendingStart?.abort();reset()}else expire()};
 const onPageHide=e=>{pendingStart?.abort();reset();if(!e.persisted)cleanup()};
 let releaseSyllabus=()=>{};
 const cleanup=()=>{if(disposed)return;disposed=true;releaseSyllabus();releasePracticeMode();releasePractice();pendingStart?.abort();reset();window.removeEventListener('hashchange',onHashChange);window.removeEventListener('pagehide',onPageHide);document.removeEventListener('visibilitychange',onVisibility)};
 const onHashChange=()=>{if(window.location.hash!==studyHash)cleanup()};window.addEventListener('hashchange',onHashChange);window.addEventListener('pagehide',onPageHide);document.addEventListener('visibilitychange',onVisibility);
 if(screen)screen._releasePlayback=cleanup;
 const start=async(host,clip,title,trigger)=>{
  if(disposed||busy||!screen?.isConnected)return;
  host.querySelector('[data-playback-error]')?.remove();if(host.nextElementSibling?.hasAttribute('data-playback-error'))host.nextElementSibling.remove();busy=true;playlist.querySelectorAll('[data-study-video-select]').forEach(button=>button.disabled=true);trigger.disabled=true;trigger.setAttribute('aria-busy','true');const controller=new AbortController();pendingStart=controller;const started=stamp();
  try{
   const result=await timedApi('/learning/'+l.id+'/playback',{clip,client_id:clientId},controller);
   if(!/^[a-f0-9]{32}$/.test(result.lease_id||'')||!/^LGW-[A-F0-9]{20}$/.test(result.watermark||'')||result.provider!=='youtube'||! /^[a-zA-Z0-9_-]{11}$/.test(result.video_id||''))throw Error(label('The video player could not be started. Press Play to try again.','No se pudo iniciar el reproductor. Pulsa Reproducir para intentarlo de nuevo.'));
   if(!validTtl(result.ttl_ms)){release(result.lease_id);throw Error(label('The video session could not be started. Press Play to try again.','No se pudo iniciar la sesión de vídeo. Pulsa Reproducir para intentarlo de nuevo.'))}
   if(disposed||controller.signal.aborted||document.hidden||!screen.isConnected||Date.now()-started.wall>=result.ttl_ms||performance.now()-started.mono>=result.ttl_ms){release(result.lease_id);return}
   reset(false); // The server atomically replaced the same-tab lease.
   const frame=el('iframe',{src:youtubeEmbedUrl(result.video_id,location.origin,true),sandbox:YOUTUBE_FRAME_SANDBOX,title:title+' · Legwork',loading:'eager',referrerpolicy:'strict-origin-when-cross-origin',allow:'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen',allowfullscreen:'true'});
   // The playback ID and lease remain internal; the native player handles normal controls.
   const status=el('div',{className:'study-player-status',role:'status',text:label('Loading video player…','Cargando reproductor…')});
   const connection=el('p',{className:'study-player-status study-connection-status',role:'status',hidden:''});
   const entry={host,trigger,status,connection,lease:result.lease_id,controller:null,loadTimer:null,player:null};
   const loaded=()=>{/* API readiness, not iframe load, enables the controls. */};
   const showLoadRetry=message=>{
    if(current!==entry)return;
    // A failed player must not keep its lease alive or trap focus in disabled controls.
    // Restore the original, explicit Play action; a new click requests a fresh lease.
    const restoreFocus=host.contains(document.activeElement);
    reset();
    const hint=label('Press Play to try again.','Pulsa Reproducir para intentarlo de nuevo.');
    host.after(el('p',{'data-playback-error':'',className:'study-player-status',role:'alert',text:message+' '+hint}));
    if(restoreFocus||document.activeElement===document.body)trigger.focus({preventScroll:true});
   };
   frame.addEventListener('load',loaded,{once:true});
   frame.addEventListener('error',()=>showLoadRetry(label('The player could not load.','No se pudo cargar el reproductor.')),{once:true});
   current=entry;setDeadline(entry,started,result.ttl_ms);
   entry.controls=mountLessonControls(host,frame,label,lang);host.after(status,connection);
   entry.loadTimer=setTimeout(()=>showLoadRetry(label('The player is taking longer than expected.','El reproductor tarda más de lo esperado.')),15000);
   // A failed or completed video must not leave a playback lease or an abandoned iframe.
   // Local controls are driven by the official IFrame API.
   void loadYouTubeApi().then(YT=>{
    if(current!==entry||disposed||!frame.isConnected)return;
    entry.player=new YT.Player(frame,{events:{
     onReady:event=>{if(current===entry){entry.controls.ready(event.target);clearTimeout(entry.loadTimer);status.hidden=true}},
     onStateChange:event=>{if(current!==entry)return;
      if(event.data===1 && !entry.started){
       entry.started=true;
       const at=result.resume_seconds;
       if(Number.isSafeInteger(at)&&at>=5&&at<event.target.getDuration()-2)event.target.seekTo(at,true);
      }
      if(event.data!==0)return;
      entry.finished=true;reset();trigger.focus({preventScroll:true});notice(label('Video finished. Replay or continue with the lesson.','Vídeo terminado. Repite o continúa con la clase.'))},
     onError:event=>{if(current!==entry)return;const kind=youtubeErrorKind(event.data);
      const message=kind==='missing'?label('This video is private or has been removed. Contact the school.','Este vídeo es privado o se ha eliminado. Contacta con la escuela.'):kind==='embedding'?label('The video owner has disabled playback on this website. Contact the school.','La propietaria del vídeo ha desactivado la reproducción en este sitio. Contacta con la escuela.'):kind==='configuration'?label('The player configuration could not be verified. Reload the lesson.','No se pudo verificar la configuración del reproductor. Recarga la clase.'):label('Video could not play. Try again.','No se pudo reproducir el vídeo. Inténtalo de nuevo.');
      reset();host.after(el('p',{'data-playback-error':'',className:'study-player-status',role:'alert',text:message}));notice(message,'error');
     }
    }});
   }).catch(()=>{if(current===entry)showLoadRetry(label('The player could not load.','No se pudo cargar el reproductor.'))});
   watchdog=setInterval(expire,1000);
   host.querySelector('.lgw-player-controls button:not([disabled])')?.focus({preventScroll:true});
   // Renew the same lease only. Transient failures never extend its local deadline.
   const stopDenied=()=>{reset();notice(label('Playback stopped. Start the video again.','Reproducción detenida. Inicia el vídeo de nuevo.'))};
   const scheduleHeartbeat=delay=>{
    if(current!==entry)return;
    const remaining=Math.min(entry.wallDeadline-Date.now(),entry.monoDeadline-performance.now());
    if(remaining<=0){expire();return}
    clearTimeout(timer);timer=setTimeout(checkHeartbeat,Math.min(delay,remaining));
   };
   const checkHeartbeat=async()=>{
    if(current!==entry||entry.controller)return;
    if(disposed||!screen.isConnected){cleanup();return}
    if(isExpired(entry)){expire();return}
    const heartbeat=new AbortController();entry.controller=heartbeat;
    const requested=stamp();
    try{
     const result=await timedApi('/learning/playback/heartbeat',{lease_id:entry.lease,seconds:position(entry)},heartbeat,10000);
     if(current!==entry)return;
     if(isExpired(entry)){expire();return}
     if(result.ok!==true||!validTtl(result.ttl_ms)){stopDenied();return}
     setDeadline(entry,requested,result.ttl_ms);
     if(isExpired(entry)){expire();return}
     connection.hidden=true;connection.textContent='';
     scheduleHeartbeat(30000);
    }catch(error){
     if(current!==entry)return;
     if(isExpired(entry)){expire();return}
     const status=error?.status;
     // An explicit denial or unexpected client error must fail closed immediately.
     const transient=status===undefined||status===408||status===429||(status>=500&&status<=599);
     if(!transient){stopDenied();return}
     connection.textContent=label('Connection interrupted. Reconnecting…','Conexión interrumpida. Reconectando…');
     connection.hidden=false;
     scheduleHeartbeat(status===429?15000:5000);
    }finally{if(entry.controller===heartbeat)entry.controller=null}
   };
   scheduleHeartbeat(30000);
  }catch(error){if(!disposed&&!document.hidden&&currentView()&&host.isConnected){const message=error.name==='AbortError'?label('The video did not start in time. Press Play to try again.','El vídeo tardó demasiado. Pulsa Reproducir para intentarlo de nuevo.'):error.message;host.querySelector('[data-playback-error]')?.remove();if(host.nextElementSibling?.hasAttribute('data-playback-error'))host.nextElementSibling.remove();host.after(el('p',{'data-playback-error':'',className:'study-player-status',role:'alert',text:message}));notice(message,'error')}}
  finally{if(pendingStart===controller)pendingStart=null;busy=false;playlist.querySelectorAll('[data-study-video-select]').forEach(button=>button.disabled=false);trigger.disabled=false;trigger.removeAttribute('aria-busy')}
 };
 const selectClip=(clip,autoplay=false)=>{
  if(!clip||busy||disposed||!currentView())return;
  if(current)reset();
  primary.querySelectorAll('[data-playback-error]').forEach(node=>node.remove());
  activeClip=clip;clipCaption.textContent=clip.title;
  mainHost.classList.remove('is-unavailable');
  if(clip.key==='main')mainHost.removeAttribute('data-study-video');else mainHost.dataset.studyVideo=clip.key;
  const trigger=playButton(clip.title);
  if(clip.poster){const img=el('img',{className:'study-poster',src:clip.poster,alt:'',decoding:'async'});img.addEventListener('error',()=>img.remove());trigger.prepend(img)}
  mainHost.replaceChildren(trigger);
  trigger.addEventListener('click',()=>start(mainHost,clip.key,clip.title,trigger));
  playlist.querySelectorAll('[data-study-video-select]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.studyVideoSelect===clip.key)));
  if(autoplay){primary.scrollIntoView({block:'start',behavior:'instant'});void start(mainHost,clip.key,clip.title,trigger)}
 };
 for(const button of playlist.querySelectorAll('[data-study-video-select]'))button.addEventListener('click',()=>selectClip(clips.find(clip=>clip.key===button.dataset.studyVideoSelect),true));
 if(activeClip)selectClip(activeClip);
 else{mainHost.classList.add('is-unavailable');mainHost.append(el('div',{className:'study-video-empty'},[el('p',{text:label('This lesson has no playable video right now. Try again later or contact the school if the problem continues.','Esta clase no tiene un vídeo disponible ahora. Inténtalo más tarde o contacta con la escuela si el problema continúa.')}),el('button',{className:'btn btn-outline btn-small',type:'button',text:label('Try again','Reintentar')})]));mainHost.querySelector('button').onclick=()=>renderStudy(l.id,{api,layout,notice,lang,practice,teacherPortrait,isCurrent}).catch(error=>notice(error.message,'error'));}

 if(hasStructured)document.querySelector('.study-content')?.classList.add('has-structured-content');
 let savingProgress=false,refreshRequired=false;
 // A lost response does not prove a write failed. Bound the wait, retain the
 // draft and never automatically repeat a homework or completion mutation.
 const studyWrite=async(run,timeout=18000)=>{
  const controller=new AbortController();
  const deadline=setTimeout(()=>controller.abort(),timeout);
  try{return await run(controller.signal)}
  catch(error){
   if(controller.signal.aborted)throw Error(label('The request timed out. Your changes may have been saved. Check your lesson before submitting again.','Se agotó el tiempo de espera. Es posible que se hayan guardado los cambios. Comprueba tu clase antes de volver a enviar.'));
   throw error;
  }finally{clearTimeout(deadline)}
 };
 const progressStatus=el('p',{className:'study-player-status study-save-status',role:'status',hidden:''});
 const homeworkStatus=el('p',{className:'study-player-status study-save-status',role:'status',hidden:''});
 screen.querySelector('.study-controls')?.after(progressStatus);
 screen.querySelector('.study-homework')?.append(homeworkStatus);
 const showSaveStatus=(node,message)=>{if(!currentView()||!node.isConnected)return;node.textContent=message;node.hidden=!message};
 const lockHomework=()=>{
  const controls=[...screen.querySelectorAll('#studyComplete,#studyHomeworkForm button[type="submit"],#studyFileUploadForm button[type="submit"],#studyDeleteHomeworkFile')];
  const fields=[...screen.querySelectorAll('#studyUploadFile,#homeworkUrl')];
  const locked=[...controls,...fields],prior=locked.map(control=>control.disabled);
  locked.forEach(control=>{control.disabled=true;control.setAttribute('aria-busy','true')});
  return ()=>locked.forEach((control,i)=>{control.disabled=refreshRequired||prior[i];control.removeAttribute('aria-busy')});
 };
 const showAward=award=>{if(!award||!Number.isSafeInteger(award.lesson_id)||!currentView())return;const existing=screen.querySelector('.study-award-notice');existing?.remove();const panel=el('aside',{className:'study-award-notice',role:'status'});panel.innerHTML='<div class="study-award-art">'+medal(award.lesson_id,true)+'</div><div><strong>'+label('Achievement unlocked','Logro desbloqueado')+'</strong><p>'+htmlEscape(award.title)+'</p><small>'+label('Complete the lesson and attach homework.','Completa la clase y adjunta la tarea.')+'</small></div><div class="study-award-actions"><button type="button" class="btn btn-outline btn-small" data-award-expand>'+label('View badge','Ver insignia')+'</button><button type="button" class="btn btn-red btn-small" data-award-close>'+label('Keep going','Sigue adelante')+'</button><a class="btn btn-outline btn-small" href="#/account?tab=achievements">'+label('View achievements','Ver logros')+'</a></div>';(screen.querySelector('.study-controls')||screen.querySelector('.study-title')).after(panel);panel.querySelector('[data-award-expand]').onclick=()=>panel.classList.toggle('is-expanded');panel.querySelector('[data-award-close]').onclick=()=>panel.remove()};
 const refreshAtSamePosition=async(award=null)=>{
  if(!screen.isConnected||!currentView())return;
  let scroll,open,activeTab,unsavedNote,previousRevision,refreshed;
  const snapshot=()=>{scroll=window.scrollY;open=document.getElementById('studySidebar')?.classList.contains('open');activeTab=[...panes].find(([,v])=>!v.pane.hidden)?.[0];unsavedNote=noteEditor.value!==noteBaseline?noteEditor.value:null;previousRevision=noteRevision;};
  try{refreshed=await renderStudy(l.id,{api,layout,notice,lang,practice,teacherPortrait,isCurrent,focusInitialTab:false,beforeReplace:snapshot});}
  catch(error){
   if(!currentView()||!screen.isConnected)return;
   refreshRequired=true;
   const existing=screen.querySelector('#studyRefreshRequired');if(existing)existing.remove();
   const panel=el('div',{id:'studyRefreshRequired',className:'notice',role:'status'});
   panel.append(el('p',{text:label('Your changes were saved, but the lesson could not be updated. Reload this lesson before submitting again.','Los cambios se guardaron, pero no se pudo actualizar la clase. Recarga la clase antes de volver a enviar.')}));
   const retry=el('button',{type:'button',className:'btn btn-outline btn-small',text:label('Reload lesson','Recargar clase')});panel.append(retry);homeworkStatus.after(panel);
   retry.onclick=async()=>{if(savingProgress)return;savingProgress=true;retry.disabled=true;try{await refreshAtSamePosition(award)}finally{savingProgress=false;if(retry.isConnected)retry.disabled=false}};
   return;
  }
  if(!refreshed?.isConnected||!isCurrent()||window.location.hash!==studyHash)return;
  if(award)refreshed?._showAward?.(award);if(activeTab)refreshed?.querySelector('#study-tab-button-'+activeTab)?.click();if(unsavedNote!==null)refreshed?._restoreNoteDraft?.(unsavedNote,previousRevision);
  if(!isCurrent()||window.location.hash!==studyHash)return;
  if(open)refreshed._setSyllabusOpen?.(true,{focus:false});
  window.scrollTo({top:scroll,behavior:'instant'});
 };
 screen._showAward=showAward;
 const save=async(patch)=>{
  if(savingProgress||refreshRequired)return;
  if(noteBusy){notice(label('Please wait for your note to finish saving.','Espera a que termine de guardarse la nota.'));return}
  savingProgress=true;
  const unlock=lockHomework();
  const target=Object.hasOwn(patch,'homework_url')?homeworkStatus:progressStatus;
  showSaveStatus(target,label('Saving…','Guardando…'));
  try{
   const result=await studyWrite(signal=>api('/progress/'+l.id,'POST',patch,{signal}));
   if(!screen.isConnected||!currentView())return;
   if(result?.ok!==true||typeof result.completed!=='boolean'||typeof result.homework_url!=='string')throw Error(label('The saved state could not be confirmed. Check your lesson before submitting again.','No se pudo confirmar el estado guardado. Comprueba tu clase antes de volver a enviar.'));
   const completed=result.completed,homework_url=result.homework_url;
   if(Object.hasOwn(patch,'completed'))practice?.activity?.record(completed?'completed':'undo',Number(l.id));
   if((privateHomework||homework_url.startsWith('/api/learning/homework-files/'))&&homework_url!==l.homework_url){await refreshAtSamePosition(result.achievement)}
   else{
    const homeworkChanged=l.homework_url!==homework_url;l.completed=completed;l.homework_url=homework_url;if(homeworkChanged||!completed){l.approved=false;const approval=screen.querySelector('.study-feedback-head .account-state');if(approval){approval.className='account-state neutral';approval.textContent=label('Feedback received','Comentarios recibidos')}}const submission=screen.querySelector('.study-homework-state');if(submission)submission.textContent=l.approved?label('Approved','Aprobada'):homework_url?label('Submitted','Entregada'):label('Not submitted','Sin entregar');
    if(Object.hasOwn(patch,'homework_url')){const input=screen.querySelector('#homeworkUrl');if(input&&input.value.trim()===patch.homework_url)input.value=homework_url}
    const selected=lessons.find(row=>row.id===l.id);if(selected){selected.completed=completed;selected.homework_url=homework_url}
    const finished=accessible.filter(row=>row.completed===true).length,pct=accessible.length?Math.round(finished/accessible.length*100):0;
    const root=screen.closest('.study-shell');
    root.querySelectorAll('[data-study-progress-count]').forEach(node=>node.textContent=finished+' / '+accessible.length);
    root.querySelectorAll('[role="progressbar"]').forEach(node=>{
     const prior=Number(node.getAttribute('aria-valuenow')),bar=node.querySelector('i');node.setAttribute('aria-valuenow',String(pct));if(!bar||prior===pct)return;
     let from=prior/100;if(bar._studyProgressMotion?.playState==='running'){try{const scale=new DOMMatrixReadOnly(getComputedStyle(bar).transform).a;if(Number.isFinite(scale))from=Math.max(0,Math.min(1,scale))}catch{}}
     bar._studyProgressMotion?.cancel();bar.style.width='100%';bar.style.transformOrigin='left center';bar.style.transform='scaleX('+pct/100+')';
     if(Object.hasOwn(patch,'completed')&&Number.isFinite(prior)&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof bar.animate==='function')bar._studyProgressMotion=bar.animate([{transform:'scaleX('+from+')'},{transform:'scaleX('+pct/100+')'}],{duration:180,easing:'ease-out'});
    });
    const currentRow=root.querySelector('.study-lesson.selected'),check=currentRow?.querySelector('.study-check');if(check&&selected){check.replaceChildren(completed?iconElement('check',14):document.createTextNode(String(index+1)));currentRow.classList.toggle('is-complete',completed);const rowState=currentRow.querySelector('[data-study-row-status]');if(rowState)rowState.textContent=rowStatus(selected);}
    const status=screen.querySelector('.study-current-state');if(status){status.hidden=!completed;status.classList.toggle('is-complete',completed)}
    nextSuggestion.hidden=!completed||(!next&&!freeLesson);
    if(completed&&Object.hasOwn(patch,'completed'))document.dispatchEvent(new CustomEvent('legwork-ux-metric',{detail:'lesson_completed'}));
    const control=screen.querySelector('#studyComplete');if(control){control.classList.toggle('btn-outline',completed);control.classList.toggle('btn-red',!completed);control.textContent=completed?label('✓ Completed · Undo','✓ Completada · Desmarcar'):label('Mark as completed','Marcar como completada')}
   }
   const message=Object.hasOwn(patch,'homework_url')?label('Homework link saved','Enlace de tarea guardado'):label('Progress saved','Progreso guardado');
   if(!refreshRequired)showSaveStatus(target,message);
   if(currentView()&&!refreshRequired){notice(message);showAward(result.achievement)}
  }catch(error){showSaveStatus(target,error.message);if(currentView())notice(error.message)}
  finally{savingProgress=false;unlock()}
 };
 const syllabusToggle=document.getElementById('toggleSyllabus'),sidebar=document.getElementById('studySidebar');
 if(sidebar&&syllabusToggle){
  const desktop=matchMedia('(min-width: 851px)'),closeButton=sidebar.querySelector('[data-study-syllabus-close]');
  const shade=el('button',{type:'button',className:'study-syllabus-shade',tabindex:'-1','aria-hidden':'true','aria-label':classCopy('Close curriculum','Cerrar programa','Закрити програму')});sidebar.before(shade);
  const title=sidebar.querySelector('.study-sidebar-title h3');title.id='studySyllabusTitle';
  let modal=false,covered=[];
  const unlock=()=>{
   if(!modal)return;
   modal=false;for(const [node,prior] of covered)node.inert=prior;covered=[];
   sidebar.removeAttribute('role');sidebar.removeAttribute('aria-modal');sidebar.removeAttribute('aria-labelledby');
  };
  const lock=()=>{
   if(modal)return;
   modal=true;sidebar.setAttribute('role','dialog');sidebar.setAttribute('aria-modal','true');sidebar.setAttribute('aria-labelledby',title.id);
   covered=[...shell.children].filter(node=>node!==sidebar&&node!==shade).map(node=>[node,node.inert]);
   for(const [node] of covered)node.inert=true;
   if(!sidebar.contains(document.activeElement))closeButton.focus({preventScroll:true});
  };
  const setOpen=(open,{focus=true}={})=>{
   sidebar.classList.toggle('open',open);shell.classList.toggle('syllabus-collapsed',!open);
   sidebar.inert=!open;syllabusToggle.setAttribute('aria-expanded',String(open));
   if(open&&!desktop.matches){lock();if(focus)closeButton.focus({preventScroll:true})}
   else{const wasModal=modal;unlock();if(focus&&(!open||wasModal))syllabusToggle.focus({preventScroll:true})}
   if(open&&focus)sidebar.querySelector('.study-lesson.selected')?.scrollIntoView({block:'nearest'});
  };
  screen._setSyllabusOpen=setOpen;
  syllabusToggle.addEventListener('click',()=>setOpen(!sidebar.classList.contains('open')));
  closeButton.addEventListener('click',()=>setOpen(false));
  shade.onclick=()=>setOpen(false);
  const keydown=event=>{
   if(!sidebar.classList.contains('open'))return;
   if(event.key==='Escape'&&(modal||sidebar.contains(document.activeElement))){event.preventDefault();setOpen(false);return}
   if(!modal||event.key!=='Tab')return;
   const targets=[...sidebar.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(node=>node.getClientRects().length&&!node.closest('[inert]'));
   if(!targets.length){event.preventDefault();return}
   const first=targets[0],last=targets.at(-1),active=document.activeElement;
   if(event.shiftKey&&(active===first||!sidebar.contains(active))){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&(active===last||!sidebar.contains(active))){event.preventDefault();first.focus()}
  };
  const keepFocus=event=>{if(modal&&!sidebar.contains(event.target))closeButton.focus({preventScroll:true})};
  const resize=()=>{const open=sidebar.classList.contains('open');const wasModal=modal;setOpen(open,{focus:false});if(wasModal&&desktop.matches&&document.activeElement===closeButton)syllabusToggle.focus({preventScroll:true})};
  document.addEventListener('keydown',keydown);document.addEventListener('focusin',keepFocus);desktop.addEventListener('change',resize);
  releaseSyllabus=()=>{unlock();document.removeEventListener('keydown',keydown);document.removeEventListener('focusin',keepFocus);desktop.removeEventListener('change',resize)};
  setOpen(desktop.matches,{focus:false});
 }
 document.getElementById('studyComplete')?.addEventListener('click',()=>save({completed:!l.completed}).catch(e=>{if(currentView())notice(e.message)}));
 document.getElementById('studyHomeworkForm')?.addEventListener('submit',event=>{
  event.preventDefault();event.stopPropagation();
  const input=screen.querySelector('#homeworkUrl');
  if(!input||input.readOnly)return;
  const url=input.value.trim()||(privateHomework?l.homework_url:'');
  save({homework_url:url}).catch(e=>{if(currentView())notice(e.message)});

 });
 const upload=document.getElementById('studyFileUploadForm');
 upload?.addEventListener('submit',async event=>{
  event.preventDefault();event.stopPropagation();
  const file=document.getElementById('studyUploadFile')?.files?.[0];
  if(!file){notice(label('Choose a file','Selecciona un archivo'));return}
  if(file.size>1024*1024){notice(label('File limit is 1 MiB','Máximo 1 MB'));return}
  if(savingProgress||refreshRequired)return;
  if(noteBusy){notice(label('Please wait for your note to finish saving.','Espera a que termine de guardarse la nota.'));return}
  savingProgress=true;const unlock=lockHomework();
  showSaveStatus(homeworkStatus,label('Uploading attachment…','Subiendo archivo…'));
  try{
   const uploaded=await studyWrite(async signal=>{
    const response=await fetch('/api/learning/'+l.id+'/homework-file',{method:'POST',
     credentials:'same-origin',headers:{'Content-Type':file.type},body:file,signal});
    const result=await response.json().catch(error=>{if(error.name==='AbortError')throw error;return {}});
    if(!response.ok)throw Error(apiErrorMessage({status:response.status,raw:typeof result.error==='string'?result.error:'',method:'POST',url:'/learning/homework-files',lang}));
    if(result.ok!==true||typeof result.homework_url!=='string')throw Error(label('Upload could not be confirmed. Check your lesson before uploading again.','No se pudo confirmar la subida. Comprueba tu clase antes de volver a subir el archivo.'));
    return result;
   },30000);
   if(currentView()){const input=screen.querySelector('#studyUploadFile');if(input)input.value='';}
   await refreshAtSamePosition(uploaded.achievement);
   if(currentView()&&!refreshRequired)notice(label('Private homework attachment saved','Archivo privado guardado'));
  }catch(error){showSaveStatus(homeworkStatus,error.message);if(currentView())notice(error.message)}finally{savingProgress=false;unlock()}
 });
 document.getElementById('studyDeleteHomeworkFile')?.addEventListener('click',async()=>{
  if(noteBusy){notice(label('Please wait for your note to finish saving.','Espera a que termine de guardarse la nota.'));return}
  if(savingProgress||refreshRequired||!window.confirm(label('Remove this submitted private file?','¿Eliminar el archivo enviado?')))return;
  savingProgress=true;const unlock=lockHomework();
  showSaveStatus(homeworkStatus,label('Removing attachment…','Eliminando archivo…'));
  try{
   const result=await studyWrite(signal=>api('/learning/'+l.id+'/homework-file','DELETE',undefined,{signal}));
   if(result?.ok!==true)throw Error(label('Removal could not be confirmed. Check your lesson before trying again.','No se pudo confirmar la eliminación. Comprueba tu clase antes de volver a intentarlo.'));
   await refreshAtSamePosition();
   if(currentView()&&!refreshRequired)notice(label('Private attachment removed','Archivo privado eliminado'));
  }catch(error){showSaveStatus(homeworkStatus,error.message);if(currentView())notice(error.message)}finally{savingProgress=false;unlock()}
 });

 void api('/account/activity','POST',{lesson_id:l.id}).catch(()=>{/* Viewing is still permitted when activity tracking is unavailable. */});
 return currentView()&&screen.isConnected?screen:null;
}
