const normalizeKey=value=>value.trim().replace(/\s+/g,' ').toLowerCase();
// Exact and case-insensitive lookups are built once, only for a requested locale.
// All app entry points import this module under the same URL.
const loaders={
 es:()=>import('./i18n-es.js?v=20261227-enes1').then(module=>module.dictionary),
 uk:()=>import('./uk-ui.js?v=18').then(module=>module.ukUI)
};
const packs=new Map(),pending=new Map();
export function loadLanguage(lang){
 if(!Object.hasOwn(loaders,lang)||packs.has(lang))return Promise.resolve();
 if(!pending.has(lang)){
  const request=loaders[lang]().then(raw=>{
   packs.set(lang,{raw,index:new Map(Object.entries(raw).map(([key,value])=>[normalizeKey(key),value]))});
  }).finally(()=>pending.delete(lang));
  pending.set(lang,request);
 }
 return pending.get(lang);
}
const sourceNodes=new WeakMap();
const sourceAttrs=new WeakMap();
const counts=[
 [/^(\d+) CLASSES FOUND$/,m=>m[1]+' CLASES ENCONTRADAS'],
 [/^(\d+) lessons completed$/,m=>m[1]+' clases completadas'],
 [/^(\d+) USERS$/,m=>m[1]+' USUARIOS'],
 [/^(\d+) PENDING$/,m=>m[1]+' PENDIENTES'],
 [/^(\d+) TO REVIEW$/,m=>m[1]+' POR REVISAR'],
 [/^Payment #(\d+)$/,m=>'Pago n.º '+m[1]],
 [/^Certificate issued on (\d{4}-\d{2}-\d{2})$/,m=>'Certificado emitido el '+m[1]],
 [/^Certificate ID: (.+)$/,m=>'Número de certificado: '+m[1]],
 [/^Completed: (\d+\/\d+) · Homework submitted: (\d+\/\d+) · Instructor approved: (\d+\/\d+)$/,m=>'Completadas: '+m[1]+' · Entregadas: '+m[2]+' · Aprobadas: '+m[3]],
 [/^Requirements incomplete: (\d+\/\d+) lessons approved$/,m=>'Requisitos incompletos: '+m[1]+' clases aprobadas']
];
export function translateText(value,lang='en'){
 const raw=String(value??'');
 const pack=packs.get(lang);if(!pack)return raw;
 const {raw:dictionary,index}=pack;
 if(lang==='uk'){
  const trim=raw.trim();if(!trim)return raw;
  if(Object.hasOwn(dictionary,trim))return raw.replace(trim,dictionary[trim]);
  const translated=index.get(normalizeKey(trim));
  if(translated)return raw.replace(trim,trim===trim.toUpperCase()?translated.toUpperCase():translated);
  const arrow=/^(.+?)(\s*[↗→↓✕▶])$/.exec(trim);
  if(arrow)return raw.replace(trim,translateText(arrow[1],'uk')+arrow[2]);
  const count=/^(\d+(?:\s*\/\s*\d+)?) lessons completed$/i.exec(trim);
  if(count)return raw.replace(trim,count[1]+' уроків завершено');
  return raw;
 }
 if(lang!=='es')return raw;
 const trim=raw.trim(),start=raw.slice(0,raw.indexOf(trim)),end=raw.slice(raw.indexOf(trim)+trim.length);
 if(!trim)return raw;
 const exact=Object.hasOwn(dictionary,trim)?dictionary[trim]:index.get(normalizeKey(trim));
 if(typeof exact==='string')return start+exact+end;
 const arrow=/^(.+?)(\s*[↗→↓✕▶])$/.exec(trim);
 if(arrow&&dictionary[arrow[1]])return start+dictionary[arrow[1]]+arrow[2]+end;
 for(const [pattern,format] of counts){const match=trim.match(pattern);if(match)return start+format(match)+end;}
 return raw;
}
let hasTranslatedDOM=false;
export function translatePage(root,lang='en'){
 if(!root||(!hasTranslatedDOM&&lang==='en'))return;
 if(lang!=='en')hasTranslatedDOM=true;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 let node;
 while((node=walker.nextNode())){
  if(!node.parentElement||node.parentElement.closest('[data-no-i18n],script,style,code,pre,textarea,[contenteditable="true"]'))continue;
  const previous=sourceNodes.get(node);
  const original=previous&&previous.rendered===node.nodeValue?previous.original:node.nodeValue;
  const rendered=translateText(original,lang);
  sourceNodes.set(node,{original,rendered});
  if(node.nodeValue!==rendered)node.nodeValue=rendered;
 }
 const attrs=['placeholder','title','aria-label','aria-description','alt'];
 const selector=attrs.map(attr=>'['+attr+']').join(',');
 const elements=[...(root.matches?.(selector)?[root]:[]),...root.querySelectorAll(selector)];
 elements.forEach(el=>{
  if(el.closest('[data-no-i18n]'))return;
  const records=sourceAttrs.get(el)||{};
  for(const key of attrs){
   if(!el.hasAttribute(key)){delete records[key];continue}
   const current=el.getAttribute(key),previous=records[key];
   const original=previous&&previous.rendered===current?previous.original:current;
   const rendered=translateText(original,lang);
   records[key]={original,rendered};
   if(current!==rendered)el.setAttribute(key,rendered);
  }
  sourceAttrs.set(el,records);
 });
}
