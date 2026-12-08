import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apiErrorMessage} from '../public/error-messages.js';
test('authentication, access, playback and promo errors have actionable messages in every language',()=>{
 const cases=[
  {status:401,raw:'Invalid credentials',url:'/auth/login'},
  {status:403,raw:'This lesson is not part of your library',url:'/learning/8'},
  {status:409,code:'PLAYBACK_BUSY',url:'/learning/8/playback'},
  {status:404,raw:'Video is not available',url:'/learning/8/playback'},
  {status:400,raw:'Promo code is expired or exhausted',url:'/discounts/quote'},
  {status:409,raw:'Repair targets changed. Preview the source file again before applying.',url:'/admin/lesson-content/repair'}
 ];
 for(const item of cases){
  const messages=['en','es','uk'].map(lang=>apiErrorMessage({...item,lang}));
  assert.equal(new Set(messages).size,3);
  for(const message of messages)assert.ok(message.length>25);
 }
 assert.match(apiErrorMessage(cases[2]),/another tab or device/);
 assert.match(apiErrorMessage(cases[3]),/contact the school/);
});
test('ambiguous payment and save failures do not instruct immediate resubmission',()=>{
 assert.match(apiErrorMessage({status:503,method:'POST',url:'/orders'}),/Check your orders before paying/);
 assert.match(apiErrorMessage({method:'PUT',url:'/admin/lessons/3/content'}),/Check the current status/);
 assert.match(apiErrorMessage({status:503,method:'POST',url:'/learning/8/playback'}),/Press Play/);
});
test('unknown technical errors and server configuration details are never presented verbatim',()=>{
 for(const status of [400,403,404,409,422,500,503]){
  const message=apiErrorMessage({status,raw:'SQLITE_ERROR: secrets at /private/path'});
  assert.doesNotMatch(message,/SQLITE|secrets|private\/path/);
 }
 assert.match(apiErrorMessage({status:413}),/smaller file/);
});
