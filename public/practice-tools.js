import {mountRhythm} from './practice-rhythm.js?v=1';
// Pure timer state machine; elapsed time is derived from a monotonic clock.
export function practiceClock(now=()=>performance.now()){
 let duration=60,remaining=60,phase='idle',deadline=0;
 const snapshot=()=>{
  if(phase==='ready'&&now()>=deadline){deadline+=remaining*1000;phase='running'}
  if(phase==='running'&&now()>=deadline){remaining=0;phase='done'}
  const seconds=phase==='ready'||phase==='running'?Math.max(0,Math.ceil((deadline-now())/1000)):Math.ceil(remaining);
  return {phase,seconds,duration};
 };
 const reset=seconds=>{if([30,60,120,180].includes(seconds))duration=seconds;remaining=duration;phase='idle';return snapshot()};
 const start=()=>{snapshot();if(phase==='idle'||phase==='done'){remaining=duration;phase='ready';deadline=now()+3000}else if(phase==='paused'){phase='running';deadline=now()+remaining*1000}return snapshot()};
 const pause=()=>{snapshot();if(phase==='ready'){phase='idle'}else if(phase==='running'){remaining=Math.max(0,(deadline-now())/1000);phase='paused'}return snapshot()};
 return {snapshot,reset,start,pause};
}
// Autosave only edits from this view. An untouched note must not overwrite a newer tab's data.
export function noteAutosave({initial='',write,onState=()=>{},schedule=setTimeout,cancel=clearTimeout,delay=350}){
 let value=initial,persisted=initial,timer=null,state='idle',closed=false;
 const report=next=>{if(state!==next){state=next;onState(next)}};
 const stop=()=>{if(timer!==null){cancel(timer);timer=null}};
 const flush=()=>{
  stop();if(closed)return false;
  if(value===persisted){report('saved');return true}
  let ok=false;try{ok=write(value,persisted)===true}catch{}
  if(ok){persisted=value;report('saved')}else report('error');
  return ok;
 };
 const edit=next=>{
  if(closed||typeof next!=='string'||next.length>1000)return;
  value=next;stop();
  if(value===persisted){report('saved');return}
  report('pending');timer=schedule(()=>{timer=null;flush()},delay);
 };
 const close=()=>{if(closed)return;stop();if(value!==persisted)flush();closed=true};
 const adopt=next=>{if(closed||typeof next!=='string'||next.length>1000)return;stop();value=next;persisted=next;report('idle')};
 return {edit,flush,close,adopt,state:()=>state};
}
const node=(tag,props={},text='')=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props))n.setAttribute(k,String(v));n.textContent=text;return n};
export function mountPracticeTools(root,{label,practice,lessonId}){
 if(!root)return ()=>{};
 const clock=practiceClock();let reps=0,interval=null,disposed=false;
 const details=node('details',{class:'practice-toolbox'});
 const summary=node('summary',{class:'practice-toolbox-summary'});const heading=node('span',{class:'practice-toolbox-heading'},label('Practice toolkit','Herramientas de práctica'));const hint=node('small',{},label('Timer · reps · rhythm · notes','Temporizador · repeticiones · ritmo · notas'));summary.append(heading,hint);details.append(summary);
 const inner=node('div',{class:'practice-toolbox-inner'});
 const desc=node('p',{class:'description'},label('Use a short timer, count your repetitions and keep personal notes. Nothing is submitted to your teacher.','Usa un temporizador, cuenta repeticiones y guarda notas personales. No se envía nada a tu profesora.'));
 const grid=node('div',{class:'practice-toolbox-grid'});
 const timer=node('section',{class:'practice-tool-panel','aria-label':label('Practice timer','Temporizador')});
 timer.append(node('h3',{},label('Practice timer','Temporizador')),node('p',{class:'practice-tool-hint'},label('Set a duration, then start. A 3-second countdown gives you time to get ready.','Elige la duración y empieza. Una cuenta de 3 segundos te permite prepararte.')));
 const duration=node('select',{class:'field','aria-label':label('Practice duration','Duración de práctica')});
 for(const seconds of [30,60,120,180]){const option=node('option',{value:seconds},seconds<60?seconds+' s':seconds/60+' min');if(seconds===60)option.selected=true;duration.append(option)}
 const time=node('output',{class:'practice-time',role:'timer','aria-live':'off','aria-label':label('Remaining time','Tiempo restante')},'01:00');
 const dial=node('div',{class:'practice-clock-dial'});
 const svgNS='http://www.w3.org/2000/svg',ring=document.createElementNS(svgNS,'svg');ring.setAttribute('viewBox','0 0 100 100');ring.setAttribute('aria-hidden','true');ring.setAttribute('focusable','false');ring.setAttribute('class','practice-clock-ring');
 const circle=cls=>{const arc=document.createElementNS(svgNS,'circle');for(const [key,value] of Object.entries({class:cls,cx:50,cy:50,r:44,pathLength:100,fill:'none'}))arc.setAttribute(key,String(value));return arc};
 const track=circle('practice-clock-track'),arc=circle('practice-clock-arc');ring.append(track,arc);dial.append(ring,time);
 const status=node('p',{class:'practice-tool-status',role:'status'});
 const row=node('div',{class:'practice-tool-row'});
 const start=node('button',{type:'button',class:'btn btn-dark btn-small','data-practice-timer':'start'},label('Start','Empezar'));
 const reset=node('button',{type:'button',class:'btn btn-outline btn-small'},label('Reset','Reiniciar'));
 row.append(start,reset);timer.append(duration,dial,status,row);
 const counter=node('section',{class:'practice-tool-panel','aria-label':label('Repetition counter','Contador de repeticiones')});
 counter.append(node('h3',{},label('Repetitions','Repeticiones')),node('p',{class:'practice-tool-hint'},label('Tap +1 after each repetition. Use − to correct the count.','Pulsa +1 después de cada repetición. Usa − para corregir el recuento.')));
 const count=node('output',{class:'practice-time','data-practice-count':'1','aria-live':'polite'},'0');
 const countRow=node('div',{class:'practice-tool-row'});
 const minus=node('button',{type:'button',class:'btn btn-outline btn-small','aria-label':label('Remove one repetition','Quitar una repetición')},'−');
 const plus=node('button',{type:'button',class:'btn btn-dark btn-small','aria-label':label('Add one repetition','Añadir una repetición')},'+1');
 const clear=node('button',{type:'button',class:'btn btn-outline btn-small'},label('Reset','Reiniciar'));
 const drawCount=()=>{count.textContent=String(reps);minus.disabled=reps===0;plus.disabled=reps===999};
 minus.onclick=()=>{reps=Math.max(0,reps-1);drawCount()};plus.onclick=()=>{reps=Math.min(999,reps+1);drawCount()};clear.onclick=()=>{reps=0;drawCount()};drawCount();
 countRow.append(minus,plus,clear);counter.append(count,countRow);
 grid.append(timer,counter);
 const notePanel=node('section',{class:'practice-tool-panel'});
 const noteLabel=node('label',{for:'practicePersonalNote'},label('Personal notes','Notas personales'));
 const textarea=node('textarea',{id:'practicePersonalNote',class:'field',maxlength:1000,rows:4,placeholder:label('What worked? What should you repeat?','¿Qué salió bien? ¿Qué debes repasar?')});
 const savedNote=practice?.note(lessonId)||'',restoredDraft=practice?.noteDraft(lessonId);textarea.value=restoredDraft?.value??savedNote;textarea.setAttribute('aria-describedby','practiceNotePrivacy');
 const save=node('button',{type:'button',class:'btn btn-outline btn-small'},label('Save note','Guardar nota'));
 const noteStatus=node('span',{role:'status',class:'practice-tool-status','data-note-state':'idle'},label('Changes are saved automatically on this device.','Los cambios se guardan automáticamente en este dispositivo.'));
 const privacy=node('small',{id:'practiceNotePrivacy',class:'practice-note-privacy'},label('Stored in this browser, not sent to your teacher. Other people with access to this browser may see them.','Se guardan en este navegador, no se envían a tu profesora. Otras personas con acceso a este navegador podrían verlas.'));
 const noteActions=node('div',{class:'practice-tool-row'});
 const erase=node('button',{type:'button',class:'btn btn-outline btn-small','data-practice-note-clear':'1'},label('Clear note','Borrar nota'));
 const undo=node('button',{type:'button',class:'btn btn-outline btn-small'},label('Undo clear','Deshacer borrado'));undo.hidden=true;
 let clearedText=null;
 const recover=node('button',{type:'button',class:'btn btn-outline btn-small'},label('Use saved version','Usar versión guardada'));recover.hidden=true;
 const autosave=noteAutosave({initial:restoredDraft?.expected??savedNote,write:(value,expected)=>practice?.saveNote(lessonId,value,expected)===true,onState:phase=>{
  noteStatus.dataset.noteState=phase;
  recover.hidden=phase!=='error';
  noteStatus.textContent=({idle:label('Changes are saved automatically on this device.','Los cambios se guardan automáticamente en este dispositivo.'),pending:label('Saving…','Guardando…'),saved:label('Saved on this device','Guardada en este dispositivo'),error:label('Not saved. Storage may be unavailable, or another tab changed this note. Copy your text before reloading or signing out. You can retry or use the saved version.','No se guardó. El almacenamiento puede no estar disponible u otra pestaña cambió la nota. Copia el texto antes de recargar o cerrar sesión. Puedes reintentar o usar la versión guardada.')})[phase]||'';
 }});
 const updateNoteControls=()=>{erase.disabled=!textarea.value;undo.hidden=clearedText===null};
 textarea.addEventListener('input',()=>{clearedText=null;autosave.edit(textarea.value);updateNoteControls()});
 textarea.addEventListener('blur',()=>{if(['pending','error'].includes(autosave.state()))autosave.flush()});
 save.onclick=()=>autosave.flush();
 recover.onclick=()=>{const current=practice?.note(lessonId)||'';practice?.discardNoteDraft(lessonId);textarea.value=current;clearedText=null;autosave.adopt(current);updateNoteControls();textarea.focus({preventScroll:true})};
 erase.onclick=()=>{if(!textarea.value)return;clearedText=textarea.value;textarea.value='';autosave.edit('');autosave.flush();updateNoteControls();textarea.focus({preventScroll:true})};
 undo.onclick=()=>{if(clearedText===null)return;textarea.value=clearedText;clearedText=null;autosave.edit(textarea.value);autosave.flush();updateNoteControls();textarea.focus({preventScroll:true})};
 updateNoteControls();noteActions.append(save,erase,undo,recover);
 if(restoredDraft){autosave.edit(textarea.value);autosave.flush()}
 const flushNote=()=>{if(['pending','error'].includes(autosave.state()))autosave.flush()};
 const hidePractice=()=>{flushNote();clock.pause();update()};
 window.addEventListener('pagehide',hidePractice);
 notePanel.append(noteLabel,textarea,noteActions,noteStatus,privacy);
 const self=node('section',{class:'practice-tool-panel'});
 self.append(node('h3',{},label('How did this feel?','¿Cómo te sentiste?')),node('p',{class:'description'},label('A personal reflection, not a teacher assessment.','Una reflexión personal, no una evaluación de la profesora.')));
 const choices=node('div',{class:'practice-tool-row','role':'group','aria-label':label('Self-assessment','Autoevaluación')});
 const feedback=node('p',{class:'practice-tool-status',role:'status'});
 const options=[['comfortable',label('Comfortable','Me resulta fácil')],['repeat',label('Needs practice','Necesita práctica')],['difficult',label('Challenging','Difícil')]];
 const draw=()=>{const current=practice?.rating(lessonId)||'';for(const control of choices.querySelectorAll('button')){const selected=control.dataset.rating===current;control.setAttribute('aria-pressed',String(selected));control.classList.toggle('btn-dark',selected);control.classList.toggle('btn-outline',!selected)}};
 for(const [value,text] of options){
  const control=node('button',{type:'button',class:'btn btn-outline btn-small','data-rating':value,'aria-pressed':'false'},text);
  control.onclick=()=>{const next=practice?.rating(lessonId)===value?'':value;
   if(practice?.setRating(lessonId,next)){draw();feedback.textContent=next?label('Reflection saved on this device','Reflexión guardada en este dispositivo'):label('Reflection cleared','Reflexión eliminada')}
   else feedback.textContent=label('Could not save. Check browser storage.','No se pudo guardar. Comprueba el almacenamiento.');
  };choices.append(control);
 }
 self.append(choices,feedback);draw();
 inner.append(desc,node('h3',{class:'practice-group-label'},label('During practice','Durante la práctica')),grid);const rhythm=mountRhythm(inner,{label});inner.append(node('h3',{class:'practice-group-label'},label('After practice','Después de la práctica')),self,notePanel);details.append(inner);root.append(details);
 let lastPhase='',lastFraction=null;
 const update=()=>{
  if(disposed)return;
  const {phase,seconds,duration:total}=clock.snapshot();
  const fraction=phase==='ready'||phase==='idle'?1:phase==='done'?0:Math.max(0,Math.min(1,seconds/total));
  if(fraction!==lastFraction){arc.classList.toggle('is-ticking',phase==='running'&&lastPhase==='running');arc.style.strokeDashoffset=String((1-fraction)*100);lastFraction=fraction}
  if(phase!=='running')arc.classList.remove('is-ticking');
  const display=phase==='ready'?String(seconds):String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');if(time.textContent!==display)time.textContent=display;
  if(phase!==lastPhase){
   if(phase==='done'&&!document.hidden&&root.isConnected)practice?.activity?.record('timer',lessonId);
   status.textContent=({idle:label('Ready when you are','Cuando estés lista'),ready:label('Get into position','Colócate en posición'),running:label('Practice in progress','Práctica en curso'),paused:label('Paused','En pausa'),done:label('Time is up. Rest if you need to.','Tiempo terminado. Descansa si lo necesitas.')})[phase];
   lastPhase=phase;
  }
  const action=phase==='running'||phase==='ready'?label('Pause','Pausar'):phase==='paused'?label('Resume','Continuar'):label('Start','Empezar');if(start.textContent!==action)start.textContent=action;
  duration.disabled=phase==='running'||phase==='ready'||phase==='paused';
  if(!['ready','running'].includes(phase)&&interval!==null){clearInterval(interval);interval=null}
 };
 const tick=()=>{update();if(interval===null&&['ready','running'].includes(clock.snapshot().phase))interval=setInterval(update,100)};
 start.onclick=()=>{if(['running','ready'].includes(clock.snapshot().phase))clock.pause();else clock.start();tick()};
 reset.onclick=()=>{clock.reset(Number(duration.value));update()};
 duration.onchange=()=>{clock.reset(Number(duration.value));update()};
 const pause=()=>{clock.pause();update()};
 const visibility=()=>{if(document.hidden){pause();flushNote()}};
 document.addEventListener('visibilitychange',visibility);
 details.addEventListener('toggle',()=>{if(!details.open){pause();rhythm.stop()}});
 update();
 return ()=>{disposed=true;rhythm.dispose();autosave.close();clearInterval(interval);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',hidePractice)};
}
