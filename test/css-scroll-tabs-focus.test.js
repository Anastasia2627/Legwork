import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readPublic = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('student scroll tabs keep the keyboard outline inside the clipped rail', () => {
  const app = readPublic('app.js');
  const css = readPublic('css/mobile.css');
  const families = [
    ['library-tabs', 'data-library-category', '#studentLibraryMount .library-tabs>button:focus-visible'],
    ['homework-tabs', 'data-homework-tab', '.student-homework .homework-tabs>button:focus-visible'],
    ['purchase-tabs', 'data-purchase-tab', '.student-purchases .purchase-tabs>button:focus-visible'],
    ['student-explore-tabs', 'data-explore-category', '.student-explore-tabs>.student-explore-tab:focus-visible']
  ];
  for (const [rail, data, selector] of families) {
    const markup = app.match(new RegExp('<nav class="' + rail + '"[^>]*>[\\s\\S]*?<button type="button"[^>]*' + data + '="'));
    assert.ok(markup, rail + ' should still use native category buttons');
    const scroll = css.match(new RegExp('\\.' + rail + '\\{([^{}]*)\\}'))?.[1];
    assert.ok(scroll?.includes('overflow-x:auto'), rail + ' is a clipped scroll container');
    assert.ok(selector.endsWith(':focus-visible'));
  }
  const group = families.map(family => family[2]).join(',\n');
  assert.ok(css.includes(group + '{outline-offset:-3px}'), 'all four rails need an inset focus outline');
  assert.ok(css.includes('@media(forced-colors:active){\n' + group + '{outline-color:Highlight}'), 'system high-contrast color must follow the scoped focus selectors');
});
