// Small mutable Storage test double; raw Map is intentionally exposed to seed
// corrupt/legacy values or simulate writes by another tab. Not a full DOM Storage.
export function memoryStorage(entries=[]){
 const map=new Map(entries);
 const storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
 return {map,storage};
}
