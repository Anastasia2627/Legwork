// Official IFrame API, loaded only after a learner requests a video.
let pending=null;
// Browser containment for the external lesson frame. It is not DRM and cannot
// prevent a user from reading the embed URL or using browser context menus.
// Custom controls are optional; the provider still owns rendered attribution.
export const YOUTUBE_FRAME_SANDBOX='allow-scripts allow-same-origin allow-presentation';
export function youtubeEmbedUrl(id,origin,custom=false){
 if(!/^[a-zA-Z0-9_-]{11}$/.test(id))throw Error('Invalid video identifier');
 const url=new URL('https://www.youtube-nocookie.com/embed/'+id);
 url.search=new URLSearchParams({rel:'0',playsinline:'1',autoplay:'1',enablejsapi:'1',origin,controls:custom?'0':'1',disablekb:custom?'1':'0',fs:custom?'0':'1'}).toString();
 return url.href;
}
export function youtubeErrorKind(code){
 if(code===100)return 'missing';
 if(code===101||code===150)return 'embedding';
 if(code===153)return 'configuration';
 return 'retry';
}
export function loadYouTubeApi(){
 if(typeof window.YT?.Player==='function')return Promise.resolve(window.YT);
 if(pending)return pending;
 pending=new Promise((resolve,reject)=>{
  const previous=window.onYouTubeIframeAPIReady;
  const script=document.createElement('script');
  script.src='https://www.youtube.com/iframe_api';script.async=true;
  let settled=false;
  const finish=(error)=>{
   if(settled)return;settled=true;clearTimeout(timer);
   if(window.onYouTubeIframeAPIReady===ready)window.onYouTubeIframeAPIReady=previous;
   if(error){script.remove();reject(error)}else resolve(window.YT);
  };
  const ready=()=>{try{previous?.()}finally{if(typeof window.YT?.Player==='function')finish()}};
  const timer=setTimeout(()=>finish(Error('Player API unavailable')),12000);
  window.onYouTubeIframeAPIReady=ready;
  script.onerror=()=>finish(Error('Player API unavailable'));
  document.head.append(script);
 }).catch(error=>{pending=null;throw error});
 return pending;
}
