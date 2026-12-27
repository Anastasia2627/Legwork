import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const publicFile = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');
function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

test('home actions have visible keyboard focus on both adjacent surfaces', () => {
  const app = publicFile('app.js');
  const home = publicFile('css/pages/home.css');
  const tokens = publicFile('css/tokens.css');
  assert.match(app, /class="funnel-home guest-school"/);
  assert.match(app, /<a class="guest-cta funnel-primary"/);
  assert.match(app, /<a class="funnel-free-button guest-watch"/);
  assert.match(home, /#app \.guest-school a:focus-visible\{\s*outline:3px solid var\(--focus-ring\);\s*outline-offset:4px/);
  assert.match(home, /@media\(forced-colors:active\)\{\s*#app \.guest-school a:focus-visible\{outline-color:Highlight/);
  assert.match(tokens,/--focus-ring:var\(--info\)/);
  const ring=luminance(tokens.match(/--info:(#[\da-f]{6})/i)[1]);
  for(const key of ['surface','trial-surface']){
    const adjacent=luminance(tokens.match(new RegExp('--'+key+':(#[a-f0-9]{6})','i'))[1]);
    assert.ok((adjacent+0.05)/(ring+0.05)>=3);
  }
});
