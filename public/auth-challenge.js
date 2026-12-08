let apiPromise;
function loadApi(){
 if(window.turnstile?.render)return Promise.resolve(window.turnstile);
 if(apiPromise)return apiPromise;
 apiPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
  let timer=setTimeout(()=>{script.remove();reject(Error('Verification could not load'))},12000);
  script.onload=()=>{clearTimeout(timer);window.turnstile?.render?resolve(window.turnstile):reject(Error('Verification could not load'))};
  script.onerror=()=>{clearTimeout(timer);script.remove();reject(Error('Verification could not load'))};
  document.head.append(script);
 }).catch(error=>{apiPromise=null;throw error});
 return apiPromise;
}
export async function mountAuthChallenge(form,{api,t}){
 if(!form)return;
 const button=form.querySelector('[type=submit]'),status=document.createElement('p');status.className='description';status.setAttribute('role','status');status.hidden=true;button.before(status);
 const host=document.createElement('div');host.className='auth-challenge';button.before(host);
 let widget=null,client=null,observer=null;
 const clean=()=>{observer?.disconnect();if(widget!==null)try{client?.remove(widget)}catch{}};
 try{
  const config=await api('/auth/challenge');
  if(!form.isConnected||config.enabled===false)return;
  if(!config.configured||!config.sitekey)throw Error('Verification unavailable');
  button.disabled=true;status.hidden=false;status.textContent=t('Loading security verification…','Cargando verificación de seguridad…');
  client=await loadApi();if(!form.isConnected)return;
  const ready=()=>{if(form.isConnected){status.hidden=true;if(form.dataset.sending!=='true')button.disabled=false}};
  const pending=()=>{if(form.isConnected){status.hidden=false;status.textContent=t('Complete the security verification to continue.','Completa la verificación de seguridad para continuar.');button.disabled=true}};
  widget=client.render(host,{sitekey:config.sitekey,action:form.elements.mode.value,size:'flexible',callback:ready,'expired-callback':pending,'error-callback':pending});
  form._resetTurnstile=()=>{if(form.isConnected){pending();try{client.reset(widget)}catch{}}};
  observer=new MutationObserver(()=>{if(!form.isConnected)clean()});observer.observe(document.body,{childList:true,subtree:true});
 }catch{if(form.isConnected){status.hidden=false;status.textContent=t('Security verification could not load. Reload this page to try again.','No se pudo cargar la verificación de seguridad. Recarga esta página.');button.disabled=true}}
}
