// Display options only. The caller supplies the same selling lessons used by the catalog.
// This projection does not filter availability, access, search results or purchases.
const directionOrder=['Legwork','Waving','Warm-up','Floor work'];
const directionRank=value=>directionOrder.includes(value)?directionOrder.indexOf(value):directionOrder.length;
const distinctTruthy=values=>[...new Set(values.filter(Boolean))];

export function catalogFacetOptions(sellingLessons,bundles,lang){
 const categories=distinctTruthy([...sellingLessons.map(l=>l.category),...bundles.map(b=>b.direction)])
  .sort((a,b)=>directionRank(a)-directionRank(b)||a.localeCompare(b,lang));
 const teachers=distinctTruthy(sellingLessons.map(l=>l.teacher));
 const equipment=distinctTruthy(sellingLessons.map(l=>l.equipment));
 const focuses=distinctTruthy(sellingLessons.flatMap(l=>(l.focus||'').split(',').map(v=>v.trim())));
 const kinds=distinctTruthy([...sellingLessons.map(l=>l.kind),...(bundles.length?['Bundle']:[])]);
 const levels=distinctTruthy(sellingLessons.map(l=>l.level));
 return {categories,teachers,equipment,focuses,kinds,levels};
}
