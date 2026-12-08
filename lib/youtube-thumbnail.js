// Fixed HTTPS origin, bounded memory and time, no redirects or upstream headers.
const LIMIT=512*1024,MAX_BYTES=8*1024*1024,MAX_ENTRIES=80,TTL=30*60*1000,NEGATIVE_TTL=60*1000;
export function createYoutubeThumbnailLoader(fetchImage=globalThis.fetch){
 const cache=new Map(),pending=new Map();let total=0;
 const remember=(key,bytes)=>{
  const old=cache.get(key);if(old)total-=old.bytes?.byteLength||0;
  cache.delete(key);cache.set(key,{bytes,expires:Date.now()+(bytes?TTL:NEGATIVE_TTL)});total+=bytes?.byteLength||0;
  while(cache.size>MAX_ENTRIES||total>MAX_BYTES){const first=cache.keys().next().value;total-=cache.get(first).bytes?.byteLength||0;cache.delete(first)}
  return bytes;
 };
 async function get(id){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4500);
  try{
   const response=await fetchImage('https://i.ytimg.com/vi/'+id+'/mqdefault.jpg',{redirect:'error',signal:controller.signal,headers:{Accept:'image/jpeg'}});
   if(response.status===404){await response.body?.cancel();return null}
   if(!response.ok||!/^image\/jpeg(?:;|$)/i.test(response.headers.get('content-type')||'')||Number(response.headers.get('content-length'))>LIMIT||!response.body){await response.body?.cancel();return null}
   const reader=response.body.getReader(),chunks=[];let size=0;
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>LIMIT){await reader.cancel();return null}chunks.push(value)}
   const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
   if(size<4||bytes[0]!==255||bytes[1]!==216||bytes[size-2]!==255||bytes[size-1]!==217)return null;
   return bytes;
  }finally{clearTimeout(timeout)}
 }
 return async id=>{
  if(typeof id!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(id))return null;
  const entry=cache.get(id);if(entry&&entry.expires>Date.now())return entry.bytes;
  if(pending.has(id))return pending.get(id);
  if(pending.size>=12)throw Error('Thumbnail queue busy');
  const task=get(id).then(bytes=>remember(id,bytes)).finally(()=>pending.delete(id));pending.set(id,task);return task;
 };
}
