// Coordinate fixed UI with the actual visual viewport, not just focus.
// No user-agent detection, synthetic keyboard, scroll interception or stored form values.
// Resolve a scale-1 visual rectangle inside the fixed-position layout viewport.
// Keep CSS pixel bounds conservative so fractional values cannot push a control outside.
export function mobileVisualGeometry({layoutWidth,layoutHeight,clientWidth,clientHeight,visualWidth,visualHeight,offsetLeft=0,offsetTop=0,scale=1}={}){
 const positive=value=>Number.isFinite(value)&&value>0;
 if(!positive(layoutWidth)||!positive(layoutHeight)||!positive(scale)||scale>1.05)return null;
 const vw=Math.min(layoutWidth,positive(visualWidth)?visualWidth:positive(clientWidth)?clientWidth:layoutWidth);
 const vh=Math.min(layoutHeight,positive(visualHeight)?visualHeight:positive(clientHeight)?clientHeight:layoutHeight);
 const origin=(value,max)=>Math.min(Math.max(0,Number.isFinite(value)?value:0),Math.max(0,max));
 const x=origin(offsetLeft,layoutWidth-vw),y=origin(offsetTop,layoutHeight-vh);
 const left=Math.ceil(x),top=Math.ceil(y),right=Math.floor(x+vw),bottomEdge=Math.floor(y+vh);
 const width=right-left,height=bottomEdge-top;
 if(width<1||height<1)return null;
 return {width,height,left,top,bottom:Math.max(0,Math.ceil(layoutHeight-bottomEdge))};
}

if(typeof document!=='undefined'&&typeof window!=='undefined'){
const doc=document.documentElement,viewport=window.visualViewport;
const mobile=matchMedia('(max-width:850px)');
let restingHeight=0,restingWidth=0,frame=0;
const editable=()=>{const el=document.activeElement;return Boolean(el&&(el.matches('textarea:not([readonly]),[contenteditable="true"]')||el.matches('input:not([readonly]):not([disabled]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=hidden]):not([type=file]):not([type=range]):not([type=color]):not([type=date]):not([type=time])')))};
function update(){
 frame=0;
 const width=doc.clientWidth,height=viewport?.height||window.innerHeight,scale=viewport?.scale||1,focused=editable();
 const geometry=mobile.matches?mobileVisualGeometry({layoutWidth:window.innerWidth,layoutHeight:window.innerHeight,clientWidth:doc.clientWidth,clientHeight:doc.clientHeight,visualWidth:viewport?.width,visualHeight:viewport?.height,offsetLeft:viewport?.offsetLeft,offsetTop:viewport?.offsetTop,scale:viewport?.scale??1}):null;
 for(const key of ['width','height','left','top','bottom']){
  if(geometry)doc.style.setProperty('--mobile-visual-'+key,geometry[key]+'px');
  else doc.style.removeProperty('--mobile-visual-'+key);
 }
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
}
