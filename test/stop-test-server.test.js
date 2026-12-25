import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {finishTestServerStartup,stopTestServer} from '../test-support/stop-test-server.js';

async function childFixture(t,handler){
 const child=spawn(process.execPath,['-e',`process.on('SIGTERM',${handler}); process.stdout.write('ready');setInterval(()=>{},1000)`],{stdio:['ignore','pipe','ignore']});
 t.after(async()=>{if(child.pid&&child.exitCode===null&&child.signalCode===null){const exited=once(child,'exit');child.kill('SIGKILL');await exited}});
 await once(child.stdout,'data');
 return child;
}

test('test server shutdown waits for the process to exit rather than a fixed sleep',{timeout:5000},async t=>{
 const child=await childFixture(t,'()=>setTimeout(()=>process.exit(0),280)');
 await stopTestServer(child);
 assert.equal(child.exitCode,0);
 assert.equal(child.listenerCount('exit'),0);
 assert.equal(child.listenerCount('error'),0);
 await stopTestServer(child);
});

test('test server timeout kills the disposable child but still fails visibly',{timeout:5000},async t=>{
 const child=await childFixture(t,'()=>{}');
 await assert.rejects(stopTestServer(child,{timeout:50}),/did not exit after SIGTERM/);
 assert.equal(child.signalCode,'SIGKILL');
 assert.equal(child.listenerCount('exit'),0);
 assert.equal(child.listenerCount('error'),0);
});

test('failed startup stops the child before rethrowing the original boot error',{timeout:5000},async t=>{
 const child=await childFixture(t,'()=>setTimeout(()=>process.exit(0),150)');
 const bootError=Error('Simulated health check failure');
 await assert.rejects(finishTestServerStartup(child,async()=>{throw bootError}),error=>error===bootError);
 assert.equal(child.exitCode,0);
 assert.equal(child.listenerCount('exit'),0);
 assert.equal(child.listenerCount('error'),0);
});

test('startup and cleanup failure remain independently visible',{timeout:5000},async t=>{
 const child=await childFixture(t,'()=>{}');
 const bootError=Error('Simulated health check failure');
 await assert.rejects(finishTestServerStartup(child,async()=>{throw bootError},{timeout:50}),error=>{
  assert.ok(error instanceof AggregateError);
  assert.equal(error.errors[0],bootError);
  assert.match(error.errors[1].message,/did not exit after SIGTERM/);
  return true;
 });
 assert.equal(child.signalCode,'SIGKILL');
 assert.equal(child.listenerCount('exit'),0);
 assert.equal(child.listenerCount('error'),0);
});
