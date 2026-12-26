import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('the current lesson catalogue return link has a 44px mobile touch target', () => {
  const app = readPublic('app.js');
  assert.match(app, /<section class="section lesson-detail lesson-landing"><div class="section-inner"><nav class="lesson-breadcrumbs"[^>]*>[^\n]*catalogBackLink\(explicitCopy\(state\.lang,'Classes','Clases','Уроки'\),true\)/);
  assert.match(app, /const catalogBackLink=\(label=t\('Classes','Clases'\),arrow=false,style=''\)=>'<a'[^\n]*href="/);
  const css = readPublic('css/pages/shop.css');
  const rule=/#app \.lesson-landing \.lesson-breadcrumbs > a \{([^{}]*)\}/;
  const declarations=css.match(rule)?.[1]||'';
  assert.match(declarations,/min-height:44px/);
  assert.match(declarations,/min-width:44px/);
});
