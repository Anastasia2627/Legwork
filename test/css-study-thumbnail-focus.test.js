import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const publicFile = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');
const compact = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, '');

test('lesson video thumbnails keep a keyboard-only focus indicator inside the clipped host', () => {
  const js = publicFile('learning.js');
  assert.match(js, /class="study-video-host study-video-trigger"[^>]*><button type="button" class="study-play-button" aria-label="/);
  assert.match(js, /const playButton=\(title\)=>el\('button',\{type:'button',className:'study-play-button','aria-label':/);

  const css = compact(publicFile('learning.css'));
  assert.match(css, /\.study-video-host\{[^{}]*overflow:hidden/);
  assert.match(css, /\.study-play-button\{[^{}]*width:100%;height:100%/);
  const focus = '.study-video-host>.study-play-button:focus-visible';
  assert.ok(css.includes(focus + '{outline:2pxsolidvar(--surface);outline-offset:-4px}'));
  assert.ok(css.includes(focus + '::after{content:"";position:absolute;inset:4px;border:2pxsolidvar(--text-primary);border-radius:var(--radius-small);box-shadow:0002pxvar(--surface);pointer-events:none;z-index:2}'));
  assert.ok(css.includes('@media(forced-colors:active){' + focus + '{outline:3pxsolidHighlight;outline-offset:-4px}' + focus + '::after{content:none}}'));
  const pseudoRules = [...css.matchAll(/([^{}]*\.study-play-button[^{}]*::after)\{/g)].map(match => match[1]);
  assert.ok(pseudoRules.length >= 2);
  assert.ok(pseudoRules.every(selector => selector.endsWith(focus + '::after')), 'ring overlay must only appear on keyboard focus');
});
