import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const critical=source.split('\n').find(line=>line.includes('if(critical.length)'));
assert.ok(critical);
const render=new Function('critical','results','needed','layout','shell','t','esc','tab',critical);
const escape=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

test('account load failure retains its alert and retry while using the workspace error surface',()=>{
 for(const lang of ['en','es']){
  const panels=[];
  const t=(en,es)=>lang==='es'?es:en;
  render(['dashboard'],[{reason:{message:'<fixture>'}}],['dashboard'],html=>panels.push(html),html=>html,t,escape,'lessons');
  assert.equal(panels.length,1);
  assert.equal(panels[0],'<div class="account-library-empty account-load-error" role="alert"><h2>'+t('Unable to load account','No se pudo cargar la cuenta')+'</h2><p>&lt;fixture&gt;</p><button type="button" class="btn btn-outline" data-tab="lessons">'+t('Try again','Reintentar')+'</button></div>');
 }
});

test('actual library no-data markup retains its distinct panel and existing action',()=>{
 const start=source.indexOf('function studentLibraryMarkup('),end=source.indexOf('function refreshStudentLibrary(',start);
 assert.ok(start>=0&&end>start);
 const library=source.slice(start,end);
 assert.ok(library.includes('<div class="account-library-empty">'));
 assert.ok(!library.includes('account-load-error'));
 assert.ok(library.includes('data-library-reset="1"'));
});
