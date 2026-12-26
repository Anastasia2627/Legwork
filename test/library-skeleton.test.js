import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { skeletonKind, skeletonMarkup } from '../public/skeletons.js';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('all student route tabs keep their own loading shape', () => {
  for (const tab of ['overview', 'explore', 'lessons', 'homework', 'reviews', 'orders', 'achievements', 'profile']) {
    assert.equal(skeletonKind('account', tab), tab);
  }
});

test('student library loading shape is a grouped list at all widths', () => {
  const app = readPublic('app.js');
  assert.match(app, /class="library-heading student-explore-heading"/);
  assert.match(app, /class="library-tabs"/);
  assert.match(app, /class="library-product-group"/);
  assert.match(app, /class="library-lesson-row"/);

  const markup = skeletonMarkup(skeletonKind('account', 'lessons'), 'Loading library');
  assert.match(markup, /data-skeleton="lessons" role="status" aria-label="Loading library"/);
  assert.match(markup, /class="sk-content" aria-hidden="true"/);
  assert.match(markup, /class="sk-library-head"/);
  assert.match(markup, /class="sk-library-tabs"/);
  assert.equal([...markup.matchAll(/class="sk-library-row"/g)].length, 3);
  assert.equal([...markup.matchAll(/class="sk-library-lesson-row"/g)].length, 3);
  assert.match(markup, /class="sk-library-group"[^>]*><div class="sk-library-group-head"/);
  assert.match(markup, /class="sk-control sk-library-resume"/);
  assert.match(markup, /class="sk-library-disclosure"/);
  assert.doesNotMatch(markup, /<(?:button|a|input|select|textarea)\b|\btabindex=|sk-grid|sk-library-mobile|sk-library-desktop/);

  const css = readPublic('css/skeletons.css');
  assert.match(css, /\.sk-layout-lessons \.sk-library-row\{[^{}]*grid-template-columns:112px minmax\(0,1fr\) 20px/);
  assert.match(css, /@media\(min-width:851px\)\{[^\n]*grid-template-columns:144px minmax\(0,1fr\) 20px/);
  assert.match(css, /@media\(max-width:359px\)\{[^\n]*grid-template-columns:82px minmax\(0,1fr\) 14px/);
  assert.match(css, /\.sk-layout-lessons :is\(\.sk-library-row,\.sk-library-group-head\)>\.sk-media\{aspect-ratio:16\/9/);
  assert.match(css, /\.sk-layout-lessons \.sk-library-save\{width:44px;height:44px/);
  assert.doesNotMatch(css, /\.sk-library-(?:desktop|mobile|segment|search|course)\b/);
});
