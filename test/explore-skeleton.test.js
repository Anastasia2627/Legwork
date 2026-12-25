import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { skeletonKind, skeletonMarkup } from '../public/skeletons.js';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('student Explore loading state follows its actual list rather than dashboard metrics', () => {
  const app = readPublic('app.js');
  assert.match(app, /<section class="student-explore" id="studentExplore">/);
  assert.match(app, /class="student-explore-tabs"/);
  assert.match(app, /class="student-explore-row"/);
  assert.equal(skeletonKind('account', 'explore'), 'explore');
  assert.equal(skeletonKind('account', 'overview'), 'overview');
  const markup = skeletonMarkup('explore', 'Loading Explore');
  assert.match(markup, /data-skeleton="explore" role="status" aria-label="Loading Explore"/);
  assert.match(markup, /class="sk-content" aria-hidden="true"/);
  assert.match(markup, /class="sk-explore-head"/);
  assert.match(markup, /class="sk-explore-tabs"/);
  assert.equal([...markup.matchAll(/class="sk-explore-row"/g)].length, 5);
  assert.doesNotMatch(markup, /<(?:button|a|input|select|textarea)\b|\btabindex=|sk-metrics|sk-chart/);

  const css = readPublic('css/skeletons.css');
  assert.match(css, /\.sk-layout-explore \.sk-explore-row\{[^{}]*grid-template-columns:112px minmax\(0,1fr\) 20px/);
  assert.match(css, /@media\(min-width:851px\)\{[^\n]*grid-template-columns:144px minmax\(0,1fr\) 20px/);
  assert.match(css, /@media\(max-width:359px\)\{[^\n]*grid-template-columns:88px minmax\(0,1fr\) 16px/);
  assert.match(css, /\.sk-layout-explore \.sk-explore-row>\.sk-media\{aspect-ratio:5\/4/);
});

test('browser callers share one version of the skeleton module', () => {
  const imports = [];
  for (const name of readdirSync(new URL('../public/', import.meta.url)).filter(name => name.endsWith('.js'))) {
    const source = readPublic(name);
    for (const match of source.matchAll(/['"]\.\/skeletons\.js(\?v=[^'"]+)?['"]/g)) imports.push({ name, version: match[1] });
  }
  assert.ok(imports.some(item => item.name === 'app.js'));
  assert.ok(imports.some(item => item.name === 'learning.js'));
  assert.ok(imports.every(item => item.version), 'all browser imports must be versioned');
  assert.equal(new Set(imports.map(item => item.version)).size, 1, 'avoid stale duplicate skeleton modules');
});
