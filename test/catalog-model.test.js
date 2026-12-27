import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogProduct,bagStatus,lessonSearchFields,catalogTerms} from '../public/catalog-model.js';

test('all storefront cards require confirmed playback and preserve bundle eligibility',()=>{
 const item={id:2,title:'Test',price:1500};
 const bundle={...item,id:8,lesson_ids:[2]};
 const ctx={student:true,owns:()=>false,lessons:[item]};
 for(const ready of [undefined,false,1,'true',true]){
  item.playback_ready=ready;
  assert.equal(catalogProduct(item,ctx).unavailable,ready!==true);
  assert.equal(catalogProduct(bundle,{...ctx,bundle:true}).unavailable,ready!==true);
 }
 item.sale_paused=1;
 assert.equal(catalogProduct(bundle,{...ctx,bundle:true}).unavailable,false);
 assert.equal(catalogProduct(item,{...ctx,accessUnknown:true}).unknown,true);
 assert.equal(catalogProduct(item,{...ctx,owns:()=>true}).owned,true);
 const bag={cart:[],bundles:[bundle],bundleCart:[8]};
 assert.equal(bagStatus(bag,2,false),'included');
 assert.equal(bagStatus(bag,8,true),'direct');
 assert.equal(bagStatus(bag,9,true),'empty');
});
test('catalog search includes teachers, tags, program and translated equipment',()=>{
 const fields=lessonSearchFields({teacher:'Coach',equipment:'Pole',tags:'floor'},'Course');
 assert.equal(catalogTerms(fields,v=>v==='Pole'?'Barra':v),'floor Coach Pole Course Barra');
});
