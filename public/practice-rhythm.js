// Optional independent count-in rhythm. Never analyse or control lesson audio.
export const normalizeBpm=value=>Number.isFinite(Number(value))&&String(value).trim()!==''?Math.min(180,Math.max(40,Math.round(Number(value)))):80;
export function rhythmClock(now=()=>performance.now()){
 let bpm=80,epoch=0,running=false;
 const snapshot=()=>{const elapsed=running?Math.max(0,now()-epoch):0,index=Math.floor(elapsed*bpm/60000);return {running,bpm,index,beat:running?index%8+1:0}};
 const start=value=>{bpm=normalizeBpm(value);epoch=now();running=true;return snapshot()};
 const stop=()=>{running=false;return snapshot()};
 return {snapshot,start,stop};
}
const node=(tag,props={},text='')=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props))n.setAttribute(k,String(v));n.textContent=text;return n};
export function mountRhythm(root,{label}){
 const section=node('section',{class:'practice-tool-panel rhythm-panel','aria-label':label('Rhythm practice','Práctica de ritmo')});
 section.append(node('h3',{},label('Metronome & eight-count','Metrónomo y cuenta de ocho')),node('p',{class:'description'},label('Choose your own tempo. This does not measure or synchronize the video music.','Elige tu tempo. No mide ni sincroniza la música del vídeo.')));
 const row=node('div',{class:'rhythm-controls'}),bpmLabel=node('label',{for:'practiceBpm'},label('Tempo (BPM)','Tempo (BPM)')),bpm=node('input',{id:'practiceBpm',type:'number',min:40,max:180,step:1,value:80,class:'field'});
 const volLabel=node('label',{for:'practiceRhythmVolume'},label('Volume','Volumen')),volume=node('input',{id:'practiceRhythmVolume',type:'range',min:0,max:100,value:25});
 const mute=node('button',{type:'button',class:'btn btn-outline btn-small','aria-pressed':'true','data-rhythm-mute':'1'},label('Enable sound','Activar sonido'));
 const start=node('button',{type:'button',class:'btn btn-dark btn-small','data-rhythm-start':'1','aria-pressed':'false'},label('Start rhythm','Iniciar ritmo'));
 const status=node('p',{class:'practice-tool-status',role:'status'});
 const count=node('div',{class:'rhythm-count',role:'group','aria-label':label('Eight-count','Cuenta de ocho'),'aria-live':'off'});
 for(let i=1;i<=8;i++)count.append(node('span',{'data-rhythm-beat':i},String(i)));
 bpmLabel.append(bpm);volLabel.append(volume);row.append(bpmLabel,volLabel);
 const actions=node('div',{class:'practice-tool-row'});actions.append(start,mute);
 section.append(row,count,actions,status);root.append(section);
 const clock=rhythmClock();let timer=null,ctx=null,muted=true,disposed=false,last=-1,generation=0,audioState='muted';const voices=new Set();
 const silence=()=>{for(const voice of voices){try{voice.stop()}catch{}}voices.clear()};
 const audioReady=async()=>{
  const token=++generation;
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('unsupported');
   if(!ctx)ctx=new Audio();
   await ctx.resume();
   if(disposed||token!==generation||muted)return;
   audioState=ctx.state==='running'?'ready':'unavailable';
  }catch{if(!disposed&&token===generation)audioState='unavailable'}
  if(!disposed&&token===generation)report();
 };
 const report=()=>{
  const running=clock.snapshot().running;
  const state=muted?label('Sound off','Sin sonido'):audioState==='ready'?label('Sound on','Sonido activo'):audioState==='unavailable'?label('Audio unavailable. Visual count still works.','Audio no disponible. El conteo visual sigue funcionando.'):label('Preparing audio…','Preparando audio…');
  status.textContent=(running?label('Running','En marcha'):label('Stopped','Detenido'))+' · '+state;
 };
 const click=beat=>{
  if(muted||audioState!=='ready'||ctx?.state!=='running'||Number(volume.value)===0)return;
  try{
   const osc=ctx.createOscillator(),gain=ctx.createGain(),time=ctx.currentTime,level=Number(volume.value)/100*.15;
   osc.frequency.value=beat===1?1000:650;gain.gain.setValueAtTime(level,time);gain.gain.exponentialRampToValueAtTime(.0001,time+.045);
   osc.connect(gain);gain.connect(ctx.destination);voices.add(osc);osc.onended=()=>{voices.delete(osc);try{osc.disconnect();gain.disconnect()}catch{}};
   osc.start(time);osc.stop(time+.05);
  }catch{audioState='unavailable';report()}
 };
 const draw=()=>{
  if(disposed)return;
  const state=clock.snapshot();if(state.running&&(!root.isConnected||document.hidden)){stop();return}
  if(state.running&&state.index===last)return;
  last=state.running?state.index:-1;
  for(const n of count.children)n.classList.toggle('is-beat',Number(n.dataset.rhythmBeat)===state.beat);
  count.dataset.beat=String(state.beat);
  if(state.running)click(state.beat);
 };
 const stop=()=>{clock.stop();generation++;silence();clearInterval(timer);timer=null;start.textContent=label('Start rhythm','Iniciar ritmo');start.setAttribute('aria-pressed','false');bpm.disabled=false;draw();report()};
 start.onclick=()=>{
  if(clock.snapshot().running){stop();return}
  if(disposed||document.hidden)return;
  bpm.value=String(normalizeBpm(bpm.value));clock.start(Number(bpm.value));last=-1;
  bpm.disabled=true;start.textContent=label('Stop rhythm','Detener ritmo');start.setAttribute('aria-pressed','true');
  if(!muted)void audioReady();draw();report();timer=setInterval(draw,25);
 };
 mute.onclick=()=>{muted=!muted;mute.setAttribute('aria-pressed',String(muted));mute.textContent=muted?label('Enable sound','Activar sonido'):label('Mute sound','Silenciar');if(muted){generation++;audioState='muted';silence()}else{audioState='loading';void audioReady()}report()};
 volume.oninput=()=>{if(Number(volume.value)===0)silence()};
 const visibility=()=>{if(document.hidden)stop()};
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',stop);
 draw();report();
 return {stop,dispose(){if(disposed)return;stop();disposed=true;document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',stop);if(ctx)try{void ctx.close().catch(()=>{})}catch{} }};
}
