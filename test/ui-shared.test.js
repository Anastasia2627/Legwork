import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {csvCell} from '../public/admin-export.js';
import {escapeHtml,studioButton,showDrawer,hideDrawer} from '../public/ui-shared.js';
import {orderDate} from '../public/commerce.js';

test('data from Studio is escaped in both user interfaces and exports',()=>{
 assert.equal(escapeHtml('<a href="x">'),'&lt;a href=&quot;x&quot;&gt;');
 assert.equal(csvCell('  =2+"a"'),'"\'  =2+""a"""');
 assert.equal(csvCell(null),'""');
 assert.ok(studioButton('A & B').includes('A &amp; B'));
});
test('order dates remain on the same calendar day and reject invalid dates',()=>{
 assert.equal(orderDate('2026-12-26 23:59:00','en'),'Dec 26, 2026');
 assert.equal(orderDate('2026-02-30','en'),'');
 assert.equal(orderDate('invalid','es'),'');
});
test('Studio styles are lazy and keep their position in the cascade',()=>{
 const page=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 assert.equal(page.match(/data-studio-style=/g)?.length,2);
 assert.doesNotMatch(page,/href="\/css\/(?:pages\/admin-workspace|studio-soft-workspace)\.css/);
});
test('refreshing a drawer preserves prior focus restrictions on close',()=>{
 const classes=new Set();
 const classList={add:s=>classes.add(s),remove:s=>classes.delete(s)};
 const panel={classList},shade={},trigger={setAttribute(k,v){this[k]=v}};
 const background=[{inert:true},{inert:false}];
 const previous=globalThis.document;
 try{
  globalThis.document={body:{classList}};
  for(let i=0;i<2;i++)showDrawer(panel,{trigger,shade,bodyClass:'locked',openClass:'open',background});
  assert.ok(background.every(node=>node.inert));
  hideDrawer(panel);
  assert.deepEqual(background,[{inert:true},{inert:false}]);
  assert.equal(trigger['aria-expanded'],'false');
  assert.equal(classes.size,0);
 }finally{
  if(previous===undefined)delete globalThis.document;
  else globalThis.document=previous;
 }
});
