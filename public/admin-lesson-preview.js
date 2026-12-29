/**
 * Staff-only, read-only preview of unsaved lesson form values.
 * Never embeds YouTube automatically or uploads a file before explicit Save.
 */
const blobPreviews=new Map();
export const coverLimitMB=20;
export const coverFileValid=file=>!!file&&['image/jpeg','image/png','image/webp'].includes(file.type)&&file.size>=16&&file.size<=coverLimitMB*1024*1024;
export const coverHint='JPG, PNG, WebP · '+coverLimitMB+' MB';


export function youtubeWatchUrl(value){
 const raw=String(value||'').trim();
 if(!raw)return '';
 try{
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.username||url.password||url.port)return '';
  const host=url.hostname.toLowerCase().replace(/^www\./,'');
  let id='';
  if(host==='youtu.be')id=url.pathname.split('/')[1]||'';
  else if(host==='youtube.com'||host==='youtube-nocookie.com'){
   const path=url.pathname.split('/').filter(Boolean);
   if(url.pathname==='/watch')id=url.searchParams.get('v')||'';
   else if(['shorts','embed','live'].includes(path[0]))id=path[1]||'';
  }else if(host==='m.youtube.com'&&url.pathname==='/watch')id=url.searchParams.get('v')||'';
  if(!/^[a-zA-Z0-9_-]{11}$/.test(id))return '';
  return 'https://www.youtube.com/watch?v='+id;
 }catch{return ''}
}

export function safeCoverPreviewUrl(value){
 const raw=String(value||'').trim();
 if(!raw||raw.includes('\\')||/[\u0000-\u001F\u007F]/.test(raw))return '';
 if(/^\/media\/[a-zA-Z0-9/_-]+(?:\.webp)?$/.test(raw))return raw;
 try{
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.username||url.password||url.port)return '';
  return url.href;
 }catch{return ''}
}

export function releaseAdminLessonPreviews(){
 for(const {url} of blobPreviews.values())URL.revokeObjectURL(url);
 blobPreviews.clear();
}

export function updateAdminLessonPreview(form){
 if(!form?.matches?.('[data-lesson-preview]'))return;
 const preview=form.querySelector('[data-preview-root]');
 if(!preview)return;
 const value=(name)=>form.elements.namedItem(name)?.value||'';
 const local=(en,es)=>preview.dataset?.language==='es'?es:en;
 const title=value('title').trim()||local('Untitled lesson','Clase sin título');
 const category=value('category').trim()||'LEGWORK';
 const level=value('level').trim()||local('All levels','Todos los niveles');
 const duration=Number(value('duration'));
 const price=Number(value('price'));
 const usd=form.elements.namedItem('price')?.dataset.currencyUnit==='usd'?price:price/100;
 const free=!!form.elements.namedItem('free')?.checked;
 const file=form.elements.namedItem('upload_image')?.files?.[0]||null;
 let cached=blobPreviews.get(form);
 if(cached&&cached.file!==file){
  URL.revokeObjectURL(cached.url);
  blobPreviews.delete(form);
  cached=null;
 }
 let cover='';
 let status='';
 if(file){
  if(coverFileValid(file)){
   if(!cached){
    cached={file,url:URL.createObjectURL(file)};
    blobPreviews.set(form,cached);
   }
   cover=cached.url;
   status=local('Previewing selected image. It will be uploaded only when you save.','La imagen se subirá al guardar.');
  }else status=local('Choose a file up to ','Elige un archivo de hasta ')+coverLimitMB+' MB · JPG, PNG, WebP';
 }else{
  cover=safeCoverPreviewUrl(value('cover_url'));
  status=value('cover_url').trim()&&!cover?local('Only an HTTPS URL or /media/ image path can be previewed.','Utiliza una URL HTTPS o una imagen de /media/.'):'';
 }
 const set=(slot,text)=>{const node=preview.querySelector('[data-preview-'+slot+']');if(node)node.textContent=text};
 set('title',title);
 set('category',category);
 set('meta',level+' · '+(Number.isFinite(duration)&&duration>0?duration+' min':local('Duration not set','Sin duración')));
 set('price',free?local('FREE','GRATIS'):Number.isFinite(price)&&price>=0?'$'+usd.toFixed(2):local('Set a valid price','Indica un precio válido'));
 set('image-status',status);
 const img=preview.querySelector('[data-preview-image]');
 const blank=preview.querySelector('[data-preview-placeholder]');
 if(img){
  if(cover){img.src=cover;img.alt=title+local(' cover preview',' · portada');img.hidden=false;}
  else{img.removeAttribute('src');img.alt='';img.hidden=true;}
 }
 const coverImage=form.querySelector('[data-lesson-cover-image]');
 if(coverImage){
  if(cover&&coverImage.getAttribute('src')!==cover){coverImage.hidden=false;coverImage.src=cover}
  if(!cover){coverImage.hidden=true;coverImage.removeAttribute('src')}
 }
 if(blank)blank.hidden=!!cover;
 const youtube=value('video_url').trim();
 const watch=youtubeWatchUrl(youtube);
 set('video',watch?local('YouTube link format looks valid (playback not checked)','Enlace válido. Reproducción sin comprobar.'):youtube?local('Invalid YouTube link — use an HTTPS watch, live, shorts or youtu.be URL','Enlace no válido. Usa un enlace HTTPS de YouTube.'):local('No video yet','Sin vídeo'));
 const link=preview.querySelector('[data-preview-video-link]');
 if(link){
  if(watch){link.href=watch;link.hidden=false;}
  else{link.removeAttribute('href');link.hidden=true;}
 }
}
