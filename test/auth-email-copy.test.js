import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accountEmailMessage} from '../lib/mailing.js';
test('Authentication email copy is bilingual and preserves the exact secure link',()=>{
 const url='https://legwork.example/#/verify-email/'+ 'a'.repeat(64);
 const es=accountEmailMessage('verify',url,'es');assert.equal(es.subject,'Legwork · Verifica tu correo');assert.ok(es.text.includes(url));assert.match(es.text,/24 horas/);
 const reset=accountEmailMessage('reset',url,'es');assert.match(reset.text,/30 minutos/);assert.match(reset.text,/Si no lo solicitaste/);
 const fallback=accountEmailMessage('reset',url,'other');assert.equal(fallback.subject,'Legwork · Reset your password');assert.match(fallback.text,/30 minutes/);
});
