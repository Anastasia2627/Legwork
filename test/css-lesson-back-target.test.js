import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('the current lesson catalogue return link has a 44px mobile touch target', () => {
  const app = readPublic('app.js');
  assert.match(app, /<section class="section lesson-detail lesson-landing"><div class="section-inner"><nav class="lesson-breadcrumbs"[^>]*>[^\n]*catalogBackLink\(\)/);
  assert.match(app, /const catalogBackLink=\(label=t\('Classes','Clases'\),arrow=false\)=>'<a href="/);
  const css = readPublic('css/pages/shop.css');
  const rule = /@media\(max-width:760px\)\{\s*\.lesson-landing \.lesson-breadcrumbs>a\{([^{}]*)\}/;
  assert.equal(css.match(rule)?.[1], 'display:inline-flex;align-items:center;min-height:44px');
  assert.equal([...css.matchAll(/\.lesson-landing \.lesson-breadcrumbs>a\{/g)].length, 1,
    'target is scoped to the live lesson landing and its mobile breakpoint');
});
