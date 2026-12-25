import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('canonical token sheet is loaded exactly once before local consumers', () => {
  const links = [...readPublic('index.html').matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/g)]
    .map(match => match[1].split('?')[0])
    .filter(href => href.startsWith('/'));
  assert.equal(links.filter(href => href === '/css/tokens.css').length, 1);
  assert.equal(links[0], '/css/tokens.css');
});

test('compatibility tokens continue to resolve through their canonical roles', () => {
  // Match only the global defaults, not media-specific overrides.
  const root = readPublic('css/tokens.css').match(/:root\s*\{([^{}]*)\}/)?.[1];
  assert.ok(root, 'token root declaration is missing');
  const declarations = [...root.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)];
  const defaults = new Map(declarations.map(([, key, value]) => [key, value.trim()]));
  assert.equal(defaults.size, declarations.length, 'duplicate global token declaration');
  const aliases = {
    '--radius': '--radius-control',
    '--ink': '--text-primary',
    '--black': '--text-primary',
    '--muted': '--text-readable',
    '--red': '--brand-primary',
    '--cyan': '--info',
    '--soft': '--workspace-canvas',
    '--cream': '--workspace-canvas',
    '--line': '--border'
  };
  for (const [alias, role] of Object.entries(aliases)) {
    assert.ok(defaults.has(role), alias + ' points to a missing role');
    assert.equal(defaults.get(alias), 'var(' + role + ')', alias + ' should follow its canonical role');
  }
});

test('Studio vendor-specific progress selectors remain in separate rules', () => {
  const css = readPublic('css/pages/admin-workspace.css').replace(/\/\*[\s\S]*?\*\//g, '');
  // Unsupported pseudo-elements invalidate an ordinary comma selector list.
  // Separate declarations preserve the intended style in both engine families.
  for (const pseudo of ['::-webkit-progress-value', '::-moz-progress-bar']) {
    const selectors = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)]
      .map(match => match[1].trim())
      .filter(head => head.includes('.studio-product-bar progress' + pseudo));
    assert.ok(selectors.includes('.studio-product-bar progress' + pseudo), pseudo + ' needs a standalone rule');
    assert.ok(selectors.every(head => !head.includes('::-webkit-progress-value') || !head.includes('::-moz-progress-bar')),
      'vendor-specific pseudo-elements must not share a selector list');
  }
});
