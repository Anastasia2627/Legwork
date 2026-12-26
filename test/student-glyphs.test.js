import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {icon} from '../public/ui-icons.js';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');

test('student library completed state uses an actual check glyph at its existing size',()=>{
 const start=source.indexOf('function studentLibraryVideo('),end=source.indexOf('function studentLibraryMarkup(',start);
 assert.ok(start>=0&&end>start);
 assert.ok(source.slice(start,end).includes("done?icon('circle-check',15)"));
 assert.match(icon('circle-check',15),/lucide-circle-check" aria-hidden="true" width="15" height="15"/);
});

test('Explore and Library use the same real filter glyph without changing dialog controls',()=>{
 const start=source.indexOf('function studentExploreMarkup('),end=source.indexOf('function bindStudentExplore(',start);
 assert.ok(start>=0&&end>start);
 assert.ok(source.slice(start,end).includes(`id="studentExploreFilterToggle" aria-label="'+filterLabel+'" aria-haspopup="dialog" aria-controls="studentExploreFilter">'+icon('sliders-horizontal',22)`));
 const library=source.slice(source.indexOf('function studentLibraryMarkup('),start);
 assert.ok(library.includes("icon('sliders-horizontal',22)"));
 assert.match(icon('sliders-horizontal',22),/lucide-sliders-horizontal" aria-hidden="true" width="22" height="22"/);
});
