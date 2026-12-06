import test from 'node:test';
import assert from 'node:assert/strict';
import {wakeLockController} from '../public/practice-mode.js';
const fake=()=>{const s=new EventTarget();s.released=false;s.release=async()=>{s.released=true;s.dispatchEvent(new Event('release'))};return s};
test('Wake lock is opt-in and release does not reacquire',async()=>{
 let requests=0;const lock=fake(),states=[];
 const c=wakeLockController(async()=>{requests++;return lock},v=>states.push(v));
 assert.equal(requests,0);await c.enable();assert.equal(c.state(),'active');assert.equal(requests,1);
 await lock.release();assert.equal(c.state(),'released');assert.equal(requests,1);
 c.disable();assert.equal(c.state(),'idle');assert.ok(states.includes('active'));
});
test('Exiting during a pending wake request releases the late result',async()=>{
 let resolve;const pending=new Promise(r=>resolve=r),lock=fake();
 const c=wakeLockController(()=>pending);
 const task=c.enable();assert.equal(c.state(),'requesting');c.disable();resolve(lock);await task;
 assert.equal(lock.released,true);assert.equal(c.state(),'idle');
});
test('Denied requests are recoverable, never a prerequisite to practice',async()=>{
 let count=0;const lock=fake();
 const c=wakeLockController(async()=>{if(++count===1)throw Error('denied');return lock});
 await c.enable();assert.equal(c.state(),'unavailable');await c.enable();assert.equal(c.state(),'active');c.disable();assert.equal(lock.released,true);
});
