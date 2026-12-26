import test from 'node:test';
import assert from 'node:assert/strict';
import {compactCatalogFacets} from '../public/catalog-compact-facets.js';
const lesson=(id,extra={})=>({id,playback_ready:true,category:'Legwork',kind:'Element',teacher:'One teacher',equipment:'Any support',focus:'',level:'',duration:0,...extra});
test('current sparse catalog has only actual equipment variations, not empty or unavailable filters',()=>{
 const rows=Array.from({length:17},(_,i)=>lesson(i+1));
 rows.push(lesson(24,{equipment:'Pole',duration:11}),lesson(25,{playback_ready:false,category:'Warm-up',kind:'Warm-up',level:'Beginner',duration:10}));
 const result=compactCatalogFacets(rows,[],'en');
 assert.deepEqual(result,{categories:[],teachers:[],equipment:['Any support','Pole'],focuses:[],kinds:[],levels:[],durations:[]});
});
test('choices appear when there are distinct playable alternatives, with duration limits covering real different subsets',()=>{
 const rows=[lesson(1,{duration:4,level:'Beginner',equipment:'Pole'}),lesson(2,{duration:13,level:'Advanced',equipment:'Mat',category:'Floor work',kind:'Warm-up',teacher:'Other',focus:'flow, ankle'}),lesson(3,{duration:20,level:'Beginner',focus:'flow'})];
 const out=compactCatalogFacets(rows,[{id:7,direction:'Legwork',lesson_ids:[1,2]}],'en');
 assert.deepEqual(out.categories,['Legwork','Floor work']);assert.deepEqual(out.kinds,['Element','Warm-up']);
 assert.deepEqual(out.levels,['Beginner','Advanced']);assert.deepEqual(out.focuses,['flow','ankle']);
 assert.deepEqual(out.durations,['4','13']);assert.equal(out.kinds.includes('Bundle'),false);
});
test('no useful options for only one playable lesson, whitespace metadata, or unknown duration',()=>{
 const row=lesson(1,{category:'  ',kind:'',teacher:' ',equipment:'',focus:' , ',level:null,duration:null});
 assert.deepEqual(compactCatalogFacets([row],[],'en'),{categories:[],teachers:[],equipment:[],focuses:[],kinds:[],levels:[],durations:[]});
});
test('bundle directions can use ready member records not sold individually',()=>{
 const ready=lesson(1),paused=lesson(2,{sale_paused:1});
 const out=compactCatalogFacets([ready],[{direction:'Floor work',lesson_ids:[2]}],'en',[ready,paused]);
 assert.deepEqual(out.categories,['Legwork','Floor work']);
});
