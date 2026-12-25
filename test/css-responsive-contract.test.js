import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const publicFile = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');
const compact = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, '');

test('final shared reduced-motion reset follows the legacy accessibility fallback', () => {
  const html = publicFile('index.html');
  const fallback = html.indexOf('href="/accessibility.css?');
  const owner = html.indexOf('href="/css/core.css?');
  assert.ok(fallback >= 0 && owner > fallback, 'core must load after the accessibility fallback');

  const css = compact(publicFile('css/core.css'));
  const reduced = css.match(/@media\(prefers-reduced-motion:reduce\)\{\*,\*::?before,\*::?after\{([^{}]*)\}/)?.[1];
  assert.ok(reduced, 'shared reduced-motion reset is missing');
  const declarations = new Set(reduced.split(';').filter(Boolean));
  for (const rule of ['scroll-behavior:auto!important', 'transition:none!important', 'animation:none!important']) {
    assert.ok(declarations.has(rule), rule + ' must override ordinary motion elsewhere in the cascade');
  }
});

test('shared brand logo has the 320px and 390px header width overrides', () => {
  const html = publicFile('index.html');
  const layout = html.indexOf('href="/css/workspace-header.css?');
  const brand = html.indexOf('href="/css/brand-logo.css?');
  assert.ok(layout >= 0 && brand > layout, 'brand dimensions must follow shared header layout');

  const css = publicFile('css/brand-logo.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',');
  const selectors = '.header.shared-header .logo .brand-logo,.shared-header-brand .logo .brand-logo,.studio-header-brand .brand-logo';
  const medium = css.indexOf('@media(max-width:760px){');
  const narrow = css.indexOf('@media(max-width:359px){');
  assert.ok(medium >= 0 && narrow > medium, '320px override must follow the 390px baseline');
  assert.ok(css.slice(medium, narrow).includes(selectors + '{width:48px}'), '390px header logo should be 48px');
  assert.ok(css.slice(narrow).includes(selectors + '{width:44px}'), '320px header logo should be 44px');
});
