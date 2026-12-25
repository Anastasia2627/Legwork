import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {registerUxMetrics} from '../lib/ux-metrics.js';
import {usageMetrics} from '../public/ux-metrics.js';
import {reminderDue} from '../public/practice-reminder.js';
const storage=()=>{let data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}};
test('usage signals are off by default, opt in and deduplicate per session',async()=>{
 const local=storage(),session=storage(),sent=[],metrics=usageMetrics({storage:local,session,send:p=>sent.push(p)});
 assert.equal(metrics.track('landing'),false);metrics.set(true);assert.equal(metrics.track('landing'),true);assert.equal(metrics.track('landing'),false);
 assert.equal(metrics.track('unknown'),false);await Promise.resolve();assert.deepEqual(sent,[{event:'landing',consent:true}]);
 metrics.set(false);assert.equal(metrics.track('checkout'),false);
 assert.equal(usageMetrics({storage:local,session,send:p=>sent.push(p)}).allowed(),false);
});
test('aggregate metrics validate event and consent, and expose only aggregate counts',()=>{
 const db=new DatabaseSync(':memory:');let post,get;
 registerUxMetrics({post:(path,limit,cb)=>post=cb,get:(path,auth,admin,cb)=>get=cb},db,()=>{},()=>{},()=>{});
 const call=(handler,body)=>{let result;handler({body},{setHeader(){},status(code){return {json(){result=code}}},json(data){result=data}});return result};
 assert.equal(call(post,{event:'landing',consent:false}),400);assert.equal(call(post,{event:'email',consent:true}),400);
 assert.deepEqual(call(post,{event:'landing',consent:true,email:'not retained'}),{ok:true});
 assert.equal(call(get).counts[0].count,1);
 assert.deepEqual(db.prepare('PRAGMA table_info(ux_daily_metrics)').all().map(r=>r.name),['day','event','count']);db.close();
});
test('practice reminder respects enabled state, time, dismissal and recorded completion',()=>{
 const now=new Date(2026,11,25,18,30);
 assert.equal(reminderDue({enabled:false,time:'18:00'},now),false);
 assert.equal(reminderDue({enabled:true,time:'19:00'},now),false);
 assert.equal(reminderDue({enabled:true,time:'18:00'},now),true);
 assert.equal(reminderDue({enabled:true,time:'18:00',dismissed:'2026-12-25'},now),false);
 assert.equal(reminderDue({enabled:true,time:'18:00'},now,true),false);
});
