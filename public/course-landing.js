// The purchase bar is navigation only; it never starts an order.
export function mountCourseLanding(root){
 if(!root)return;
 root._disposeCourseSticky?.();
 const life=new AbortController();
 const retirePicture=img=>{
  if(!(img instanceof HTMLImageElement)||!img.matches(".media-slot img,.course-review-frame img"))return;
  const figure=img.closest("figure");if(!figure)return;
  img.hidden=true;figure.hidden=true;
  const reviews=figure.closest(".course-approved-reviews");
  if(reviews&&!reviews.querySelector(".course-review-frame:not([hidden])"))reviews.hidden=true;
 };
 root.addEventListener("error",event=>retirePicture(event.target),{capture:true,signal:life.signal});
 for(const img of root.querySelectorAll(".media-slot img,.course-review-frame img"))if(img.complete&&!img.naturalWidth)retirePicture(img);
 const bar=root.querySelector('.course-sticky'),hero=root?.querySelector('.lab-hero'),prices=root?.querySelector('#prices');
 if(!bar||!hero||!prices){root._disposeCourseSticky=()=>{life.abort();delete root._disposeCourseSticky};return}
 const mobile=matchMedia('(max-width:760px)'),viewport=window.visualViewport;
 let frame=0;
 const update=()=>{
  frame=0;if(!root.isConnected)return;
  const bottom=viewport?.height||window.innerHeight,header=document.querySelector('.shared-header');
  const top=Math.max(0,header?.getBoundingClientRect().bottom||0),heroRect=hero.getBoundingClientRect(),priceRect=prices.getBoundingClientRect(),rootRect=root.getBoundingClientRect();
  const overlay=Boolean(document.querySelector('#nav.open,#cartDrawer.open,dialog[open]'))||document.documentElement.classList.contains('is-mobile-keyboard-open');
  const priceVisible=priceRect.top<bottom&&priceRect.bottom>top;
  const visible=mobile.matches&&bottom>480&&(viewport?.scale??1)<=1.05&&!overlay&&heroRect.bottom<=top&&!priceVisible&&rootRect.bottom>bottom;
  if(bar.hidden===visible)bar.hidden=!visible;
  // Preserve keyboard focus when the bar first appears underneath a control.
  const focused=document.activeElement;
  if(visible&&root.contains(focused)&&!bar.contains(focused)&&focused.matches(':focus-visible')){
   const rect=focused.getBoundingClientRect(),edge=bar.getBoundingClientRect().top;
   if(rect.top<bottom&&rect.bottom>edge)focused.scrollIntoView({block:'end',behavior:'instant'});
  }
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(update)};
 const opts={passive:true,signal:life.signal};
 window.addEventListener('scroll',schedule,opts);window.addEventListener('resize',schedule,opts);
 viewport?.addEventListener('resize',schedule,opts);viewport?.addEventListener('scroll',schedule,opts);
 mobile.addEventListener('change',schedule,{signal:life.signal});document.addEventListener('focusin',schedule,{signal:life.signal});
 const resize=new ResizeObserver(schedule);resize.observe(root);resize.observe(hero);resize.observe(prices);
 const overlays=new MutationObserver(schedule);overlays.observe(document.body,{attributes:true,subtree:true,attributeFilter:['open']});
 for(const node of [document.documentElement,document.getElementById('nav'),document.getElementById('cartDrawer')])if(node)overlays.observe(node,{attributes:true,attributeFilter:['class','open']});
 // Native dialogs are dynamic; their open state is also handled immediately by CSS.
 root._disposeCourseSticky=()=>{life.abort();resize.disconnect();overlays.disconnect();if(frame)cancelAnimationFrame(frame);bar.hidden=true;delete root._disposeCourseSticky};
 update();
}
