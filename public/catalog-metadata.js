// Missing metadata is unknown, never inferred from other classes.
export const durationMinutes=value=>{if(typeof value!=='number'&&typeof value!=='string'||typeof value==='string'&&!value.trim())return null;const n=Number(value);return Number.isSafeInteger(n)&&n>0&&n<=600?n:null};
export function bundleDuration(bundle,lessons){
 const ids=bundle?.lesson_ids;
 if(!Array.isArray(ids)||!ids.length||new Set(ids.map(Number)).size!==ids.length)return null;
 const byId=new Map(lessons.map(l=>[Number(l.id),l]));
 const durations=ids.map(id=>durationMinutes(byId.get(Number(id))?.duration));
 return durations.some(n=>n===null)?null:durations.reduce((a,b)=>a+b,0);
}
export function compareDuration(a,b){return a===null?b===null?0:1:b===null?-1:a-b}
export const metadataText=value=>typeof value==='string'?value.trim():'';
