import test from 'node:test';import assert from 'node:assert/strict';import {activityMetrics} from '../lib/activity-metrics.js';
test('UTC activity is binary, consecutive days and all-time longest streak are factual',()=>{
 const a=activityMetrics(['2026-01-01','2026-01-02','2026-01-03','2026-12-06','2026-12-07','2026-12-07','2026-12-09','2026-02-30'],new Date('2026-12-08T01:00:00Z'));
 assert.equal(a.longest_streak,3);assert.deepEqual(a.activity_days,['2026-12-06','2026-12-07']);assert.equal(a.activity_today,'2026-12-08');assert.equal(a.activity_timezone,'UTC');assert.equal(new Date(a.activity_start+'T00:00:00Z').getUTCDay(),1);
});
test('empty activity has no invented streak',()=>assert.equal(activityMetrics([],new Date('2026-12-08')).longest_streak,0));

test('UTC window retains its Monday boundary and ignores invalid calendar dates',()=>{
 const rows=['2023-08-26','2023-08-27','2023-08-28','2023-08-29','2024-02-28','2024-02-29','2024-03-01','2024-03-01','2024-03-02','2023-02-29','2024-02-30','2024-2-28','2024-02-28T00:00:00Z','2024-00-01',null,123];
 assert.deepEqual(activityMetrics(rows,new Date('2024-02-29T19:00:00-05:00')),{
  longest_streak:4,
  activity_days:['2023-08-28','2023-08-29','2024-02-28','2024-02-29','2024-03-01'],
  activity_start:'2023-08-28',
  activity_today:'2024-03-01',
  activity_timezone:'UTC'
 });
});
test('All-time longest streak may precede the visible window',()=>{
 assert.deepEqual(activityMetrics(['2022-12-30','2022-12-31','2023-01-01','2024-06-30','2024-07-01','2024-12-31'],new Date('2025-01-01T00:00:00Z')),{
  longest_streak:3,activity_days:['2024-07-01','2024-12-31'],activity_start:'2024-07-01',activity_today:'2025-01-01',activity_timezone:'UTC'
 });
});
