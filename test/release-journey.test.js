import test from 'node:test';
import assert from 'node:assert/strict';
import {selectForBag} from '../public/bag-selection.js';
import {usageMetrics} from '../public/ux-metrics.js';
import {pageEvent,journeyKeys} from '../public/journey-events.js';
import {uxEvents} from '../lib/ux-metrics.js';
import {launchReport,checkLaunchPage} from '../scripts/production-health.mjs';
import {renderPublicSeo} from '../lib/public-seo.js';

test('bag selection never charges for an included lesson twice or mutates the prior bag',()=>{
 const bag={cart:[1,3],bundleCart:[],bundles:[{id:10,lesson_ids:[1,2]},{id:11,lesson_ids:[2,4]}]};
 const result=selectForBag(bag,10,true);
 assert.deepEqual(result,{status:'added',cart:[3],bundleCart:[10]});
 assert.deepEqual(bag.cart,[1,3]);
 const next={...bag,...result};
 assert.equal(selectForBag(next,2).status,'present');
 assert.equal(selectForBag(next,10,true).status,'present');
 assert.equal(selectForBag(next,11,true).status,'overlap');
 assert.equal(selectForBag(next,44,true).status,'unavailable');
 const full={...bag,cart:Array.from({length:30},(_,i)=>i+1)};
 assert.equal(selectForBag(full,31).status,'full');
 assert.equal(selectForBag(full,10,true).cart.length,28);
});

test('anonymous milestones use explicit consent and never include private route details',async()=>{
 const storage=()=>{const map=new Map();return {setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)}};
 const sent=[],tracker=usageMetrics({storage:storage(),session:storage(),send:p=>sent.push(p)});
 assert.deepEqual([...uxEvents],journeyKeys);
 assert.equal(tracker.track('bag_view'),false);
 tracker.set(true);
 for(const event of ['lesson_view','bundle_view','add_to_bag','bag_view']){
  assert.equal(tracker.track(event),true);
  assert.equal(tracker.track(event),false);
 }
 assert.equal(tracker.track('lesson/42'),false);
 await Promise.resolve();
 assert.deepEqual(sent.map(p=>Object.keys(p)),Array(4).fill(['event','consent']));
 const root={querySelector:()=>true};
 assert.equal(pageEvent('es/shop',root),'catalog');
 assert.equal(pageEvent('lesson/42',root),'lesson_view');
 assert.equal(pageEvent('bundle/23',root),'bundle_view');
 assert.equal(pageEvent('lesson/42',{querySelector:()=>null}),null);
 assert.equal(pageEvent('admin/overview',root),null);
});

test('an empty free placeholder cannot conceal a missing paid course video',()=>{
 const sample={id:1,free:true,playback_ready:false};
 const paid={id:2,free:false,playback_ready:false,sale_paused:1};
 const data={lessons:{lessons:[sample,paid,{id:24,free:true,playback_ready:true}]}};
 assert.deepEqual(launchReport(data).hidden_free_ids,[1]);
 assert.deepEqual(launchReport(data).paid_missing_media_ids,[2]);
 assert.ok(launchReport(data).blockers.includes('lesson_media'));
 paid.playback_ready=true;
 assert.ok(!launchReport(data).blockers.includes('lesson_media'));
 assert.deepEqual(launchReport(data).missing_duration_ids,[2,24]);
});

test('Spanish search metadata, sharing cards and security headers must match the launch URL',()=>{
 const origin='https://school.example.org',path='/es/shop';
 const html=renderPublicSeo('<html lang="en"><head><title>Old</title><meta name="description" content="Old"></head></html>',
  {title:'Clases',heading:'Clases',description:'Vídeos',links:[],path,lang:'es',alternates:{en:'/shop',es:path}},origin,true);
 assert.match(html,/CollectionPage/);
 assert.match(html,/BreadcrumbList/);
 const response={headers:new Headers({'Content-Security-Policy':"default-src 'self'",'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Strict-Transport-Security':'max-age=31536000'})};
 checkLaunchPage(response,html,origin+path);
 assert.throws(()=>checkLaunchPage(response,html,origin+'/shop'),/metadata/);
 response.headers.delete('Content-Security-Policy');
 assert.throws(()=>checkLaunchPage(response,html,origin+path),/security headers/);
});
