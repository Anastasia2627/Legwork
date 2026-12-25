import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/admin-school-tools.js',import.meta.url),'utf8');
function deferred(){
 let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject};
}
function control(kind,value='',disabled=false){
 return {kind,value,disabled,typeNormally(next){if(this.disabled)return false;this.value=next;return true}};
}
// Run the exact documents(kind) submit callback with disposable controls,
// synthetic delayed responses and no real API or legal document writes.
function fixture(faq=false){
 const docs=source.indexOf("async function documents(kind='all')");
 const start=source.indexOf("bind(editor.querySelector('form'),'submit',async e=>{",docs);
 const end=source.indexOf('\n   });',start)+6;
 assert.ok(docs>=0&&start>docs&&end>start);
 const question=control('input','Fixture question'),answer=control('textarea','Fixture answer');
 const text=control('textarea','Fixture legal draft'),select=control('select','fixture');
 const save=control('button'),preDisabled=control('button','',true);
 const controls=[...(faq?[question,answer]:[text]),select,save,preDisabled];
 const form={isConnected:true,querySelectorAll:selector=>controls.filter(c=>selector.split(',').includes(c.kind))};
 const rows={children:[{querySelector:selector=>selector==='[data-doc-q]'?question:answer}]};
 const editor={querySelector:()=>form},view={isConnected:true},state={documents:{previous:true}};
 const put=deferred(),readback=deferred(),requests=[],notices=[],confirms=[];
 let handler,redraw=0;
 const api=(path,method,payload)=>{requests.push({path,method,payload});return method==='PUT'?put.promise:readback.promise};
 const key=faq?'faq-home':'privacy',lang='en',data=new Map(),record={revision:2,has_published_version:true};
 const deps={editor,view,state,rows,faq,key,lang,data,record,api,
  t:en=>en,notice:value=>notices.push(value),askConfirmation:value=>{confirms.push(value);return true},
  FormData:class{get(name){assert.equal(name,'content');return text.value}},
  bind:(node,event,fn)=>{assert.equal(node,form);assert.equal(event,'submit');handler=fn},draw:()=>{redraw++}
 };
 const inspect=new Function(...Object.keys(deps),'let dirty=true,busy=false,chosenKey=key,chosenLang=lang;'+source.slice(start,end)+';return ()=>({dirty,busy})')(...Object.values(deps));
 const fire=(published=false)=>handler({currentTarget:form,submitter:{value:published?'publish':'draft'},preventDefault(){},stopPropagation(){}});
 return {controls,question,answer,text,select,save,preDisabled,form,view,state,put,readback,requests,notices,confirms,inspect,fire,redraw:()=>redraw};
}

test('legal draft freezes all enabled controls through PUT and readback, preserving original disabled state',async()=>{
 const f=fixture(),pending=f.fire();
 assert.equal(f.inspect().busy,true);
 assert.ok(f.controls.every(c=>c.disabled));
 assert.equal(f.text.typeNormally('new during PUT'),false);
 assert.equal(f.select.typeNormally('different'),false);
 await f.fire();assert.equal(f.requests.length,1);
 assert.deepEqual(f.requests[0],{path:'/admin/site-documents/privacy/en',method:'PUT',payload:{content:'Fixture legal draft',expected_revision:2,published:false,confirm_publish:false}});
 f.put.resolve({revision:3});await Promise.resolve();
 assert.equal(f.requests.length,2);assert.equal(f.text.typeNormally('new during readback'),false);
 f.readback.resolve({documents:{privacy:'Fixture published version'}});await pending;
 assert.equal(f.text.value,'Fixture legal draft');
 assert.equal(f.inspect().dirty,false);assert.equal(f.inspect().busy,false);
 assert.equal(f.preDisabled.disabled,true);
 assert.ok(f.controls.filter(c=>c!==f.preDisabled).every(c=>!c.disabled));
 assert.equal(f.redraw(),1);
});

test('FAQ write or readback failure retains text and dirty state, unlocks captured controls and reports no success',async()=>{
 for(const phase of ['put','readback']){
  const f=fixture(true),pending=f.fire(true);
  const failure=Error('synthetic failure');
  assert.ok(f.controls.every(c=>c.disabled));
  assert.equal(f.question.typeNormally('not saved'),false);
  assert.equal(f.answer.typeNormally('not saved'),false);
  assert.deepEqual(f.requests[0].payload,{content:[['Fixture question','Fixture answer']],expected_revision:2,published:true,confirm_publish:true});
  assert.equal(f.confirms.length,1);
  if(phase==='put')f.put.reject(failure);
  else{f.put.resolve({revision:3});await Promise.resolve();f.readback.reject(failure)}
  await assert.rejects(pending,/synthetic failure/);
  assert.equal(f.inspect().dirty,true);assert.equal(f.inspect().busy,false);
  assert.equal(f.question.value,'Fixture question');assert.equal(f.answer.value,'Fixture answer');
  assert.equal(f.preDisabled.disabled,true);
  assert.ok(f.controls.filter(c=>c!==f.preDisabled).every(c=>!c.disabled));
  assert.equal(f.redraw(),0);assert.deepEqual(f.notices,[]);
 }
});

test('successful response after editor detaches does not redraw or update unrelated view',async()=>{
 const f=fixture(),pending=f.fire();
 f.form.isConnected=false;f.view.isConnected=false;
 f.put.resolve({revision:3});await Promise.resolve();
 f.readback.resolve({documents:{privacy:'Fixture data'}});await pending;
 assert.equal(f.redraw(),0);assert.deepEqual(f.notices,[]);assert.deepEqual(f.state.documents,{previous:true});
 assert.equal(f.inspect().busy,false);
 assert.equal(f.preDisabled.disabled,true);
 assert.ok(f.controls.filter(c=>c!==f.preDisabled).every(c=>!c.disabled));
});

test('detached PUT or readback rejection is silent, attached rejection still reaches the caller error notice',async()=>{
 for(const detached of [true,false])for(const phase of ['put','readback']){
  const f=fixture(),pending=f.fire().catch(error=>f.notices.push(error.message));
  if(detached){f.form.isConnected=false;f.view.isConnected=false}
  const error=Error('synthetic stale-or-current failure');
  if(phase==='put')f.put.reject(error);
  else{f.put.resolve({revision:3});await Promise.resolve();f.readback.reject(error)}
  await pending;
  assert.deepEqual(f.notices,detached?[]:['synthetic stale-or-current failure']);
  assert.deepEqual(f.state.documents,{previous:true});assert.equal(f.redraw(),0);
  assert.equal(f.inspect().dirty,true);assert.equal(f.inspect().busy,false);
  assert.equal(f.preDisabled.disabled,true);
  assert.ok(f.controls.filter(c=>c!==f.preDisabled).every(c=>!c.disabled));
 }
});
