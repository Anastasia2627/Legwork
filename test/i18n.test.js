import {test} from 'node:test';
import assert from 'node:assert/strict';
import {translateText} from '../public/i18n.js';

test('EN/ES language function preserves source labels, numbers and stable values',()=>{
 assert.equal(translateText('LOGIN','en'),'LOGIN');
 assert.equal(translateText('ADD TO BAG','es'),'AÑADIR A LA CESTA');
 assert.equal(translateText('  REQUEST PURCHASE  ','es'),'  SOLICITAR COMPRA  ');
 assert.equal(translateText('15 CLASSES FOUND','es'),'15 CLASES ENCONTRADAS');
 assert.equal(translateText('3 lessons completed','es'),'3 clases completadas');
 assert.equal(translateText('Payment #42','es'),'Pago n.º 42');
 assert.equal(translateText('Level','es'),'Nivel');
 assert.equal(translateText('Invalid credentials','es'),'Credenciales incorrectas');
 assert.equal(translateText('Certificate ID: abc-123','es'),'Número de certificado: abc-123');
 assert.equal(translateText('An unexpected teacher-written remark','es'),'An unexpected teacher-written remark');
 assert.equal(translateText('Clases personalizadas','en'),'Clases personalizadas');
});

 test('Catalog UI translates stable Spanish labels while preserving course content',()=>{
 assert.equal(translateText('Search classes','es'),'Buscar clases');
 assert.equal(translateText('Pole','es'),'Barra');
 assert.equal(translateText('IN YOUR LIBRARY','es'),'EN TU BIBLIOTECA');
 assert.equal(translateText('Leg Wave Flow','es'),'Leg Wave Flow');
 });

test('Ukrainian translates interface without changing author content or values',()=>{assert.equal(translateText('CLASSES','uk'),'УРОКИ');assert.equal(translateText('Practice toolkit','uk'),'Інструменти тренування');assert.equal(translateText('Leg Wave Flow','uk'),'Leg Wave Flow');assert.equal(translateText('  Add to bag  ','uk'),'  Додати в кошик  ');});
