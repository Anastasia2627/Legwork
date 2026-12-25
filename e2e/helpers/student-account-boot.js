// For synthetic, local browser scenarios only. Register before scenario-specific routes.
// This supplements /me with account boot reads; it never mocks authentication,
// entitlements, payments, notification writes, or nonempty collection/bookmark writes.
// Tests that exercise those actions must explicitly register their own expectations.
export async function mockStudentAccountBoot(page,{id=99001,name='Fixture student',origin='http://127.0.0.1:3000'}={}){
 const base=new URL(origin);
 if(!['127.0.0.1','localhost','[::1]'].includes(base.hostname)||!['http:','https:'].includes(base.protocol))throw new TypeError('Student fixtures require a loopback origin');
 if(!Number.isSafeInteger(id)||id<1||typeof name!=='string'||!name.trim())throw new TypeError('Invalid synthetic student');
 const user={id,name,role:'student'};
 const routeRead=async(path,method,respond)=>{
  await page.route(url=>url.origin===base.origin&&url.pathname===path,async route=>{
   const request=route.request();
   if(request.method()!==method)return route.fallback();
   let body;
   if(method==='POST'){
    try{body=request.postDataJSON()}catch{return route.fallback()}
   }
   const json=respond(body);
   if(json===undefined)return route.fallback();
   return route.fulfill({json,headers:{'Cache-Control':'private, no-store'}});
  });
 };
 const owns=body=>body&&body.owner===id;
 await routeRead('/api/me','GET',()=>({user:{...user},features:{}}));
 await routeRead('/api/account/notifications','GET',()=>({items:[],unread:0}));
 await routeRead('/api/account/saved-classes','POST',body=>owns(body)&&Array.isArray(body.changes)&&body.changes.length===0?{ids:[]}:undefined);
 await routeRead('/api/account/practice-collections','POST',body=>owns(body)&&body.revision===undefined&&body.collections===undefined?{revision:0,collections:[]}:undefined);
 return {...user};
}
