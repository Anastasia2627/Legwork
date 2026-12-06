// Explicit, opt-in screen wake lock. Never reacquire automatically.
export function wakeLockController(request,onState=()=>{}){
 let generation=0,lock=null,active=false,state='idle';
 const report=next=>{state=next;onState(next)};
 const release=async sentinel=>{try{await sentinel?.release()}catch{/* Browser owns the underlying resource. */}};
 const disable=()=>{generation++;active=false;const previous=lock;lock=null;report('idle');void release(previous)};
 const enable=async()=>{
  if(active||typeof request!=='function')return;
  active=true;const token=++generation;report('requesting');
  try{
   const sentinel=await request();
   if(token!==generation||!active){await release(sentinel);return}
   if(!sentinel||sentinel.released){active=false;report('released');return}
   lock=sentinel;
   sentinel.addEventListener('release',()=>{if(lock!==sentinel)return;lock=null;active=false;generation++;report('released')},{once:true});
   report('active');
  }catch{if(token===generation){lock=null;active=false;report('unavailable')}}
 };
 return {enable,disable,state:()=>state};
}
export function mountPracticeMode(screen,{label,toolkit}){
 if(!screen)return ()=>{};
 const shell=screen.closest('.study-shell');if(!shell)return ()=>{};
 const toolbar=document.createElement('div');toolbar.className='study-mode-toolbar';
 const mode=document.createElement('button');mode.type='button';mode.id='studyPracticeMode';mode.className='btn btn-outline btn-small';mode.setAttribute('aria-pressed','false');mode.textContent=label('Practice mode','Modo de práctica');
 const wake=document.createElement('button');wake.type='button';wake.id='studyKeepAwake';wake.className='btn btn-outline btn-small';wake.hidden=true;wake.setAttribute('aria-pressed','false');
 const status=document.createElement('p');status.className='study-mode-status';status.setAttribute('role','status');status.hidden=true;
 toolbar.append(mode,wake,status);screen.querySelector('.study-practice-tools')?.before(toolbar);
 let enabled=false,disposed=false,wasOpen=false,sidebarWasOpen=false;
 const supported=typeof navigator.wakeLock?.request==='function';
 const controller=wakeLockController(supported?()=>navigator.wakeLock.request('screen'):null,phase=>{
  if(disposed)return;
  const active=phase==='active',pending=phase==='requesting';
  wake.setAttribute('aria-pressed',String(active));wake.disabled=pending||!supported;
  wake.textContent=active?label('Allow screen to sleep','Permitir apagar la pantalla'):label('Keep screen awake','Mantener pantalla activa');
  status.textContent=({idle:supported?label('Optional: keep the screen awake during practice.','Opcional: mantén la pantalla activa durante la práctica.'):label('Screen wake lock is not supported in this browser.','Este navegador no permite mantener la pantalla activa.'),requesting:label('Requesting screen wake lock…','Solicitando mantener la pantalla activa…'),active:label('Screen stays awake while you are here.','La pantalla permanece activa mientras estés aquí.'),released:label('Screen wake lock ended. You can turn it on again.','La pantalla puede apagarse. Puedes volver a activarla.'),unavailable:label('Screen wake lock unavailable. You can continue practising.','No se pudo mantener la pantalla activa. Puedes seguir practicando.')})[phase];
 });
 const setMode=value=>{
  enabled=value;shell.classList.toggle('is-practice-mode',value);
  mode.setAttribute('aria-pressed',String(value));mode.textContent=value?label('Exit practice mode','Salir del modo de práctica'):label('Practice mode','Modo de práctica');
  wake.hidden=!value;status.hidden=!value;
  controller.disable();
  const details=toolkit?.querySelector('details'),sidebar=document.getElementById('studySidebar'),toggle=document.getElementById('toggleSyllabus');
  if(value){wasOpen=!!details?.open;sidebarWasOpen=!!sidebar?.classList.contains('open');if(details)details.open=true;sidebar?.classList.remove('open');toggle?.setAttribute('aria-expanded','false')}
  else{if(details&&!wasOpen)details.open=false;if(sidebarWasOpen){sidebar?.classList.add('open');toggle?.setAttribute('aria-expanded','true')}}
 };
 mode.onclick=()=>setMode(!enabled);
 wake.onclick=()=>{if(!enabled||disposed||document.hidden)return;if(controller.state()==='active')controller.disable();else void controller.enable()};
 const visibility=()=>{if(document.hidden)controller.disable()};
 const pagehide=()=>controller.disable();
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pagehide);
 controller.disable();
 return ()=>{if(disposed)return;controller.disable();disposed=true;document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pagehide);shell.classList.remove('is-practice-mode');toolbar.remove()};
}
