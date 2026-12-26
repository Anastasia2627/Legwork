import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

function contrast(a, b) {
  return (Math.max(luminance(a), luminance(b)) + 0.05)
    / (Math.min(luminance(a), luminance(b)) + 0.05);
}

test('library tabs and lesson metadata use readable text on both cabinet surfaces', () => {
  const app = readPublic('app.js');
  assert.match(app, /class="library-tabs"/);
  assert.match(app, /class="library-row-copy"><strong data-no-i18n>[^\n]*<small>/);
  const css = readPublic('css/mobile.css');
  const tabs = css.match(/#studentLibraryMount \.library-tabs button\{([^{}]*)\}/)?.[1];
  const metadata = css.match(/#studentLibraryMount \.library-row-copy small\{([^{}]*)\}/)?.[1];
  for (const rule of [tabs, metadata]) assert.ok(rule?.includes('color:var(--text-readable)'));
  assert.match(css, /#studentLibraryMount \.library-tabs button\[aria-pressed=true\]\{[^{}]*color:#202124/);
  assert.match(css, /@media\(max-width:850px\)\{\s*\.cabinet\{background:var\(--surface\)/);

  const account = readPublic('css/pages/account.css');
  const cabinet = account.match(/\.cabinet\{[^{}]*--workspace-canvas:(#[\da-f]{6})[^{}]*background:var\(--workspace-canvas\)/i)?.[1];
  const tokens = readPublic('css/tokens.css');
  const text = tokens.match(/--text-readable:(#[\da-f]{6})/i)?.[1];
  const surface = tokens.match(/--surface:(#[\da-f]{6})/i)?.[1];
  assert.ok(cabinet && text && surface);
  assert.ok(contrast(text, cabinet) >= 4.5, 'desktop canvas text needs at least 4.5:1');
  assert.ok(contrast(text, surface) >= 4.5, 'mobile white surface text needs at least 4.5:1');
  const groupSurface=css.match(/#studentLibraryMount \.library-group-card\{[^{}]*background:(#[\da-f]{6})/i)?.[1];
  assert.ok(groupSurface && contrast(text,groupSurface)>=4.5,'group metadata needs at least 4.5:1 on its pale surface');
  assert.match(tabs,/min-width:44px/);

  const index = readPublic('index.html');
  assert.equal([...index.matchAll(/href="\/css\/mobile\.css\?v=[^"]+"/g)].length, 1);
  assert.ok(index.indexOf('href="/css/pages/account.css?') < index.indexOf('href="/css/mobile.css?'));
});
