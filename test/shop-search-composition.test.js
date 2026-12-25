import test from 'node:test';
import assert from 'node:assert/strict';
import {bindShopSearchComposition} from '../public/shop-search-composition.js';

function setup(){
 const listeners=new Map(),calls=[];
 const root={addEventListener:(name,handler)=>{
  assert.equal(listeners.has(name),false,'one binding per event');
  listeners.set(name,handler);
 }};
 bindShopSearchComposition(root,{
  cancelPending:()=>calls.push(['cancel']),
  applySearch:(...args)=>calls.push(['apply',...args])
 });
 const target={id:'shopSearch',value:'пошук',selectionStart:3,dispatchEvent:event=>{
  calls.push(['dispatch',event.type,event.bubbles]);
 }};
 const fire=(type,extra={})=>{
  const event={target,preventDefault:()=>calls.push(['prevent']),...extra};
  listeners.get(type)?.(event);
 };
 return {target,fire,calls};
}

test('normal Enter keeps immediate apply, caret and debounce cancellation',()=>{
 const {fire,calls}=setup();
 fire('keydown',{key:'Enter',isComposing:false});
 assert.deepEqual(calls,[['prevent'],['cancel'],['apply','пошук',true,3]]);
});

test('IME start cancels pending debounce and composing Enter does not submit',()=>{
 const {fire,calls}=setup();
 fire('compositionstart');
 fire('keydown',{key:'Enter',isComposing:true});
 assert.deepEqual(calls,[['cancel']]);
 fire('compositionend');
 assert.deepEqual(calls,[['cancel'],['dispatch','input',true]]);
});

test('ordinary Enter after composition applies once; unrelated controls are untouched',()=>{
 const {target,fire,calls}=setup();
 fire('compositionstart',{target:{id:'elsewhere'}});
 fire('compositionend',{target:{id:'elsewhere'}});
 fire('keydown',{target:{id:'elsewhere'},key:'Enter'});
 fire('keydown',{key:'ArrowDown'});
 assert.deepEqual(calls,[]);
 fire('compositionstart');
 fire('keydown',{key:'Enter',isComposing:true});
 fire('compositionend');
 target.value='結果';target.selectionStart=2;
 fire('keydown',{key:'Enter',isComposing:false});
 assert.deepEqual(calls,[['cancel'],['dispatch','input',true],['prevent'],['cancel'],['apply','結果',true,2]]);
});
