// Device-local UI preferences, never entitlements or proof of completion.
import {practiceActivity} from './practice-activity.js?v=1';
import {practiceCollections} from './practice-collections.js?v=1';
const validId=id=>Number.isSafeInteger(id)&&id>0;
export function practiceLibrary(userId,storage){
 const key='legwork_practice_v1_'+(validId(userId)?userId:'guest');
 const kinds=['saved','recent','review','studied'];
 const fallback={saved:[],recent:[],review:[],studied:[]};
 const limits={saved:200,recent:20,review:200,studied:20};
 const normalize=(v,k)=>Array.isArray(v)?[...new Set(v.filter(validId))].slice(0,limits[k]):[];
 let memory=fallback,dirty=false,lastListState='saved',cachedRaw;
 const read=()=>{if(dirty)return memory;try{const raw=storage.getItem(key);if(raw===cachedRaw)return memory;const data=raw===null?{}:JSON.parse(raw);memory=Object.fromEntries(kinds.map(k=>[k,normalize(data?.[k],k)]));cachedRaw=raw;}catch{}return memory};
 const write=data=>{memory=data;try{const raw=JSON.stringify(data);storage.setItem(key,raw);cachedRaw=raw;dirty=false;lastListState='saved'}catch{dirty=true;lastListState='temporary'}};
 const list=k=>kinds.includes(k)?read()[k].slice():[];
 const toggle=(k,id)=>{if(!['saved','review'].includes(k)||!validId(id))return false;const data=read(),active=!data[k].includes(id);if(active&&data[k].length>=limits[k]){lastListState='full';return false}write({...data,[k]:active?[id,...data[k]]:data[k].filter(v=>v!==id)});return active};
 const visit=(k,id)=>{if(!['recent','studied'].includes(k)||!validId(id))return;const data=read();write({...data,[k]:[id,...data[k].filter(v=>v!==id)].slice(0,limits[k])})};
 // Notes are personal device data, never submitted to the school.
 const noteKey=key+'_notes';
 const cleanNotes=value=>Object.fromEntries(Object.entries(value&&typeof value==='object'&&!Array.isArray(value)?value:{}).filter(([id,v])=>/^\d{1,16}$/.test(id)&&validId(Number(id))&&typeof v==='string'&&v.length<=1000).slice(0,100));
 let notesMemory={};const noteDrafts=new Map();
 const readNotes=()=>{try{const raw=storage.getItem(noteKey);notesMemory=raw===null?{}:cleanNotes(JSON.parse(raw))}catch{}return notesMemory};
 const note=id=>validId(id)?readNotes()[id]||'':'';
 const noteDraft=id=>validId(id)?noteDrafts.get(id)||null:null;
 const retainDraft=(id,value,expected)=>{
  if(noteDrafts.size>=100&&!noteDrafts.has(id))return;
  noteDrafts.set(id,{value,expected});
 };
 const saveNote=(id,value,expected)=>{
  if(!validId(id)||typeof value!=='string'||value.length>1000)return false;
  const data={...readNotes()},current=data[id]||'';
  // A draft from another tab must not silently replace a newer saved note.
  if(typeof expected==='string'&&expected!==current&&value!==current){retainDraft(id,value,expected);return false}
  if(value!=='')data[id]=value;else delete data[id];
  if(Object.keys(data).length>100){retainDraft(id,value,expected??current);return false}
  try{storage.setItem(noteKey,JSON.stringify(data));notesMemory=data;noteDrafts.delete(id);return true}
  catch{retainDraft(id,value,expected??current);return false}
 };
 const discardNoteDraft=id=>noteDrafts.delete(id);
 const ratingKey=key+'_ratings',ratings=['comfortable','repeat','difficult'];
 let ratingMemory={};
 const readRatings=()=>{try{const raw=storage.getItem(ratingKey);if(raw===null)ratingMemory={};else{const data=JSON.parse(raw);ratingMemory=Object.fromEntries(Object.entries(data&&typeof data==='object'&&!Array.isArray(data)?data:{}).filter(([id,v])=>/^\d{1,16}$/.test(id)&&validId(Number(id))&&ratings.includes(v)).slice(0,200));}}catch{}return ratingMemory};
 const rating=id=>validId(id)?readRatings()[id]||'':'';
 const setRating=(id,value)=>{
  if(!validId(id)||!(value===''||ratings.includes(value)))return false;
  const data={...readRatings()};if(value)data[id]=value;else delete data[id];
  if(Object.keys(data).length>200)return false;
  try{storage.setItem(ratingKey,JSON.stringify(data));ratingMemory=data;return true}catch{return false}
 };
 const planKey=key+'_plan';
 let planMemory={budget:20,goal:'balanced'},planDirty=false;
 const normalizePlan=value=>({budget:[10,20,40,60].includes(value?.budget)?value.budget:20,goal:['balanced','continue','repeat'].includes(value?.goal)?value.goal:'balanced'});
 const planOptions=()=>{if(!planDirty)try{const raw=storage.getItem(planKey);planMemory=normalizePlan(raw===null?null:JSON.parse(raw))}catch{}return {...planMemory}};
 const savePlanOptions=value=>{planMemory=normalizePlan(value);try{storage.setItem(planKey,JSON.stringify(planMemory));planDirty=false;return true}catch{planDirty=true;return false}};
 const activity=practiceActivity(storage,key+'_activity');
 const collections=practiceCollections(storage,key+'_collections');
 return {collections,activity,list,toggle,visit,listState:()=>lastListState,has:(k,id)=>list(k).includes(id),note,saveNote,noteDraft,discardNoteDraft,rating,setRating,planOptions,savePlanOptions};
}
