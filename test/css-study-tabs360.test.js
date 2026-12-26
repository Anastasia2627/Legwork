import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('360px classroom resources retain the compact spacing of narrow mobile tabs', () => {
  const learning = readPublic('learning.js');
  assert.match(learning, /const overview=addTab\('overview',[^\n]+materials=addTab\('materials',[^\n]+homework=guru\?addTab\('homework',[^\n]+notes=addTab\('notes'/);
  const css = readPublic('css/mobile.css');
  assert.match(css, /\.study-content \.study-tabs\{display:flex;gap:0;flex-wrap:nowrap;overflow:visible/);
  assert.match(css, /\.study-content \.study-tabs button\{flex:1 1 0;min-width:44px;max-width:145px;white-space:normal;padding:8px 4px;min-height:44px/);
  assert.match(css, /@media\(min-width:360px\) and \(max-width:380px\)\{\.study-content \.study-tabs button\{font-size:12px\}\}/);
  assert.match(css, /@media\(max-width:359px\)\{\.study-content \.study-tabs button\{font-size:12px\}/);
  assert.match(css, /\.study-content \.study-tabs button\{max-width:none\}/);
});
