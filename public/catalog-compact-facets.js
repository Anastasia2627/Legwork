// The compact catalog offers only useful choices based on published, playable
// content. This changes discoverability, never what a URL query can match.
import {catalogFacetOptions} from './catalog-facet-options.js';
const values=list=>[...new Set(list.filter(v=>typeof v==='string'&&v.trim()))];
const meaningful=list=>values(list).length>1?values(list):[];
const playableBundle=(bundle,byId)=>Array.isArray(bundle.lesson_ids)&&bundle.lesson_ids.length>0&&bundle.lesson_ids.every(id=>byId.get(Number(id))?.playback_ready===true);
export function compactCatalogFacets(sellingLessons,bundles,lang,allLessons=sellingLessons){
 const ready=sellingLessons.filter(l=>l.playback_ready===true);
 // Bundle members may be individually sale-paused; caller supplies only
 // playable bundles computed against the full catalog where necessary.
 const byId=new Map(allLessons.map(l=>[Number(l.id),l]));
 const readyBundles=bundles.filter(b=>playableBundle(b,byId));
 const text=v=>typeof v==='string'&&v.trim()?v:'';
 const metadata=ready.map(l=>({...l,category:text(l.category),teacher:text(l.teacher),equipment:text(l.equipment),focus:text(l.focus),kind:text(l.kind),level:text(l.level)}));
 const {categories,teachers,equipment,focuses,kinds,levels}=catalogFacetOptions(metadata,readyBundles.map(b=>({...b,direction:text(b.direction)})),lang);
 const known=ready.map(l=>Number(l.duration)).filter(n=>Number.isFinite(n)&&n>0).sort((a,b)=>a-b);
 let durations=[];
 if(known.length>=2&&known.length*2>=ready.length&&new Set(known).size>1){
  const limits=[10,15,20,30,45,60,...new Set(known)].sort((a,b)=>a-b),counts=new Set();
  for(const limit of limits){
   const count=known.filter(n=>n<=limit).length;
   if(count>0&&count<ready.length&&!counts.has(count)){durations.push(String(limit));counts.add(count)}
  }
  // More than six distinct choices are harder to scan; evenly sample the
  // measured range while retaining the shortest and longest useful bounds.
  if(durations.length>6){const all=durations;durations=Array.from({length:6},(_,i)=>all[Math.round(i*(all.length-1)/5)])}
 }
 return {categories:meaningful(categories),teachers:meaningful(teachers),equipment:meaningful(equipment),focuses:meaningful(focuses),kinds:meaningful(kinds.filter(k=>k!=='Bundle')),levels:meaningful(levels),durations};
}
