// Only for disposable server processes started by tests. Wait for actual exit
// before reusing the listener/SQLite file or removing temporary test data.
export async function stopTestServer(child,{timeout=12000}={}){
 if(!child?.pid||child.exitCode!==null||child.signalCode!==null)return;
 await new Promise((resolve,reject)=>{
  let timer,forceTimer,timedOut=false;
  const finish=error=>{
   clearTimeout(timer);clearTimeout(forceTimer);
   child.removeListener('exit',onExit);child.removeListener('error',onError);
   if(error)reject(error);else resolve();
  };
  const timeoutError=()=>Error('Test server did not exit after SIGTERM within '+timeout+'ms');
  const onExit=()=>finish(timedOut?timeoutError():undefined);
  const onError=error=>finish(error);
  child.once('exit',onExit);child.once('error',onError);
  timer=setTimeout(()=>{
   timedOut=true;
   try{child.kill('SIGKILL')}catch(error){finish(error);return}
   forceTimer=setTimeout(()=>finish(timeoutError()),1000);
  },timeout);
  try{child.kill('SIGTERM')}catch(error){finish(error)}
 });
}

// Until startup completes, the caller does not own the child reference. If
// readiness fails, relinquish the process before propagating the boot error.
export async function finishTestServerStartup(child,initialize,stopOptions){
 try{return await initialize()}
 catch(bootError){
  try{await stopTestServer(child,stopOptions)}
  catch(cleanupError){throw new AggregateError([bootError,cleanupError],'Test server startup and cleanup failed')}
  throw bootError;
 }
}
