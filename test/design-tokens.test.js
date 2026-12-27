import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../public/'+path,import.meta.url),'utf8');
const tokens = read('css/tokens.css');

test('shared rounded UI tokens are loaded before all page styles', () => {
  const html = read('index.html');
  const styles = [...html.matchAll(/href="\/([^"]+\.css)\?v=([^"]+)"/g)];
  assert.equal(styles[0]?.[1],'css/tokens.css');
  for (const [key, value] of Object.entries({
    'radius-small':'8px', 'radius-control':'12px', 'radius-surface':'16px',
    'radius-dialog':'20px', 'radius-pill':'999px'
  })) assert.ok(tokens.includes('--'+key+':'+value+';'),key);
  assert.ok(tokens.includes('--radius:var(--radius-control)'));
  for (const [,path] of styles) {
    const css=read(path);
    for (const [,token] of css.matchAll(/var\((--radius(?:-[\w-]+)?)\)/g))
      assert.ok(tokens.includes(token+':'),path+' uses undefined '+token);
  }
});

test('public, student and Studio controls and surfaces share the radius scale', () => {
  const rules = [
    ['css/core.css','.card','var(--radius-surface)'],
    ['css/core.css','.btn,.header .btn','var(--radius-control)'],
    ['css/core.css','.pill','var(--radius-pill)'],
    ['css/pages/shop.css','#shopSearch','var(--radius-control)'],
    ['css/pages/shop.css','#cartDrawer.drawer','var(--radius-dialog) var(--radius-dialog) 0 0'],
    ['css/forms.css','#app .auth-minimal .auth-panel .btn','var(--radius-control)'],
    ['css/pages/account.css','.cabinet .btn,.cabinet .field','var(--radius-control)'],
    ['css/pages/admin-workspace.css','.studio-course-panel','var(--radius-surface)'],
  ];
  for (const [file,selector,radius] of rules) {
    const css=read(file).replace(/\/\*[\s\S]*?\*\//g,'');
    const matches=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m=>m[1].trim()===selector);
    assert.ok(matches.length,file+' missing '+selector);
    assert.ok(matches.some(m=>m[2].includes('border-radius:'+radius)),file+' '+selector);
  }
});
