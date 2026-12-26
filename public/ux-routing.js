// Only public read data is cached. Identity, payment and learning access are not cached here.
const all=['courses','lessons','bundles','content','media'];
export function isPublicCourseRoute(route){
 const path=String(route||'').split(/[?#]/)[0];
 return /^(?:courses|course(?:\/[^/]+)?)$/.test(path);
}
export function publicRouteKeys(route,{hasCart=false,confirmedGuest=false}={}){
 const clean=String(route||'').split('?')[0];
 let keys;
 if(/^(?:login|register|forgot-password|reset-password\/[^/]+)$/.test(clean))keys=['courses','content','media'];
 else if(!clean&&!hasCart)keys=['courses','lessons','content','media'];
 else if(confirmedGuest===true&&!hasCart&&isPublicCourseRoute(route))keys=['courses','lessons','content','media'];
 else if(/^(?:policy\/|verify-certificate\/|verify-email\/|unsubscribe\/)/.test(clean))keys=['courses','content'];
 else keys=all;
 return hasCart?Array.from(new Set([...keys,'lessons','bundles'])):[...keys];
}
// Recent IDs are device-local hints, never entitlements. Only server-accessible lessons
// participate, and unfinished purchases take precedence over free previews.
export function chooseResumeLesson(model,recent=[],fallback=null){
 const owned=Array.isArray(model?.purchased)?model.purchased:[];
 const accessible=Array.isArray(model?.ordered)?model.ordered:[];
 const candidates=owned.length?owned:accessible;
 const done=lesson=>[true,1].includes(model?.progress?.get(Number(lesson.id))?.completed);
 const unfinished=candidates.filter(lesson=>!done(lesson));
 const pool=unfinished.length?unfinished:candidates;
 for(const id of recent){const row=pool.find(lesson=>Number(lesson.id)===Number(id));if(row)return row;}
 return pool[0]||fallback||null;
}
