import test from 'node:test';
import assert from 'node:assert/strict';
import {rhythmClock,normalizeBpm} from '../public/practice-rhythm.js';
test('Tempo is bounded and count follows elapsed time, not interval callback count',()=>{
 let now=0;const clock=rhythmClock(()=>now);assert.equal(clock.snapshot().beat,0);
 assert.equal(clock.start(120).beat,1);now=500;assert.equal(clock.snapshot().beat,2);now=3500;assert.equal(clock.snapshot().beat,8);now=4000;assert.equal(clock.snapshot().beat,1);
 now=6100;assert.equal(clock.snapshot().beat,5);assert.equal(clock.stop().beat,0);now=12000;assert.equal(clock.snapshot().running,false);assert.equal(clock.start(80).beat,1);
});
test('Invalid tempo falls back safely and supported tempo clamps',()=>{
 assert.equal(normalizeBpm(''),80);assert.equal(normalizeBpm('bad'),80);assert.equal(normalizeBpm(1),40);assert.equal(normalizeBpm(999),180);assert.equal(normalizeBpm(86.4),86);
});
