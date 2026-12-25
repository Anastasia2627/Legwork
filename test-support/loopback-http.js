import net from 'node:net';

// Test-only loopback transport; authentication and database setup stay in each suite.
export async function loopbackPort(){
 return new Promise((resolve,reject)=>{
  const socket=net.createServer();
  socket.once('error',reject);
  socket.listen(0,'127.0.0.1',()=>{const value=socket.address().port;socket.close(()=>resolve(value))});
 });
}

export function jsonRequest(base){
 return async(route,{method='GET',cookie,data}={})=>{
  const r=await fetch(base+route,{method,headers:{
   ...(cookie?{Cookie:cookie}:{}),...(data?{'Content-Type':'application/json'}:{})
  },body:data?JSON.stringify(data):undefined});
  let body;try{body=await r.json()}catch{body=null}
  return {status:r.status,body,cookie:r.headers.get('set-cookie')?.split(';')[0]};
 };
}

export async function waitForHealth(request){
 let ready=false;
 for(let i=0;i<80;i++){
  try{if((await request('/health')).status===200){ready=true;break}}catch{}
  await new Promise(done=>setTimeout(done,100));
 }
 return ready;
}
