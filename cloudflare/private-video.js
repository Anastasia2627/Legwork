// Private original MP4 delivery. Never expose the bucket or its object keys to browsers.
export function videoByteRange(header,size){
 if(!Number.isSafeInteger(size)||size<1)return null;
 if(!header)return {offset:0,length:size,partial:false};
 const m=/^bytes=(\d*)-(\d*)$/.exec(header.trim());
 if(!m||(!m[1]&&!m[2]))return null;
 const a=m[1]?Number(m[1]):null,b=m[2]?Number(m[2]):null;
 if((a!==null&&!Number.isSafeInteger(a))||(b!==null&&!Number.isSafeInteger(b)))return null;
 if(a===null){if(b<1)return null;const length=Math.min(b,size);return {offset:size-length,length,partial:true}}
 if(a>=size||(b!==null&&b<a))return null;
 return {offset:a,length:Math.min(b??size-1,size-1)-a+1,partial:true};
}
const headers=()=>new Headers({'Cache-Control':'private, no-store','Content-Type':'video/mp4','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'});
export async function servePrivateVideo(request,bucket,authorize){
 const deny=status=>new Response(null,{status,headers:{'Cache-Control':'private, no-store'}});
 if(!['GET','HEAD'].includes(request.method))return deny(405);
 if(request.headers.get('Sec-Fetch-Site')==='cross-site')return deny(403);
 if(!bucket)return deny(404);
 try{
  const grant=await authorize();
  const key=grant.headers.get('X-Legwork-Video-Key');
  if(grant.status!==204||!key||!/^lessons\/[1-9]\d*\/(main|(introVideos|preparation|tutorials|examples|closingVideos)-(0|[1-9]\d?))\.mp4$/.test(key))return deny(grant.status===401?401:403);
  const meta=await bucket.head(key);
  if(!meta||meta.size<1||meta.httpMetadata?.contentType!=='video/mp4')return deny(404);
  const h=headers(),range=videoByteRange(request.headers.get('Range'),meta.size);
  if(!range){h.set('Content-Range','bytes */'+meta.size);return new Response(null,{status:416,headers:h})}
  h.set('Content-Length',String(range.length));h.set('ETag',meta.httpEtag);
  if(range.partial)h.set('Content-Range','bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+meta.size);
  if(request.method==='HEAD')return new Response(null,{status:range.partial?206:200,headers:h});
  const data=await bucket.get(key,{onlyIf:{etagMatches:meta.etag},...(range.partial?{range:{offset:range.offset,length:range.length}}:{})});
  if(!data?.body)return deny(503);
  return new Response(data.body,{status:range.partial?206:200,headers:h});
 }catch{return deny(503)}
}
