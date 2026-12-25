import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const publicFile = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');
const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

test('dark homepage final CTA uses a contrasting keyboard focus color', () => {
  const app = publicFile('app.js');
  const home = publicFile('css/pages/home.css');
  const tokens = publicFile('css/tokens.css');
  assert.match(app, /class="funnel-home home-editorial"/);
  assert.match(app, /<section class="funnel-final">[\s\S]*?<a class="btn btn-red funnel-primary"/);
  const background = home.match(/\.funnel-home \.funnel-final\{[^{}]*\bbackground:(#[\da-f]{6})/i)?.[1];
  const ring = tokens.match(/--surface:(#[\da-f]{6})/i)?.[1];
  assert.ok(background && ring, 'expected dark CTA surface and light focus token');
  const contrast = (Math.max(luminance(background), luminance(ring)) + 0.05)
    / (Math.min(luminance(background), luminance(ring)) + 0.05);
  assert.ok(contrast >= 3, 'focus ring must contrast with adjacent dark CTA surface');
  const selector = '.funnel-home .funnel-final .funnel-primary:focus-visible';
  assert.match(home, new RegExp(escapeRegex(selector) + '\\{outline-color:var\\(--surface\\)\\}'));
  assert.match(home, new RegExp('@media\\(forced-colors:active\\)\\{\\s*' + escapeRegex(selector) + '\\{outline-color:Highlight\\}'));
});
