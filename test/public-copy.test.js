import test from 'node:test';
import assert from 'node:assert/strict';
import {explicitCopy} from '../public/public-copy.js';

test('explicit copy selects exact supported locales and falls back to English',()=>{
 const values=['Read & learn','Leer & aprender','Вчися & вивчай'];
 assert.equal(explicitCopy('en',...values),values[0]);
 assert.equal(explicitCopy('es',...values),values[1]);
 assert.equal(explicitCopy('uk',...values),values[2]);
 for(const locale of ['xx','',null,undefined,'ES','uk-UA'])assert.equal(explicitCopy(locale,...values),values[0]);
});

test('an explicitly missing or empty locale value is not silently substituted',()=>{
 assert.equal(explicitCopy('es','English','',null),'');
 assert.equal(explicitCopy('uk','English','',null),null);
 assert.equal(explicitCopy('uk','English','Spanish'),undefined);
 assert.equal(explicitCopy('es','English',false,true),false);
 assert.equal(explicitCopy('en',0,'Spanish','Ukrainian'),0);
});

test('raw markup characters remain unchanged for the renderer to escape',()=>{
 const copy=['<English> & "quote"',"Español's <texto>",'Українська & <текст>'];
 for(const [i,lang] of ['en','es','uk'].entries())assert.equal(explicitCopy(lang,...copy),copy[i]);
});
