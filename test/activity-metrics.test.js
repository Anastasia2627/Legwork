import test from 'node:test';import assert from 'node:assert/strict';import {activityMetrics} from '../lib/activity-metrics.js';
test('UTC activity is binary, consecutive days and all-time longest streak are factual',()=>{
 const a=activityMetrics(['2026-01-01','2026-01-02','2026-01-03','2026-12-06','2026-12-07','2026-12-07','2026-12-09','2026-02-30'],new Date('2026-12-08T01:00:00Z'));
 assert.equal(a.longest_streak,3);assert.deepEqual(a.activity_days,['2026-12-06','2026-12-07']);assert.equal(a.activity_today,'2026-12-08');assert.equal(a.activity_timezone,'UTC');assert.equal(new Date(a.activity_start+'T00:00:00Z').getUTCDay(),1);
});
test('empty activity has no invented streak',()=>assert.equal(activityMetrics([],new Date('2026-12-08')).longest_streak,0));
