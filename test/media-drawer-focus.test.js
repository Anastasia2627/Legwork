import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const from=source.indexOf('function bindMediaDrawerFocus('),to=source.indexOf('async function adminMediaPanel()',from);
assert.ok(from>=0&&to>from);
const make=new Function('document',source.slice(from,to)+'return bindMediaDrawerFocus;');
function fixture(){
 const body={},document={body,activeElement:body};
 const node=()=>({listeners:{},isConnected:true,addEventListener(key,fn){this.listeners[key]=fn},focus(){document.activeElement=this},contains(el){return el===this}});
 const row=node(),form=node(),summary=node(),closeButton=node(),other=node(),credits=node(),submit={disabled:false};row.open=false;other.open=true;credits.open=true;form.querySelector=()=>submit;other.querySelector=()=>({disabled:false});credits.querySelector=()=>null;
 let current=true;
 make(document)({row,form,summary,closeButton,isCurrent:()=>current,otherRows:()=>[row,other,credits]});
 const open=(trusted=true)=>{summary.focus();summary.listeners.click({isTrusted:trusted});row.open=true};
 const escape=()=>{const calls=[];form.listeners.keydown({key:'Escape',preventDefault:()=>calls.push('prevent'),stopPropagation:()=>calls.push('stop')});return calls};
 return {row,form,summary,closeButton,other,credits,submit,document,open,escape,retire:()=>current=false,toggle:()=>row.listeners.toggle()};
}
test('user-opened media drawer focuses Close and explicit close or Escape returns summary focus without touching draft',()=>{
 const f=fixture();f.form.draft='fixture unsaved URL';f.open();f.toggle();assert.equal(f.document.activeElement,f.closeButton);assert.equal(f.other.open,false);
 f.closeButton.onclick();assert.equal(f.row.open,false);assert.equal(f.document.activeElement,f.summary);
 f.toggle();f.open();f.toggle();assert.deepEqual(f.escape(),['prevent','stop']);assert.equal(f.document.activeElement,f.summary);assert.equal(f.row.open,false);assert.equal(f.form.draft,'fixture unsaved URL');
});
test('pending or retired drawer ignores explicit Close and Escape',()=>{
 for(const block of [f=>f.submit.disabled=true,f=>f.retire()]){
  const f=fixture();f.open();f.toggle();block(f);assert.deepEqual(f.escape(),[]);f.closeButton.onclick();assert.equal(f.row.open,true);assert.equal(f.document.activeElement,f.closeButton);
 }
});
test('programmatic, stale or superseded open does not steal focus',()=>{
 for(const change of [f=>f.retire(),f=>f.document.activeElement=f.other]){
  const f=fixture();f.open();change(f);const focused=f.document.activeElement;f.toggle();assert.equal(f.document.activeElement,focused);
 }
 const f=fixture();f.open(false);f.toggle();assert.equal(f.document.activeElement,f.summary);
});

test('opening a sibling drawer does not touch nested credits or throw on an unrelated disclosure',()=>{
 assert.match(source,/otherRows:\(\)=>cards\.querySelectorAll\(':scope > \.media-admin-row\[open\]'\)/);
 const f=fixture();f.open();f.toggle();assert.equal(f.other.open,false);assert.equal(f.credits.open,true);assert.equal(f.document.activeElement,f.closeButton);
});
test('native summary click cannot close a pending drawer but works after save settles',()=>{
 const f=fixture();f.open();f.toggle();let prevented=false;
 const click=()=>{prevented=false;f.summary.listeners.click({isTrusted:true,preventDefault(){prevented=true}});if(!prevented)f.row.open=!f.row.open;f.toggle()};
 f.submit.disabled=true;click();assert.equal(prevented,true);assert.equal(f.row.open,true);
 f.submit.disabled=false;click();assert.equal(prevented,false);assert.equal(f.row.open,false);
});
