// Keep the local Node and generated Worker health probe identical.
// This only checks that the database can answer a read, not service readiness.
export function registerHealthRoute(app,db){
 app.get('/health',(req,res)=>{
  try{
   db.prepare('SELECT 1 AS ready').get();
   return res.set('Cache-Control','no-store').json({ok:true});
  }catch{
   return res.status(503).json({ok:false});
  }
 });
}
