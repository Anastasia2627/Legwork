// Device-local UI preferences, never entitlements or proof of completion.
const validId=id=>Number.isSafeInteger(id)&&id>0;
export function practiceLibrary(userId,storage){
 const key='legwork_practice_v1_'+(validId(userId)?userId:'guest');
 const kinds=['saved','recent','review','studied'];
 const fallback={saved:[],recent:[],review:[],studied:[]};
 const limits={saved:200,recent:20,review:200,studied:20};
 const normalize=(v,k)=>Array.isArray(v)?[...new Set(v.filter(validId))].slice(0,limits[k]):[];
 let memory=fallback;
 const read=()=>{try{const raw=storage.getItem(key);if(raw===null)return memory;const data=JSON.parse(raw);memory=Object.fromEntries(kinds.map(k=>[k,normalize(data?.[k],k)]));}catch{}return memory};
 const write=data=>{memory=data;try{storage.setItem(key,JSON.stringify(data))}catch{}};
 const list=k=>kinds.includes(k)?read()[k].slice():[];
 const toggle=(k,id)=>{if(!['saved','review'].includes(k)||!validId(id))return false;const data=read(),active=!data[k].includes(id);write({...data,[k]:active?[id,...data[k]].slice(0,limits[k]):data[k].filter(v=>v!==id)});return active};
 const visit=(k,id)=>{if(!['recent','studied'].includes(k)||!validId(id))return;const data=read();write({...data,[k]:[id,...data[k].filter(v=>v!==id)].slice(0,limits[k])})};
 return {list,toggle,visit,has:(k,id)=>list(k).includes(id)};
}
