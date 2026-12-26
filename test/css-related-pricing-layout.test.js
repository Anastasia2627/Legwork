import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');
const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('related class cards use the same compact catalogue rules at every breakpoint', () => {
  const app = readPublic('app.js');
  assert.match(app, /<section class="ux-recent public-catalog lesson-related-catalog"[^>]*>[^\n]*<div class="ux-saved-grid">/);
  assert.match(app, /related\.map\(l=>shopCatalogCard\(l\)\)/);
  const css = readPublic('css/pages/shop.css');
  assert.match(css, /#app \.lesson-related-catalog\.public-catalog \.ux-saved-grid,\s*#app \.shop-main\.public-catalog :is\(\.shop-results-grid,\.ux-saved-grid\) \{[^{}]*grid-template-columns: repeat\(var\(--catalog-columns\), minmax\(0, 1fr\)\)/);
  for (const property of ['.public-catalog-card','.public-catalog-cover','.public-catalog-title','.public-catalog-action']) {
    assert.ok(css.includes('#app .lesson-related-catalog.public-catalog '+property+',\n#app .shop-main.public-catalog '+property+' {'),property);
  }
  assert.match(css, /--catalog-cover-ratio: 16 \/ 9/);
  assert.match(css, /#app \.lesson-landing \.lesson-related-catalog\.public-catalog \{[^{}]*padding:0/);
  assert.match(css, /@media \(min-width: 680px\)[\s\S]*?\.lesson-related-catalog\.public-catalog,[^{}]*\{[^{}]*--catalog-columns: 3/);
  assert.match(css, /@media \(min-width: 1000px\)[\s\S]*?\.lesson-related-catalog\.public-catalog,[^{}]*\{[^{}]*--catalog-columns: 4/);
});

test('course promo disclosure aligns with the centered pricing cards without reducing its target', () => {
  const app = readPublic('app.js');
  assert.match(app, /<section class="section course-pricing-section" id="prices"><div class="section-inner">[^\n]*<div class="ref-prices">[^\n]*<details class="course-promo-disclosure"><summary>/);
  const css = readPublic('css/pages/course.css');
  const core = readPublic('css/core.css');
  assert.match(core, /\.ref-prices\{[^{}]*margin:0 auto/);
  assert.match(css, /\.course-pricing-section \.ref-prices\{max-width:930px/);
  assert.match(css, /\.lab-landing \.course-pricing-section \.course-promo-disclosure\{max-width:930px;margin:14px auto\}/);
  assert.match(css, /\.lab-landing \.course-promo-disclosure summary\{[^{}]*min-height:44px/);
});
