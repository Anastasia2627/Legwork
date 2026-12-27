import test from 'node:test';
import assert from 'node:assert/strict';
import {validEmailPreferences,studentEmailPreferencesMarkup} from '../public/student-email-preferences.js';

const active={purpose:'newsletter',consent_at:'2026-12-01 10:00:00',unsubscribed_at:null};
const withdrawn={purpose:'book',consent_at:'2026-12-01 10:00:00',unsubscribed_at:'2026-12-02 10:00:00'};
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
test('Only actual, distinct preference records are known, including a verified empty array',()=>{
 assert.deepEqual(validEmailPreferences({entries:[]}),[]);
 assert.deepEqual(validEmailPreferences({entries:[active,withdrawn]}),[active,withdrawn]);
 for(const malformed of [undefined,null,{}, {entries:null},{entries:{}},{entries:[null]},{entries:[{...active,purpose:'other'}]},{entries:[{...active,consent_at:''}]},{entries:[{purpose:'newsletter',consent_at:active.consent_at}]},{entries:[{...active,unsubscribed_at:false}]},{entries:[{...active,unsubscribed_at:''}]},{entries:[active,active]}])assert.equal(validEmailPreferences(malformed),null);
});
test('Preference markup distinguishes unverified/unknown, valid empty and actual recorded consents',()=>{
 for(const lang of ['en','es']){
  const t=(en,es)=>lang==='en'?en:es;
  const unavailable=studentEmailPreferencesMarkup(undefined,{t,esc,verified:null});
  const unverified=studentEmailPreferencesMarkup(undefined,{t,esc,verified:false});
  const empty=studentEmailPreferencesMarkup({entries:[]},{t,esc,verified:true});
  const ready=studentEmailPreferencesMarkup({entries:[active,withdrawn]},{t,esc,verified:true});
  assert.match(unavailable,/data-email-preferences-state="unavailable"/);assert.ok(unavailable.includes(t('Email preferences unavailable. Try again.','Preferencias de correo no disponibles. Inténtalo de nuevo.')));
  assert.ok(unverified.includes(t('Verify your email before managing subscriptions.','Verifica tu correo antes de gestionar las suscripciones.')));
  assert.match(empty,/data-email-preferences-state="empty"/);assert.ok(empty.includes(t('No email subscriptions recorded.','No hay suscripciones de correo registradas.')));
  assert.match(ready,/data-email-preferences-state="ready"/);assert.match(ready,/data-student-withdraw="newsletter"/);assert.doesNotMatch(ready,/data-student-withdraw="book"/);
  assert.ok(ready.includes(t('Consent recorded','Consentimiento registrado'))&&ready.includes(t('Withdrawn','Retirado')));
  for(const status of [unavailable,unverified,empty])assert.doesNotMatch(status,/data-student-withdraw/);
 }
});
