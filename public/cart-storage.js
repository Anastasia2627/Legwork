const key='legwork_cart_v2';
const legacy=['legwork_cart','legwork_bundle_cart'];
function normalize(values){
 if(!Array.isArray(values))throw Error('Invalid bag');
 return [...new Set(values.filter(id=>Number.isSafeInteger(id)&&id>0))].slice(0,30);
}
export function readBag(storage){
 try{
  const saved=storage.getItem(key);
  const [lessons,bundles]=saved===null
   ?legacy.map(name=>JSON.parse(storage.getItem(name)??'[]'))
   :JSON.parse(saved);
  const cart=normalize(lessons),bundleCart=normalize(bundles);
  return {cart,bundleCart,empty:!lessons.length&&!bundles.length};
 }catch{return {cart:[],bundleCart:[],empty:false}}
}
export function saveBag(storage,{cart,bundleCart}){
 try{
  const snapshot=JSON.stringify([cart,bundleCart]);
  storage.setItem(key,snapshot);
  if(storage.getItem(key)!==snapshot)return false;
 }catch{return false}
 // Keep older open clients compatible. A failed mirror cannot split the new bag.
 for(const [index,items] of [cart,bundleCart].entries()){
  try{storage.setItem(legacy[index],JSON.stringify(items))}catch{}
 }
 return true;
}
