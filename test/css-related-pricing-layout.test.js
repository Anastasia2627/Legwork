import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');
const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('related class cards retain the public catalogue column widths at every breakpoint', () => {
  const app = readPublic('app.js');
  assert.match(app, /<section class="ux-recent public-catalog">[^\n]*<div class="ux-saved-grid">/);
  assert.match(app, /<section class="section lesson-detail lesson-landing">/);

  const css = readPublic('css/pages/shop.css');
  const catalog = '#app .public-catalog .shop-results-grid';
  const related = '#app .lesson-landing .ux-recent.public-catalog .ux-saved-grid';
  for (const [media, expected] of [
    ['', 'grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--space-5) 18px'],
    ['@media(max-width:1000px)', 'grid-template-columns:repeat(3,minmax(0,1fr))'],
    ['@media(max-width:760px)', 'grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-4) 12px'],
    ['@media(max-width:359px)', 'gap:var(--space-4) 10px']
  ]) {
    for (const selector of [catalog, related]) {
      const match = css.match(new RegExp((media ? escapeRegex(media) + '\\{[^\\n]*?' : '') + escapeRegex(selector) + '\\{([^{}]*)\\}'));
      assert.ok(match?.[1].includes(expected), selector + ' should use the same catalogue grid at ' + (media || 'desktop'));
    }
  }
  assert.match(css, /#app \.ux-saved-grid\{[^{}]*grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,170px\),1fr\)\)/);
  assert.match(css, /#app \.public-catalog \.public-catalog-cover\{[^{}]*aspect-ratio:4\/5/);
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
