import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

test('the current white free-class invitation owns readable text over legacy dark styling', () => {
  const app = readPublic('app.js');
  assert.match(app, /<section class="funnel-section home-free-invite">[^\n]*<div class="home-free-copy"><h2>[^\n]*<h3>/);
  const home = readPublic('css/pages/home.css');
  const section = home.match(/\.funnel-home \.home-free-invite\{([^{}]*)\}/)?.[1];
  assert.ok(section?.includes('background:var(--surface)'));
  assert.ok(section?.includes('color:var(--text-primary)'));
  // Three classes plus a heading outweigh the legacy one-class heading rule,
  // even though the legacy sheet is loaded later.
  const heading = home.match(/\.funnel-home \.home-free-invite \.home-free-copy :is\(h2,h3\)\{([^{}]*)\}/)?.[1];
  assert.equal(heading, 'color:var(--text-primary)');
  for (const file of ['css/premium.css', 'css/reference-2026.css']) {
    const legacy = readPublic(file);
    for (const rule of legacy.matchAll(/(?:^|[{}\s])\.home-free-invite(?: h[23])?\{([^{}]*)\}/g)) {
      assert.doesNotMatch(rule[1], /(?:^|;)\s*(?:color|background(?:-color)?)\s*:[^;]*!important/);
    }
  }
  const tokens = readPublic('css/tokens.css');
  const foreground = tokens.match(/--text-primary:(#[\da-f]{6})/i)?.[1];
  const surface = tokens.match(/--surface:(#[\da-f]{6})/i)?.[1];
  assert.ok(foreground && surface);
  const contrast = (Math.max(luminance(foreground), luminance(surface)) + 0.05)
    / (Math.min(luminance(foreground), luminance(surface)) + 0.05);
  assert.ok(contrast >= 4.5, 'free-class headings and text must be readable on the light surface');
});
