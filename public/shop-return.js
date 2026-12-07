// Session-local navigation context; never store account or payment data.
export const isShopHash=hash=>typeof hash==='string'&&/^#\/shop(?:\?[^#]*)?$/.test(hash)&&hash.length<=1800;
export const isDetailHash=hash=>typeof hash==='string'&&/^#\/(?:lesson|bundle)\/[1-9]\d{0,15}$/.test(hash);
const offset=value=>Number.isFinite(value)?Math.max(0,Math.min(1e7,Math.round(value))):0;
export function normalizeShopReturn(value){
 if(!value||!isShopHash(value.hash)||!(value.detail===''||isDetailHash(value.detail)))return null;
 return {hash:value.hash,detail:value.detail,y:offset(value.y),rails:Array.isArray(value.rails)?value.rails.slice(0,100).map(offset):[]};
}
export function shopReturnStore(storage){
 const key='legwork_shop_return_v1';let memory=null,temporary=false;
 return {
  read(){if(temporary)return memory;try{const raw=storage.getItem(key);if(raw!==null)memory=normalizeShopReturn(JSON.parse(raw));else memory=null}catch{}return memory},
  save(value){memory=normalizeShopReturn(value);try{if(memory)storage.setItem(key,JSON.stringify(memory));else storage.removeItem(key);temporary=false}catch{temporary=true}return memory}
 };
}
