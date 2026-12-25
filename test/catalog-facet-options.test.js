import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogFacetOptions} from '../public/catalog-facet-options.js';

test('empty catalog and absent optional metadata produce no filter options',()=>{
 assert.deepEqual(catalogFacetOptions([],[],'en'),{categories:[],teachers:[],equipment:[],focuses:[],kinds:[],levels:[]});
 assert.deepEqual(catalogFacetOptions([{category:null,teacher:'',equipment:undefined,focus:null,kind:null,level:false}],[{direction:null}],'uk'),{categories:[],teachers:[],equipment:[],focuses:[],kinds:['Bundle'],levels:[]});
});

test('facet options retain first occurrences, fixed direction priorities, and focus token trimming',()=>{
 const lessons=Object.freeze([
  Object.freeze({category:'Waving',kind:'Tutorial',teacher:'S',equipment:'Pole',focus:' spin, flow, spin ',level:'Basic'}),
  Object.freeze({category:'Aerial',kind:'Tutorial',teacher:'S',equipment:'Pole',focus:null,level:'Basic'}),
  Object.freeze({category:'Legwork',kind:'Bundle',teacher:'T',equipment:null,focus:' flow, ,lift',level:'Advanced'})
 ]);
 const bundles=Object.freeze([Object.freeze({direction:'Floor work'}),Object.freeze({direction:'Aerial'}),Object.freeze({direction:'Warm-up'})]);
 assert.deepEqual(catalogFacetOptions(lessons,bundles,'en'),{
  categories:['Legwork','Waving','Warm-up','Floor work','Aerial'],
  teachers:['S','T'],equipment:['Pole'],focuses:['spin','flow','lift'],kinds:['Tutorial','Bundle'],levels:['Basic','Advanced']
 });
});

test('custom directions use the prior locale-sensitive order, including unknown locale fallback',()=>{
 const lessons=[{category:'Österreich',focus:''},{category:'Ä',focus:' , '},{category:'École'}];
 for(const lang of [undefined,'en','es','uk','sv','xx']){
  const expected=['Österreich','Ä','École'].sort((a,b)=>a.localeCompare(b,lang));
  assert.deepEqual(catalogFacetOptions(lessons,[],lang).categories,expected);
 }
 assert.throws(()=>catalogFacetOptions(lessons,[],null),TypeError);
 assert.throws(()=>catalogFacetOptions(lessons,[],'bad_locale'),RangeError);
});
