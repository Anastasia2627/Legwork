import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('public catalog and newsletter adopt neutral readable fields without changing workspace or invalid states', () => {
  const app = readPublic('app.js'), index = readPublic('index.html');
  assert.match(app, /<section class="shop-main public-catalog">/);
  assert.match(app, /class="catalog-search-field"[^\n]*id="shopSearch"/);
  assert.match(index, /class="footer-signup"[^\n]*id="footerEmail"/);
  const forms = readPublic('css/forms.css');
  const scope = forms.match(/#app \.shop-main\.public-catalog,\.site-footer\{([^{}]*)\}/)?.[1];
  for (const declaration of ['--form-fill:var(--workspace-canvas)', '--form-ink:var(--text-primary)', '--form-placeholder:var(--text-readable)', '--form-focus:var(--brand-primary)']) {
    assert.ok(scope?.includes(declaration), declaration);
  }
  assert.match(forms, /\.site-footer\{--form-fill:var\(--surface\);--form-fill-hover:var\(--workspace-canvas\)\}/);
  assert.match(forms, /border-color:var\(--form-border,transparent\)!important/);
  assert.match(forms, /\.site-footer #footerEmail,#app \.shop-main\.public-catalog #shopSort\{--form-border:var\(--control-border\)\}/);
  assert.match(forms, /:root\{[^{}]*--form-fill:#eaf2fa/);
  assert.match(forms, /background-color:#fff1f3!important/);
  assert.match(forms, /outline:2px solid var\(--form-error\)!important/);
  assert.match(forms, /@media\(forced-colors:active\)\{[\s\S]*?background-color:Field!important/);
  assert.match(forms, /#app \.auth-minimal\{[^{}]*--form-fill:#f5f5f7/);
});

test('footer uses functional body typography instead of the old display lockup', () => {
  assert.match(readPublic('index.html'), /class="footer-signup"><h3>Notes from the studio\.<\/h3>/);
  const css = readPublic('css/reference-2026.css');
  assert.match(css, /\.site-footer \.footer-signup h3\{font:600 clamp\(20px,2vw,24px\)\/1\.25 var\(--font-body\);letter-spacing:-\.02em;text-transform:none;color:var\(--text-primary\)\}/);
  assert.doesNotMatch(css, /h1,h2,\.section h2,\.home-section h2,\.site-footer \.footer-signup h3/);
});

test('shop card and skeleton share cover ratio and independent real touch targets', () => {
  const css = readPublic('css/pages/shop.css');
  assert.match(css, /#app \.shop-main\.public-catalog \.public-catalog-cover \{[^{}]*aspect-ratio: var\(--catalog-cover-ratio\)/);
  for (const selector of ['.public-catalog-action']) {
    const block = css.split('#app .shop-main.public-catalog ' + selector + ' {')[1]?.split('}')[0];
    assert.ok(block?.includes('min-width: 44px') && block.includes('min-height: 44px'), selector);
  }
  assert.match(css, /@container \(min-width: 195px\)/);
  assert.match(css, /--catalog-cover-ratio: 16 \/ 9/);
  assert.match(css, /#app \.shop-main\.public-catalog \.public-catalog-title \{[^{}]*-webkit-line-clamp:2/);
});

test('catalog and loading layout share responsive grid with no reserved filter sidebar', () => {
  const css = readPublic('css/pages/shop.css'), skeleton = readPublic('css/skeletons.css');
  for(const prop of ['--catalog-width','--catalog-columns','--catalog-cover-ratio','--catalog-column-gap','--catalog-gutter']) {
    assert.ok(css.includes(prop) && skeleton.includes('var('+prop+')'),prop);
  }
  assert.doesNotMatch(css.slice(css.indexOf("/* Video catalog. Limit the layout")), /--catalog-aside/);
  assert.match(css, /--catalog-columns: 2/);
  assert.match(css, /@media \(min-width: 680px\)[\s\S]*?--catalog-columns: 3/);
  assert.match(css, /@media \(min-width: 1000px\)[\s\S]*?--catalog-columns: 4/);
  assert.match(skeleton, /\.sk-tile>\.sk-media \{aspect-ratio:var\(--catalog-cover-ratio\)/);
});

test('320px lesson tab spacing retains all four native touch controls', () => {
  const js = readPublic('learning.js'), css = readPublic('css/mobile.css');
  assert.match(js, /const overview=addTab\('overview',[^\n]+materials=addTab\('materials',[^\n]+homework=guru\?addTab\('homework',[^\n]+notes=addTab\('notes'/);
  assert.match(css, /\.study-content \.study-tabs button\{flex:1 1 0;min-width:44px;max-width:145px;white-space:normal;padding:8px 4px;min-height:44px/);
  assert.match(css, /@media\(max-width:359px\)\{\.study-content \.study-tabs button\{font-size:12px\}/);
  assert.match(css, /\.study-content \.study-tabs\{display:flex;gap:0;flex-wrap:nowrap;overflow:visible/);
  assert.match(css, /\.study-content \.study-tabs button\{max-width:none\}/);
});

test('student purchase sheet footer does not inherit spacious website footer padding', () => {
  const app = readPublic('app.js'), css = readPublic('css/pages/shop.css');
  assert.match(app, /class="student-purchase-body"[^\n]*<footer class="student-purchase-footer"/);
  assert.match(css, /#app \.student-purchase-sheet\[open\]\{display:flex;flex-direction:column;overflow:hidden\}/);
  assert.match(css, /#app \.student-purchase-body\{flex:0 1 auto;min-height:0;overflow:auto/);
  assert.match(css, /#app \.student-purchase-footer\{display:flex;flex:none;align-items:center;gap:12px;padding:14px 0 0;border:0;background:white\}/);
  assert.match(css, /#app \.student-purchase-footer\{gap:10px;padding:10px 0 0\}/);
});

test('student filter empty states share readable text without a new card', () => {
  assert.match(readPublic('css/mobile.css'), /\.student-explore-empty,\.student-filter-empty\{color:var\(--text-readable\);padding:12px 0\}/);
});
