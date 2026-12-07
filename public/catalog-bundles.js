// Prices are integer USD cents from the published catalog. No entitlement or order writes.
export function bundleComparison(bundle,lessons){
 const ids=bundle?.lesson_ids;
 if(!Array.isArray(ids)||ids.length<2||new Set(ids).size!==ids.length||!Number.isSafeInteger(bundle.price)||bundle.price<0)return null;
 const byId=new Map(lessons.map(l=>[l.id,l]));
 const rows=ids.map(id=>byId.get(id));
 if(rows.some(l=>!l||!Number.isSafeInteger(l.price)||l.price<0))return null;
 const separate=rows.reduce((sum,l)=>sum+(l.free?0:l.price),0);
 if(!Number.isSafeInteger(separate))return null;
 return {rows,separate,savings:Math.max(0,separate-bundle.price)};
}
export function suggestBundle(lessonId,bundles,lessons,{owned=()=>false,cart=[],bundleCart=[],accessKnown=true}={}){
 if(!accessKnown)return null;
 const blocked=new Set(cart);
 for(const id of bundleCart){
  const bundle=bundles.find(b=>b.id===id);
  if(!bundle)return null; // Unknown contents: do not recommend a potentially overlapping package.
  for(const lesson of bundle.lesson_ids)blocked.add(lesson);
 }
 const eligible=bundles.flatMap(bundle=>{
  if(!bundle.lesson_ids?.includes(lessonId)||bundleCart.includes(bundle.id))return [];
  const comparison=bundleComparison(bundle,lessons);
  if(!comparison||!comparison.savings||bundle.price<=0||comparison.rows.some(l=>l.free||l.price<=0||owned(l)||blocked.has(l.id)))return [];
  return [{bundle,...comparison}];
 });
 return eligible.sort((a,b)=>a.bundle.price-b.bundle.price||b.savings-a.savings||a.bundle.id-b.bundle.id)[0]||null;
}
