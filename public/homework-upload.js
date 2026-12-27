import {apiErrorMessage} from './error-messages.js?v=20261209-playback';
import {explicitCopy} from './public-copy.js';

const types=new Set(['application/pdf','image/jpeg','image/png','image/webp']);

export async function uploadHomework({id,file,signal,lang}){
 if(!file||!file.size||file.size>1024*1024||!types.has(file.type)){
  throw Error(explicitCopy(lang,'Only PDF, JPEG, PNG or WebP up to 1 MiB.','Solo PDF, JPEG, PNG o WebP de hasta 1 MiB.','Лише PDF, JPEG, PNG або WebP до 1 МіБ.'));
 }
 const response=await fetch('/api/learning/'+id+'/homework-file',{
  method:'POST',credentials:'same-origin',headers:{'Content-Type':file.type},body:file,signal
 });
 const result=await response.json().catch(error=>{
  if(error.name==='AbortError')throw error;
  return null;
 });
 if(!response.ok){
  const raw=typeof result?.error==='string'?result.error:'';
  throw Error(apiErrorMessage({status:response.status,raw,method:'POST',url:'/learning/homework-files',lang}));
 }
 if(result?.ok!==true||typeof result.homework_url!=='string'||!result.homework_url.trim()){
  throw Error(explicitCopy(lang,'Upload could not be confirmed. Check your lesson before uploading again.','No se pudo confirmar la subida. Comprueba tu clase antes de volver a subir el archivo.','Не вдалося підтвердити надсилання. Перевірте урок перед повторною спробою.'));
 }
 return result;
}
