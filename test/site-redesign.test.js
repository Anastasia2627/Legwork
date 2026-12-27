import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EDITORIAL_DEFAULTS as serverDefaults } from '../lib/editorial.js';
import { EDITORIAL_DEFAULTS as publicFallback } from '../public/editorial-fallback.js';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const stylesheet=readFileSync(new URL('../public/css/premium.css',import.meta.url),'utf8');

test('public fallback text matches backend CMS defaults for EN and ES',()=>{
 assert.deepEqual(publicFallback,serverDefaults);
});

test('public school retains its actual course path, studio story and learning benefits without empty review cards',()=>{
 const home=source.slice(source.indexOf('function home(){'),source.indexOf('function aboutPage(){'));
 const about=source.slice(source.indexOf('function aboutPage(){'),source.indexOf('function featuredFreeLesson(lessons){'));
 for(const term of ['funnel-hero','guest-program','home-program-primary','funnel-teacher','home-reviews-published'])assert.ok(home.includes(term),'Missing home section: '+term);
 for(const term of ['home-journey','home-method-grid','home-recognition'])assert.ok(about.includes(term),'Missing teacher story section: '+term);
 // A gallery position is available only if an approved still or clip is configured.
 assert.match(source,/const approvedMediaKeys=.*\.filter\(i=>state\.media\?\.\[prefix\+'_'\+i\]\?\.url\|\|state\.media\?\.\[prefix\+'_video_'\+i\]\?\.url\)/);
 assert.ok(source.includes("approvedMediaKeys('home_review',6)"));
 assert.ok(source.includes("approvedMediaKeys('home_workshop',7)"));
 assert.ok(!source.includes('Student feedback will be shown here once approved'));
 assert.ok(stylesheet.includes('.home-journey-item'));
 assert.ok(stylesheet.includes('.home-method-grid'));
});

test('a failed public API request cannot replace the entire school with a connection error',()=>{
 assert.match(source,/Promise\.allSettled\(/);
 assert.match(source,/if\(key==='content'&&!state\.content\)state\.content=EDITORIAL_DEFAULTS/);
 assert.match(source,/publicReadResult\(key,false\);return false/);
 assert.match(source,/\.finally\(\(\)=>\{if\(key!=='bundles'\|\|publicPending\.get\(key\)===request\)publicPending\.delete\(key\)\}\)/);
 assert.match(source,/publicLoaded\.add\(key\);return true/);
 assert.ok(!source.includes("layout(section('Connection error'"));
});

test('signup is independent of mail and respects an explicit registration pause',()=>{
 assert.match(source,/api\('\/email\/config'\)/);
 assert.match(source,/state\.registrationOpen=typeof data\?\.registration_open==='boolean'\?data\.registration_open:null/);
 assert.match(source,/\[state\.registrationOpen,state\.emailDelivery,state\.emailVerificationRequired\]\.includes\(null\)/);
 assert.match(source,/await loadOptionalPublic\('registration'\)/);
 assert.match(source,/register&&state\.registrationOpen!==true/);
 assert.match(source,/state\.registrationOpen===false\?t\('New accounts are temporarily unavailable/);
 assert.ok(source.includes('We could not verify whether registration is available.'));
 assert.ok(!source.includes('REGISTRATION IS NOT OPEN YET'));
 assert.ok(source.includes('auth-form-error'));
});
