import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogSearch,exactCatalogFacet,bundlePriceComparison,recommendBundle,matchesPracticeBudget,totalListedMinutes,sortCatalogByDuration} from '../public/catalog-search.js';
test('catalog matches words in any order with accents ignored',()=>{
 assert.equal(catalogSearch('flow leg')('Leg Wave Flow'),true);
 assert.equal(catalogSearch('preparacion')('Preparación'),true);
 assert.equal(catalogSearch('unknown')('Leg Wave Flow'),false);
});
test('hashtags match complete stored tags with or without a leading hash',()=>{
 assert.equal(catalogSearch('#legwave flow')('Leg Wave Flow','legwave, #feet'),true);
 assert.equal(catalogSearch('#legwave')('Leg Wave Flow','#legwaveadvanced'),false);
 assert.equal(catalogSearch('#legwave')('legwave in description',''),false);
 assert.equal(catalogSearch('#FEET')('Practice','#feet #legwave'),true);
});
test('training focus filter does not accidentally include a different focus',()=>{
 assert.equal(exactCatalogFacet('Feet, Hip mobility','feet'),true);
 assert.equal(exactCatalogFacet('Footwork, Hips','Foot'),false);
 assert.equal(exactCatalogFacet('Preparación, Hips','preparacion'),true);
});


test('Bundle comparisons use current individual prices and never stored original prices',()=>{
 const rows=[{id:1,price:1000},{id:2,price:2000}];
 const b={id:1,lesson_ids:[1,2],price:2500,original_price:9000};
 assert.equal(bundlePriceComparison(b,rows).savings,500);
 assert.equal(bundlePriceComparison(b,rows,{owns:l=>l.id===1}).savings,0);
 assert.equal(bundlePriceComparison(b,[rows[0]]),null);
 assert.equal(bundlePriceComparison({...b,lesson_ids:[1,1]},rows),null);
});
test('Recommendations reject owned, free, overlapping, missing and non-saving bundles',()=>{
 const rows=[{id:1,price:1000},{id:2,price:2000},{id:3,price:3000},{id:4,price:1000,free:1}];
 const a={id:1,lesson_ids:[1,2],price:2500};
 const b={id:2,lesson_ids:[1,3],price:3000};
 const c={id:3,lesson_ids:[1,4],price:500};
 assert.equal(recommendBundle(1,[a,b,c],rows).bundle.id,2);
 assert.equal(recommendBundle(1,[a,b,c],rows,{owns:l=>l.id===3}).bundle.id,1);
 assert.equal(recommendBundle(1,[a,b,c],rows,{cart:[3]}).bundle.id,1);
 assert.equal(recommendBundle(1,[a,b,c],rows,{bundleCart:[1]}),null);
 assert.equal(recommendBundle(1,[{...a,price:3000}],rows),null);
 assert.equal(recommendBundle(1,[a],rows,{owns:l=>l.id===1}),null);
});


test('Time-limited class search never recommends unknown or over-budget durations',()=>{
 assert.equal(matchesPracticeBudget({duration:15},'15'),true);
 assert.equal(matchesPracticeBudget({duration:16},'15'),false);
 assert.equal(matchesPracticeBudget({duration:0},'15'),false);
 assert.equal(matchesPracticeBudget({},'15'),false);
 assert.equal(matchesPracticeBudget({},''),true);
 assert.equal(matchesPracticeBudget({duration:12},'bad'),false);
});

test('shortest-first lists measured durations before unknowns, including complete bundles only',()=>{
 const lessons=[{id:1,duration:0},{id:2,duration:12},{id:3,duration:4},{id:4,duration:null},{id:5,duration:'4'}];
 const lessonEntries=lessons.map(item=>({type:'lesson',item}));
 const bundles=[[3,5],[2,4],[2,99],[]].map((lesson_ids,i)=>({type:'bundle',item:{id:10+i,lesson_ids}}));
 const items=[...lessonEntries,...bundles],ordered=sortCatalogByDuration(items,lessons);
 assert.deepEqual(ordered.map(e=>e.item.id),[3,5,10,2,1,4,11,12,13]);
 assert.deepEqual(items.map(e=>e.item.id),[1,2,3,4,5,10,11,12,13]);
 for(const row of [{duration:-1},{duration:undefined},{duration:'x'},undefined])assert.equal(totalListedMinutes([{duration:3},row]),null);
 assert.equal(totalListedMinutes([{duration:2},{duration:3}]),5);
});

test('mixed-script catalog spelling is searchable without rewriting tags or Cyrillic words',()=>{
 assert.ok(catalogSearch('Kneecircles')('Parterre Kneecirсles'));
 assert.ok(catalogSearch('Kneecirсles')('Kneecircles'));
 assert.equal(catalogSearch('cop')('сор'),false);
 assert.equal(catalogSearch('#kneecircles')('Kneecirсles','kneecirсles'),false);
});

test('a bundle stays eligible but has no price comparison for a paused standalone offer', () => {
 const bundle = {id: 7, lesson_ids: [1, 2], price: 1600};
 const rows = [{id: 1, price: 1000, sale_paused: 1}, {id: 2, price: 1000}];
 assert.equal(bundlePriceComparison(bundle, rows), null);
 assert.equal(recommendBundle(2, [bundle], rows), null);
 rows[0].sale_paused = 0;
 assert.equal(bundlePriceComparison(bundle, rows).savings, 400);
 rows[0].playback_ready = false;
 assert.equal(bundlePriceComparison(bundle, rows), null);
});
