import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceClock} from '../public/practice-tools.js';
test('Practice clock counts down, pauses, resumes and expires using elapsed time',()=>{
 let now=0;const clock=practiceClock(()=>now);
 assert.deepEqual(clock.reset(30),{phase:'idle',seconds:30,duration:30});
 assert.equal(clock.start().seconds,3);now=3500;
 assert.equal(clock.snapshot().phase,'running');assert.equal(clock.snapshot().seconds,30);
 now=13500;assert.equal(clock.pause().seconds,20);now=40000;assert.equal(clock.snapshot().seconds,20);
 clock.start();now+=20000;assert.equal(clock.snapshot().phase,'done');assert.equal(clock.snapshot().seconds,0);
 clock.start();assert.equal(clock.snapshot().phase,'ready');clock.pause();assert.equal(clock.snapshot().phase,'idle');
});
