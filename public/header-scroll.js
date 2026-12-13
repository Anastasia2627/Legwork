// Public sticky navigation: direction hysteresis without layout shifts or scroll interception.
const header=document.querySelector('body > .header.shared-header');
const landscape=matchMedia('(max-height:480px) and (orientation:landscape)');
if(header){
 const root=document.documentElement;
 const scrollPosition=()=>Math.max(0,Math.min(window.scrollY,Math.max(0,root.scrollHeight-root.clientHeight)));
 let previous=scrollPosition(),distance=0,frame=0;
 const reveal=()=>{header.classList.remove('is-scroll-hidden');previous=scrollPosition();distance=0};
 const locked=()=>landscape.matches||header.getClientRects().length===0||header.inert||
  header.matches(':has(:focus-visible), :has(#nav.open), :has(.header-course-menu.is-open)')||
  document.body.matches('.cart-open,.shop-filters-open')||!!document.querySelector('dialog[open]');
 function update(){
  frame=0;
  const y=scrollPosition(),delta=y-previous;
  previous=y;
  if(locked()||y<=12){reveal();return}
  if(!delta)return;
  distance=(Math.sign(delta)===Math.sign(distance)?distance:0)+delta;
  if(distance>=14&&y>header.offsetHeight+12){header.classList.add('is-scroll-hidden');distance=0}
  else if(distance<=-10){header.classList.remove('is-scroll-hidden');distance=0}
 }
 window.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(update)},{passive:true});
 window.addEventListener('hashchange',reveal);
 window.addEventListener('pageshow',reveal);
 window.addEventListener('resize',reveal,{passive:true});
 landscape.addEventListener('change',reveal);
 header.addEventListener('focusin',reveal);
 // Menus can also be opened programmatically. Preserve their current position.
 const observer=new MutationObserver(()=>{if(locked())reveal()});
 observer.observe(header,{subtree:true,attributes:true,attributeFilter:['aria-expanded','inert']});
 observer.observe(document.body,{attributes:true,attributeFilter:['class']});
}
