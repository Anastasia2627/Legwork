// Shared server/client copy and conservative public-image metadata. No indexing decisions.
const copy={
 en:{
  '/about':{title:'Svitlana Yurchak | Exotic Pole Coach & Flexi Legs Creator',description:'Meet Svitlana Yurchak, exotic pole artist and coach. Learn how she developed the Flexi Legs technique and how she teaches legwork online.',heading:'Svitlana Yurchak.'},
  '/shop':{title:'Online Pole Dance Classes & Bundles | Legwork',description:'Explore individual online pole dance video classes and lesson bundles at your own pace.',heading:'Video lessons'},
  '/courses':{title:'Online Pole Dance Courses | Legwork',description:'Explore published online pole dance courses and training programs.',heading:'Online pole dance courses'}
 },
 es:{
  '/about':{title:'Svitlana Yurchak | Profesora de exotic pole y creadora de Flexi Legs',description:'Conoce a Svitlana Yurchak, artista y profesora de exotic pole. Descubre cómo creó la técnica Flexi Legs y cómo enseña legwork online.',heading:'Svitlana Yurchak.'},
  '/shop':{title:'Clases y paquetes de pole dance en línea | Legwork',description:'Explora videoclases de pole dance en línea y paquetes de clases a tu ritmo.',heading:'Videoclases'},
  '/courses':{title:'Cursos de pole dance en línea | Legwork',description:'Descubre los cursos de pole dance en línea y programas de formación publicados.',heading:'Cursos de pole dance en línea'}
 },
 uk:{
  '/shop':{title:'Онлайн-відеоуроки pole dance та комплекти | Legwork',description:'Переглядайте окремі онлайн-відеоуроки pole dance та комплекти у власному темпі.',heading:'Відеоуроки'},
  '/courses':{title:'Онлайн-курси pole dance | Legwork',description:'Переглядайте опубліковані онлайн-курси pole dance та навчальні програми.',heading:'Онлайн-курси pole dance'}
 }
};
export function catalogSeo(path,lang='en'){return (copy[lang]||copy.en)[path]||null}
const imageSlots={'/about':'mentorship_portrait','/':'home_hero_poster','/course':'course_hero','/shop':'shop_hero_poster','/mentorship':'mentorship_hero_poster'};
export function seoImageSlot(path){return Object.hasOwn(imageSlots,path)?imageSlots[path]:null}
export function approvedSeoImage(record,origin){
 if(!record||typeof record.url!=='string'||typeof record.alt!=='string'||!record.alt.trim())return null;
 const raw=record.url.trim();let url;
 try{if(raw.startsWith('/')&&!/^\/\/|^\/api\//.test(raw)){if(!/^\/media\/[a-zA-Z0-9/_-]+(?:\.(?:webp|png|jpe?g))?$/.test(raw))return null;url=new URL(raw,origin)}else url=new URL(raw)}catch{return null}
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash||!url.hostname.includes('.')||/^(?:\d+\.)|(?:\.local|\.internal)$|localhost/i.test(url.hostname)||/^\/(?:api|admin|private)(?:\/|$)/i.test(url.pathname))return null;
 return {url:url.href,alt:record.alt.trim().slice(0,160)};
}
