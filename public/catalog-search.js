const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const facetValues=value=>normalize(value).split(',').map(s=>s.trim()).filter(Boolean);
export function exactCatalogFacet(value,selected){
 return facetValues(value).includes(normalize(selected).trim());
}
export function catalogSearch(query){
 const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
 return (text,tags='')=>{
  const haystack=normalize(text);
  const tagSet=new Set(normalize(tags).split(/[,;\s]+/).map(tag=>tag.replace(/^#/,'')).filter(Boolean));
  return terms.every(term=>term.startsWith('#')?term.length>1&&tagSet.has(term.slice(1)):haystack.includes(term));
 };
}
