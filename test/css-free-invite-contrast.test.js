import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

test('the trial invitation keeps readable headings over legacy styles', () => {
  const app = readPublic('app.js');
  assert.match(app, /<section class="home-free-invite guest-trial">[^\n]*<div class="home-free-copy"><h2>[^\n]*<h3>/);
  const home = readPublic('css/pages/home.css');
  assert.match(home, /#app \.guest-school\{[^}]*--ink:var\(--text-display\)/);
  assert.match(home, /#app \.guest-school \.guest-trial\{[^}]*background:var\(--trial-surface\);color:var\(--ink\)/);
  assert.match(home, /#app \.guest-school \.home-free-copy h2\{[^}]*color:var\(--ink\)/);
  assert.match(home, /#app \.guest-school \.guest-demo-info h3\{[^}]*color:var\(--ink\)/);
  for (const file of ['css/premium.css', 'css/reference-2026.css']) {
    const legacy = readPublic(file);
    for (const rule of legacy.matchAll(/(?:^|[{}\s])\.home-free-invite(?: h[23])?\{([^{}]*)\}/g)) {
      assert.doesNotMatch(rule[1], /(?:^|;)\s*(?:color|background(?:-color)?)\s*:[^;]*!important/);
    }
  }
  const tokens = readPublic('css/tokens.css');
  const foreground = tokens.match(/--text-display:(#[\da-f]{6})/i)?.[1];
  const surface = tokens.match(/--trial-surface:(#[\da-f]{6})/i)?.[1];
  assert.ok(foreground && surface);
  const contrast = (Math.max(luminance(foreground), luminance(surface)) + 0.05)
    / (Math.min(luminance(foreground), luminance(surface)) + 0.05);
  assert.ok(contrast >= 4.5, 'free-class headings and text must be readable on the light surface');
});
