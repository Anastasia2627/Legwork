import {publicEditorialFields} from './editorial.js';
import {catalogSeo,seoImageSlot,approvedSeoImage} from '../public/catalog-seo.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clip=(value,max)=>Array.from(String(value??'').trim().replace(/\s+/g,' ')).slice(0,max).join('');
const staticPages={
 '/':{page:'home',labels:{en:'Home',es:'Inicio'}},
 '/courses':{labels:{en:'All courses',es:'Cursos'}},
 '/shop':{labels:{en:'Classes',es:'Clases'}},
 '/about':{labels:{en:'About',es:'Sobre mí'}},
 '/mentorship':{page:'mentorship',labels:{en:'Mentorship',es:'Mentoría'}}
};

// Shared route registry; Express retains its parameter route while the edge
// only forwards the existing strict shape for individual course slugs.
const courseSlugRoute='/course/:slug';
const nodePageRoutes=['/','/courses','/course',courseSlugRoute,'/shop','/mentorship','/es','/es/course','/es/mentorship','/es/shop','/es/courses','/about','/es/about'];
const fixedPublicPages=new Set(nodePageRoutes.filter(path=>path!==courseSlugRoute));
export const publicNodePageRoutes=()=>[...nodePageRoutes];
export const isFixedPublicPage=path=>fixedPublicPages.has(path);
export const isPublicPage=path=>isFixedPublicPage(path)||/^\/course\/[a-z0-9-]{2,80}$/.test(path);

const staticPaths=Object.keys(staticPages);
const localized=new Set([...staticPaths,'/course']);
export function canonicalOrigin(value){
 try{const u=new URL(value);return u.protocol==='https:'&&u.pathname==='/'&&!u.search&&!u.hash&&!u.username&&!u.password?u.origin:null}catch{return null}
}
export function seoIndexAllowed({enabled,stage,origin,requestOrigin}){
 return enabled===true&&stage==='production'&&!!canonicalOrigin(origin)&&canonicalOrigin(origin)===requestOrigin;
}
const coursePath=c=>c.slug==='legwork-lab'?'/course':'/course/'+encodeURIComponent(c.slug);
const langPath=(path,lang)=>lang==='es'?(path==='/'?'/es':'/es'+path):path;
// The profile has no database-owned text or product facts. Serve this small
// version when the edge and the Durable Object run different releases.
export function staticTeacherProfile(path){
 if(path!=='/about'&&path!=='/es/about')return null;
 const lang=path==='/about'?'en':'es';
 const copy=catalogSeo('/about',lang);
 const links=['/','/shop','/mentorship','/about'].map(base=>({
  path:langPath(base,lang),title:staticPages[base].labels[lang]
 }));
 return {path,lang,...copy,intro:copy.description,links,alternates:{en:'/about',es:'/es/about'}};
}

