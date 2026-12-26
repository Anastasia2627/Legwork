import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {skeletonKind,skeletonMarkup} from '../public/skeletons.js';

test('homework loading follows the native three-status typographic queue without fake thumbnails or controls',()=>{
 const kind=skeletonKind('account','homework'),markup=skeletonMarkup(kind,'Loading assignments');
 assert.equal(kind,'homework');
 assert.match(markup,/data-skeleton="homework" role="status" aria-label="Loading assignments"/);
 assert.match(markup,/class="sk-content" aria-hidden="true"/);
 assert.match(markup,/class="sk-homework-tabs"/);
 assert.match(markup,/class="sk-homework-group-head"/);
 assert.equal([...markup.matchAll(/class="sk-homework-row"/g)].length,5);
 assert.equal([...markup.matchAll(/class="sk-homework-number"/g)].length,5);
 assert.doesNotMatch(markup,/sk-media|sk-square|<(?:button|a|img|input|select|textarea)\b|\btabindex=/);
 const css=readFileSync(new URL('../public/css/skeletons.css',import.meta.url),'utf8');
 assert.match(css,/\.sk-layout-homework \.sk-homework-tabs\{[^{}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\.sk-layout-homework \.sk-homework-row\{[^{}]*grid-template-columns:26px minmax\(0,1fr\) 18px[^{}]*min-height:62px/);
});
