import test from 'node:test';
import assert from 'node:assert/strict';
import {storefrontItems,publicCurriculum,catalogProduct,bagStatus,lessonSearchFields,catalogTerms} from '../public/catalog-model.js';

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


test('Discovery keeps complete bundles including a paused standalone lesson and leaves source data intact',()=>{
 const ready={id:1,playback_ready:true,price:500};
 const paused={...ready,id:2,sale_paused:1};
 const empty={...ready,id:3,free:true,playback_ready:false};
 const unknown={id:4,price:0,free:true};
 const invalid={...ready,id:5,price:null};
 const preview={...ready,id:6,price:null,free:true};
 const valid={id:30,lesson_ids:[1,2],price:550};
 const lessons=Object.freeze([ready,paused,empty,unknown,invalid,preview]);
 const bundles=[valid,...[[1,3],[4],[],[1,99]].map(lesson_ids=>({...valid,lesson_ids}))];
 assert.deepEqual(storefrontItems(lessons,bundles),{lessons:[ready,preview],bundles:[valid]});
 assert.deepEqual(storefrontItems(lessons,[],item=>item===invalid).lessons,[ready,invalid,preview]);
 assert.equal(lessons.length,6);
});

test('A free video linked to a full lesson stays available separately and never inflates the program count',()=>{
 const intro={id:1,free:true,playback_ready:false};
 const sample={id:8,free:true,playback_ready:true};
 const original={id:18,playback_ready:true,free_demo_id:8,sale_paused:1};
 assert.deepEqual(publicCurriculum([intro,sample,original]),[original]);
 assert.deepEqual(publicCurriculum([{...intro,playback_ready:true},sample]),[{...intro,playback_ready:true},sample]);
});