export function publicSeoModel(db,path){
 const courses=db.prepare("SELECT c.id,c.slug,c.title,c.description,c.price,c.guru_price,(SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.published=1) AS lesson_count FROM courses c WHERE c.active=1 ORDER BY c.id").all();
 const list=courses.filter(c=>/^[a-z0-9-]{2,80}$/.test(c.slug));
 const flagship=list.find(c=>c.slug==='legwork-lab');
 // A single program has no separate directory. Omit the redirect from search.
 const pages=staticPaths.filter(p=>p!=='/courses'||list.length!==1);
 const paths=[...pages,...list.map(coursePath),...pages.map(p=>langPath(p,'es')),...(flagship?['/es/course']:[])];
 if(path==='sitemap')return {paths};
 const es=path==='/es'||path.startsWith('/es/'),lang=es?'es':'en',base=es?(path.slice(3)||'/'):path;
 if(es&&!localized.has(base))return null;
 if(base==='/courses'&&list.length===1){
  return {path:flagship?langPath('/course',lang):coursePath(list[0]),redirect:302};
 }
 const course=base==='/course'||base==='/course/legwork-lab'?flagship:list.find(c=>coursePath(c)===base);
 if(base.startsWith('/course/')||base==='/course'){
  if(!course)return null;
 }else if(!Object.hasOwn(staticPages,base))return null;
 const canonical=course?coursePath(course):base;
 let entry=staticPages[canonical]||{};
 if(course&&course.slug==='legwork-lab')entry={page:'course'};
 let title,description,heading,intro;
 if(entry.page){

  let stored={};try{stored=JSON.parse(db.prepare('SELECT content_json FROM editorial_content WHERE page=? AND lang=?').get(entry.page,lang)?.content_json||'{}')}catch{}
  const fields=publicEditorialFields(entry.page,lang,stored);
  const get=key=>fields[key];
  title=get('metaTitle');description=get('metaDescription');heading=get('headline')||[get('headlineTop'),get('headlineAccent')].filter(Boolean).join(' ');intro=get('intro');
 }else if(course){title=course.title+' | Legwork';description=course.description;heading=course.title;intro=course.description;}
 else{({title,description,heading}=catalogSeo(canonical,lang));intro=description;}
 let poster=null;const slot=seoImageSlot(canonical);if(slot)try{poster=db.prepare('SELECT url,alt FROM site_media WHERE slot=?').get(slot)||null}catch{}
 const links=[
  ...pages.map(path=>({path:langPath(path,lang),title:staticPages[path].labels[lang]})),
  ...list.map(c=>({path:c.slug==='legwork-lab'?langPath(coursePath(c),lang):coursePath(c),title:c.title}))
 ];
 return {path:langPath(canonical,lang),lang,title:clip(title,100),description:clip(description||title,170),heading:clip(heading||title,180),intro:clip(intro||description,1000),course:course?{title:course.title,description:course.description,lesson_count:course.lesson_count}:null,alternates:localized.has(canonical)?{en:canonical,es:langPath(canonical,'es')}:null,links,poster};
}
export function renderPublicSeo(template,model,origin,indexAllowed=false){
 const canonical=origin+model.path,title=esc(model.title),description=esc(model.description);
 const alternates=model.alternates?Object.entries({...model.alternates,'x-default':model.alternates.en}).map(([lang,path])=>'<link rel="alternate" hreflang="'+lang+'" href="'+esc(origin+path)+'">').join(''):'';
 const school={'@type':'EducationalOrganization',name:'Legwork Online School',url:origin+'/'};
 const structured={'@context':'https://schema.org','@type':'WebPage',name:model.title,description:model.description,url:canonical,inLanguage:model.lang,publisher:school};
 if(model.course){
  Object.assign(structured,{'@type':'Course',name:model.course.title,description:model.course.description||model.description,provider:school});
 }else if(model.path==='/'||model.path==='/es'){
  Object.assign(structured,{'@type':'WebSite',name:school.name,alternateName:'Legwork'});
 }else if(model.path.endsWith('/about')){
  Object.assign(structured,{'@type':'ProfilePage',mainEntity:{'@type':'Person',name:'Svitlana Yurchak',jobTitle:model.lang==='es'?'Profesora de exotic pole':'Exotic pole coach',worksFor:school}});
 }
 const poster=approvedSeoImage(model.poster,origin);
 if(poster)structured.image={'@type':'ImageObject',url:poster.url,caption:poster.alt};
 if(!model.course&&/\/(shop|courses)$/.test(model.path))structured['@type']='CollectionPage';
 if(model.path!=='/'&&model.path!=='/es'){
  structured.breadcrumb={'@type':'BreadcrumbList',itemListElement:[
   {'@type':'ListItem',position:1,name:model.lang==='es'?'Inicio':'Home',item:origin+(model.lang==='es'?'/es':'/')},
   {'@type':'ListItem',position:2,name:model.heading||model.title,item:canonical}
  ]};
 }
 const json=JSON.stringify(structured).replace(/</g,'\\u003c');
 const image=poster,imageTags=image?'<meta property="og:image" content="'+esc(image.url)+'"><meta property="og:image:alt" content="'+esc(image.alt)+'"><meta name="twitter:image" content="'+esc(image.url)+'"><meta name="twitter:image:alt" content="'+esc(image.alt)+'">':'';
 const tags='<meta name="robots" content="'+(indexAllowed?'index,follow':'noindex,nofollow')+'" data-index-enabled="'+indexAllowed+'"><link rel="canonical" href="'+esc(canonical)+'">'+alternates+'<meta property="og:site_name" content="Legwork Online School"><meta name="twitter:title" content="'+title+'"><meta name="twitter:description" content="'+description+'"><meta property="og:type" content="website"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+description+'"><meta property="og:url" content="'+esc(canonical)+'"><meta property="og:locale" content="'+(model.lang==='es'?'es_ES':'en_US')+'"><meta name="twitter:card" content="'+(image?'summary_large_image':'summary')+'">'+imageTags+'<script type="application/ld+json" id="publicSeoSchema">'+json+'</script>';
 const fallback='<section class="seo-fallback section"><h1>'+esc(model.heading)+'</h1><p>'+esc(model.intro)+'</p><nav aria-label="'+(model.lang==='es'?'Páginas de la escuela':'School pages')+'">'+model.links.map(l=>'<a href="'+esc(l.path)+'">'+esc(l.title)+'</a>').join(' · ')+'</nav></section>';
 return template.replace(/<html lang="[^"]*">/,()=>'<html lang="'+model.lang+'">').replace(/<title>[^<]*<\/title>/,()=>'<title>'+title+'</title>').replace(/<meta name="description" content="[^"]*">/,()=>'<meta name="description" content="'+description+'">').replace('</head>',()=>tags+'</head>').replace(/<!--app-fallback-start-->[\s\S]*?<!--app-fallback-end-->|<div class="loading">Preparing your experience…<\/div>/,()=>fallback);
}
export function sitemapXml(origin,paths){
 const available=new Set(paths);
 const urls=Array.from(available,path=>{
  const base=path.replace(/^\/es(?=\/|$)/,'')||'/';
  const spanish=langPath(base,'es');
  const pair=localized.has(base)&&available.has(base)&&available.has(spanish);
  const variants=pair?{en:base,es:spanish,'x-default':base}:{};
  const links=Object.entries(variants).map(([lang,url])=>
   '<xhtml:link rel="alternate" hreflang="'+lang+'" href="'+esc(origin+url)+'"/>'
  ).join('');
  return '<url><loc>'+esc(origin+path)+'</loc>'+links+'</url>';
 });
 return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'+urls.join('')+'</urlset>';
}
export function robotsText(origin,enabled){
 return enabled?'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: '+origin+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n';
}
