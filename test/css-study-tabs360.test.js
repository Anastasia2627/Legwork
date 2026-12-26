import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('360px classroom resources retain the compact spacing of narrow mobile tabs', () => {
  const learning = readPublic('learning.js');
  assert.match(learning, /const overview=addTab\('overview',[^\n]+materials=addTab\('materials',[^\n]+homework=guru\?addTab\('homework',[^\n]+notes=addTab\('notes'/);
  const css = readPublic('css/mobile.css');
  assert.match(css, /\.study-content \.study-tabs\{display:flex;gap:22px;flex-wrap:nowrap;overflow-x:auto/);
  assert.match(css, /\.study-content \.study-tabs button\{flex:none;white-space:nowrap;padding:8px 0;min-height:44px/);
  assert.match(css, /@media\(min-width:360px\) and \(max-width:380px\)\{\.study-content \.study-tabs\{gap:var\(--space-2\)\}\.study-content \.study-tabs button\{font-size:13px\}\}/);
  assert.match(css, /@media\(max-width:359px\)\{\.study-content \.study-tabs\{gap:var\(--space-2\)\}\.study-content \.study-tabs button\{font-size:13px\}/);
  assert.match(readPublic('css/tokens.css'), /--space-2:8px/);
});
