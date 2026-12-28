// Compute the next bag without touching the previous one. The server still
// checks entitlements and prices independently at checkout.
export function selectForBag({cart,bundleCart,bundles},id,bundle=false){
 const groups=new Map(bundles.map(row=>[row.id,row.lesson_ids]));
 if((bundle?bundleCart:cart).includes(id))return {status:'present'};
 const members=bundle?groups.get(id):[id];
 if(!members?.length)return {status:'unavailable'};
 const selected=new Set(members);
 if(bundleCart.some(key=>groups.get(key)?.some(member=>selected.has(member)))){
  return {status:bundle?'overlap':'present'};
 }
 const remaining=bundle?cart.filter(key=>!selected.has(key)):cart;
 if(remaining.length+bundleCart.length>=30)return {status:'full'};
 return {
  status:'added',
  cart:bundle?remaining:[...cart,id],
  bundleCart:bundle?[...bundleCart,id]:bundleCart
 };
}
