// Coordinate fixed UI with the actual visual viewport, not just focus.
// No user-agent detection, synthetic keyboard, scroll interception or stored form values.
const doc=document.documentElement,viewport=window.visualViewport;
const mobile=matchMedia('(max-width:850px)');
let restingHeight=0,restingWidth=0,frame=0;
const editable=()=>{const el=document.activeElement;return Boolean(el&&(el.matches('textarea:not([readonly]),[contenteditable="true"]')||el.matches('input:not([readonly]):not([disabled]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=hidden]):not([type=file]):not([type=range]):not([type=color]):not([type=date]):not([type=time])')))};
function update(){
 frame=0;
 const width=doc.clientWidth,height=viewport?.height||window.innerHeight,scale=viewport?.scale||1,focused=editable();
 if(!mobile.matches||scale>1.05){doc.classList.remove('is-mobile-keyboard-open');return}
 if(Math.abs(width-restingWidth)>30){restingWidth=width;restingHeight=Math.max(height,doc.clientHeight)}
 if(!focused)restingHeight=Math.max(height,doc.clientHeight);
 const keyboard=focused&&Math.max(restingHeight,doc.clientHeight)-height>=120;
 doc.classList.toggle('is-mobile-keyboard-open',keyboard);
 if(keyboard){
  doc.style.setProperty('--mobile-visible-height',Math.floor(height)+'px');
  doc.style.setProperty('--mobile-viewport-top',Math.max(0,Math.floor(viewport?.offsetTop||0))+'px');
 }else{
  doc.style.removeProperty('--mobile-visible-height');
  doc.style.removeProperty('--mobile-viewport-top');
 }
}
function schedule(){if(!frame)frame=requestAnimationFrame(update)}
window.addEventListener('resize',schedule,{passive:true});
viewport?.addEventListener('resize',schedule,{passive:true});
viewport?.addEventListener('scroll',schedule,{passive:true});
document.addEventListener('focusin',schedule);
document.addEventListener('focusout',schedule);
mobile.addEventListener('change',schedule);
schedule();
