import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogSearch,exactCatalogFacet} from '../public/catalog-search.js';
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
