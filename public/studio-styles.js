// Link placeholders preserve cascade order. Public visits never request Studio CSS.
const loading=new WeakMap();
function load(link){
 if(link.sheet)return Promise.resolve();
 if(loading.has(link))return loading.get(link);
 const task=new Promise((resolve,reject)=>{
  function complete(event){
   link.removeEventListener('load',complete);
   link.removeEventListener('error',complete);
   loading.delete(link);
   if(event.type==='load')resolve();
   else{
    link.removeAttribute('href');
    reject(Error('Studio styles could not be loaded'));
   }
  }
  link.addEventListener('load',complete);
  link.addEventListener('error',complete);
  link.href=link.dataset.studioStyle;
 });
 loading.set(link,task);
 return task;
}
export function loadStudioStyles(){
 return Promise.all([...document.querySelectorAll('link[data-studio-style]')].map(load));
}
