import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceClock,noteAutosave} from '../public/practice-tools.js';
test('Practice clock counts down, pauses, resumes and expires using elapsed time',()=>{
 let now=0;const clock=practiceClock(()=>now);
 assert.deepEqual(clock.reset(30),{phase:'idle',seconds:30,duration:30});
 assert.equal(clock.start().seconds,3);now=3500;
 assert.equal(clock.snapshot().phase,'running');assert.equal(clock.snapshot().seconds,30);
 now=13500;assert.equal(clock.pause().seconds,20);now=40000;assert.equal(clock.snapshot().seconds,20);
 clock.start();now+=20000;assert.equal(clock.snapshot().phase,'done');assert.equal(clock.snapshot().seconds,0);
 clock.start();assert.equal(clock.snapshot().phase,'ready');clock.pause();assert.equal(clock.snapshot().phase,'idle');
});

test('Note autosave coalesces changes, flushes latest value and never rewrites untouched text',()=>{
 const tasks=new Map(),writes=[],states=[];let seq=0;
 const a=noteAutosave({initial:'old',write:v=>{writes.push(v);return true},onState:v=>states.push(v),schedule:fn=>{tasks.set(++seq,fn);return seq},cancel:id=>tasks.delete(id)});
 a.edit('n');a.edit('new');assert.equal(tasks.size,1);assert.equal(a.state(),'pending');
 const [id,fn]=[...tasks][0];tasks.delete(id);fn();assert.deepEqual(writes,['new']);assert.equal(a.state(),'saved');
 a.edit('latest');a.close();assert.deepEqual(writes,['new','latest']);assert.equal(tasks.size,0);
 const b=noteAutosave({initial:'same',write:v=>{writes.push(v);return true}});b.close();assert.deepEqual(writes,['new','latest']);
 assert.deepEqual(states,['pending','saved','pending','saved']);
});
test('Autosave reports failure accurately, retries and allows an explicit clear',()=>{
 let fail=true;const writes=[];
 const a=noteAutosave({initial:'old',write:v=>{writes.push(v);return !fail}});
 a.edit('new');assert.equal(a.flush(),false);assert.equal(a.state(),'error');
 fail=false;assert.equal(a.flush(),true);assert.equal(a.state(),'saved');
 a.edit('');assert.equal(a.flush(),true);assert.deepEqual(writes,['new','new','']);a.close();
});

test('Autosave forwards the last known persisted value and can adopt a newer saved version without writing',()=>{
 const calls=[];const a=noteAutosave({initial:'old',write:(value,expected)=>{calls.push([value,expected]);return false}});
 a.edit('draft');assert.equal(a.flush(),false);assert.deepEqual(calls,[['draft','old']]);
 a.adopt('new');assert.equal(a.state(),'idle');a.close();assert.equal(calls.length,1);
});
