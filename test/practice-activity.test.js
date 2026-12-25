import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryStorage} from '../test-support/memory-storage.js';
import {localDay,recentDays,activitySummary,practiceActivity,normalizeActivity} from '../public/practice-activity.js';
const at=(y,m,d)=>new Date(y,m-1,d,12);
test('Calendar uses local calendar dates across months and daylight-saving changes',()=>{
 assert.deepEqual(recentDays(at(2026,3,2),4),['2026-02-27','2026-02-28','2026-03-01','2026-03-02']);
 assert.equal(recentDays(at(2026,11,2)).length,28);
 assert.equal(localDay(at(2026,12,7)),'2026-12-07');
});
test('Activity counts distinct opened/completed lessons and finished timers separately',()=>{
 const {storage}=memoryStorage();let now=at(2026,12,6);
 const a=practiceActivity(storage,'a',()=>now);a.record('opened',1);a.record('opened',1);a.record('timer',1);a.record('completed',1);
 now=at(2026,12,7);a.record('opened',1);a.record('opened',2);a.record('timer',1);
 const s=activitySummary(a.read(),now);assert.equal(s.opened,2);assert.equal(s.completed,1);assert.equal(s.timers,2);
 a.record('undo',1);assert.equal(activitySummary(a.read(),now).completed,0);
 assert.deepEqual(practiceActivity(storage,'b',()=>now).read(),{});
 now=at(2027,1,8);assert.deepEqual(a.read(),{});
});
test('Malformed and outdated activity is ignored; read-only storage keeps temporary records',()=>{
 const now=at(2026,12,7);
 const clean=normalizeActivity({'2026-12-07':{opened:[1,1,-1,'2'],completed:[2],timers:999},'2026-01-01':{opened:[1]}},now);
 assert.deepEqual(clean,{'2026-12-07':{opened:[1],completed:[2],timers:200}});
 const a=practiceActivity({getItem:()=>null,setItem(){throw Error('quota')}},'a',()=>now);
 assert.equal(a.record('opened',1),false);assert.equal(a.temporary(),true);assert.equal(activitySummary(a.read(),now).opened,1);
});
