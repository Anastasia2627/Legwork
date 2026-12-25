import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');

test('page styles share the entry-point Barlow Condensed font stylesheet', () => {
  const html = read('index.html');
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map(match => match[0]);
  const fontSheets = links.filter(link =>
    /rel="stylesheet"/i.test(link) &&
    /fonts\.googleapis\.com\/css2\?[^"]*family=Barlow\+Condensed:wght@600;700;800(?:&amp;|")/i.test(link)
  );
  assert.equal(fontSheets.length, 1, 'one canonical font stylesheet must provide all three weights');
  const ownerIndex = links.indexOf(fontSheets[0]);
  for (const page of ['home', 'course', 'shop']) {
    const path = 'css/pages/' + page + '.css';
    const styles = links.filter(link => link.includes('href="/' + path + '?'));
    assert.equal(styles.length, 1, path + ' should be linked once');
    assert.ok(links.indexOf(styles[0]) > ownerIndex, 'font owner should precede ' + path);
    assert.doesNotMatch(read(path), /@import\s+[^;\n]*fonts\.googleapis\.com[^;\n]*Barlow\+Condensed/i);
  }
});
