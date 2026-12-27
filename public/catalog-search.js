const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// Repair visual lookalikes in mixed-script words without transliterating Cyrillic.
const lookalikes={а:'a',е:'e',о:'o',р:'p',с:'c',х:'x',у:'y',і:'i'};
const foldMixed=value=>value.replace(/[\p{L}]+/gu,word=>/[a-z]/.test(word)&&/^[a-zаеорсхуі]+$/.test(word)?word.replace(/[аеорсхуі]/g,ch=>lookalikes[ch]):word);
const facetValues=value=>normalize(value).split(',').map(s=>s.trim()).filter(Boolean);
export function exactCatalogFacet(value,selected){
 return facetValues(value).includes(normalize(selected).trim());
}
export function catalogSearch(query){
 const terms=normalize(query).trim().split(/\s+/).filter(Boolean).map(term=>term.startsWith('#')?term:foldMixed(term));
 return (text,tags='')=>{
  const haystack=foldMixed(normalize(text));
  const tagSet=new Set(normalize(tags).split(/[,;\s]+/).map(tag=>tag.replace(/^#/,'')).filter(Boolean));
  return terms.every(term=>term.startsWith('#')?term.length>1&&tagSet.has(term.slice(1)):haystack.includes(term));
 };
}


// Compare to the current individual catalog, never the stored marketing price.
export function bundlePriceComparison(bundle,lessons,{owns=()=>false}={}){
 const ids=bundle?.lesson_ids;
 if(!Array.isArray(ids)||ids.length<2||new Set(ids).size!==ids.length||
  !Number.isSafeInteger(bundle.price)||bundle.price<0)return null;
 const byId=new Map(lessons.map(l=>[l.id,l]));
 const rows=ids.map(id=>byId.get(id));
 if(rows.some(l=>!l||!Number.isSafeInteger(l.price)||l.price<0))return null;
 // A paused class can still be sold in a bundle, but has no standalone offer.
 const needed = rows.filter(lesson => !lesson.free && !owns(lesson));
 if (needed.some(lesson => lesson.sale_paused === 1 || lesson.playback_ready === false)) return null;
 const separate=needed.reduce((sum,l)=>sum+l.price,0);
 if(!Number.isSafeInteger(separate))return null;
 return {separate,savings:Math.max(0,separate-bundle.price),rows};
}

export function recommendBundle(lessonId,bundles,lessons,{owns=()=>false,cart=[],bundleCart=[]}={}){
 const blocked=new Set(cart.filter(id=>id!==lessonId));
 for(const b of bundles)if(bundleCart.includes(b.id))for(const id of b.lesson_ids||[])blocked.add(id);
 return bundles.filter(b=>b.lesson_ids?.includes(lessonId)&&!bundleCart.includes(b.id)&&!b.lesson_ids.some(id=>blocked.has(id)))
  .map(bundle=>({bundle,comparison:bundlePriceComparison(bundle,lessons,{owns})}))
  .filter(({comparison})=>comparison&&comparison.savings>0&&!comparison.rows.some(l=>l.free||owns(l)))
  .map(({bundle,comparison})=>({bundle,savings:comparison.savings,separate:comparison.separate}))
  .sort((a,b)=>b.savings-a.savings||a.bundle.price-b.bundle.price||a.bundle.id-b.bundle.id)[0]||null;
}


// Missing/zero duration is unknown, never a match for a time-limited search.
export function matchesPracticeBudget(lesson,budget){
 if(!budget)return true;
 const limit=Number(budget),duration=Number(lesson?.duration);
 return Number.isFinite(limit)&&limit>0&&Number.isFinite(duration)&&duration>0&&duration<=limit;
}

// An unknown runtime is not a zero-minute class. A bundle has a known total
// only when every advertised member exists and has its own positive duration.
export function totalListedMinutes(lessons){
 if(!lessons.length)return null;
 let total=0;
 for(const lesson of lessons){
  const minutes=Number(lesson?.duration);
  if(!Number.isFinite(minutes)||minutes<=0)return null;
  total+=minutes;
 }
 return total;
}
export function sortCatalogByDuration(entries,lessons){
 const byId=new Map(lessons.map(lesson=>[Number(lesson.id),lesson]));
 return entries.map(entry=>{
  const members=entry.type==='lesson'?[entry.item]:(entry.item.lesson_ids||[]).map(id=>byId.get(Number(id)));
  return {entry,minutes:totalListedMinutes(members)??Infinity};
 }).sort((a,b)=>a.minutes===b.minutes?0:a.minutes<b.minutes?-1:1).map(({entry})=>entry);
}
