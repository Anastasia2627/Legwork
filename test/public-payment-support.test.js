import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderPaymentStatus,paymentHistoryMarkup} from '../public/checkout.js';
import {publicRouteKeys,isPublicCourseRoute} from '../public/ux-routing.js';

const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Evaluate only the existing resolver and policy renderer, not the app bootstrap.
// This uses the real source implementation and synthetic public document/media data.
function schoolContext(state){
 const start=app.indexOf('const availablePolicy='),end=app.indexOf('function publicClip(',start);
 assert.ok(start>=0&&end>start);
 let markup='';
 const t=(en,es)=>state.lang==='es'?es:en;
 const editorialLang=()=>state.lang==='es'?'es':'en';
 const result=new Function('state','t','esc','editorialLang','layout',app.slice(start,end)+';return {schoolPublicLinks,policyPage};')(state,t,esc,editorialLang,value=>markup=value);
 return {...result,markup:()=>markup};
}
function withDocument(lang,run){
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{documentElement:{lang}}});
 return Promise.resolve().then(run).finally(()=>{if(previous)Object.defineProperty(globalThis,'document',previous);else delete globalThis.document});
}
const approved={lang:'en',documents:{refunds:{en:'Published refund terms'},privacy:{en:'Published privacy'}},media:{
 school_contact:{type:'link',url:'https://example.test/contact?a=1&b=2'},
 school_terms:{type:'link',url:'https://example.test/terms'},
 school_privacy:{type:'link',url:'https://example.test/privacy'},
 school_instagram:{type:'link',url:'https://example.test/social'}
}};
const missing={lang:'en',documents:{refunds:{en:' '},privacy:{es:'Solo español'}},media:{
 school_contact:{type:'link',url:'http://example.test/contact'},
 school_refunds:{type:'link',url:'https://user:pass@example.test/refunds'},
 school_terms:{type:'image',url:'https://example.test/terms'}
}};

test('related policy navigation uses validated entries, excluding current policy',()=>{
 const ctx=schoolContext(approved);ctx.policyPage('privacy');
 const html=ctx.markup();
 assert.match(html,/href="#\/policy\/refunds">Refund policy<\/a>/);
 assert.match(html,/href="https:\/\/example.test\/terms" target="_blank" rel="noopener noreferrer"/);
 assert.doesNotMatch(html,/href="#\/policy\/privacy"|example.test\/contact|example.test\/social|example.test\/privacy/);
 const empty=schoolContext(missing);empty.policyPage('privacy');
 assert.doesNotMatch(empty.markup(),/class="policy-related"|example.test/);
 assert.match(empty.markup(),/not available in the current language/);
});

test('direct policy route requests the existing public media for validated external links',()=>{
 const line=app.match(/^const routePublicKeys=.*$/m)?.[0];
 assert.ok(line);
 const state={cart:[],bundleCart:[]};
 const routeKeys=new Function('publicRouteKeys','state','purchaseReturnValid','loginDestination','isPublicCourseRoute','confirmedAnonymous','knownEmptyCourseBag',line+';return routePublicKeys')(publicRouteKeys,state,()=>false,null,isPublicCourseRoute,false,()=>true);
 assert.deepEqual(routeKeys('policy/privacy'),['courses','content','media']);
 assert.deepEqual(routeKeys('verify-certificate/ABC'),['courses','content']);
 assert.deepEqual(routeKeys('lesson/42'),['courses','lessons','content','media']);
});

test('review and pending status provide only approved contact/refund links; missing contact is honest',async()=>{
 await withDocument('en',async()=>{
  for(const status of ['review_required','pending','declined']){
   let markup='',requests=[];
   await renderPaymentStatus(42,{api:async path=>{requests.push(path);return {payment:{id:42,status,usd_cents:1500,uah_kopecks:60000,currency:'USD',provider:'Stripe'}}},layout:value=>markup=value,notice:()=>{},schoolLinks:schoolContext(approved).schoolPublicLinks,polls:0});
   assert.deepEqual(requests,['/payments/status/42']);
   assert.doesNotMatch(markup,/example.test\/social|example.test\/terms|example.test\/privacy/);
   if(status==='declined')assert.doesNotMatch(markup,/example.test\/contact|#\/policy\/refunds|No school contact link/);
   else{
    assert.match(markup,/href="https:\/\/example.test\/contact\?a=1&amp;b=2" target="_blank" rel="noopener noreferrer"/);
    assert.match(markup,/href="#\/policy\/refunds">Refund policy<\/a>/);
    assert.match(markup,/Do not (?:pay again|submit another payment)/);
    assert.match(markup,/data-payment-refresh="42"/);
   }
  }
  let markup='';
  await renderPaymentStatus(42,{api:async()=>({payment:{id:42,status:'review_required',usd_cents:1500,uah_kopecks:60000,currency:'USD',provider:'Stripe'}}),layout:value=>markup=value,notice:()=>{},schoolLinks:schoolContext(missing).schoolPublicLinks,polls:0});
  assert.match(markup,/No school contact link is currently available here. Do not make a second payment/);
  assert.doesNotMatch(markup,/example.test|#\/policy\/refunds|mailto:/);
 });
});

test('attempt history keeps resume rules and adds only validated help near unresolved guidance',async()=>{
 await withDocument('en',()=>{
  const epoch=Date.now()/1000;
  const row=(status,order_epoch)=>({id:7,status,order_epoch,provider:'stripe',usd_cents:1500});
  const links=schoolContext(approved).schoolPublicLinks();
  for(const attempt of [row('review_required',epoch),row('pending',epoch-90000),row('pending',epoch)]){
   const html=paymentHistoryMarkup([attempt],{enabled:true},links);
   assert.match(html,/example.test\/contact\?a=1&amp;b=2/);
   assert.match(html,/#\/policy\/refunds/);
   if(attempt.status==='pending'&&epoch-attempt.order_epoch<79200)assert.match(html,/data-resume-payment="7"/);
   else assert.doesNotMatch(html,/data-resume-payment/);
  }
  const external=schoolContext({lang:'en',documents:{},media:{school_refunds:{type:'link',url:'https://example.test/refund'}}}).schoolPublicLinks();
  const html=paymentHistoryMarkup([row('review_required',epoch)],{},external);
  assert.match(html,/href="https:\/\/example.test\/refund" target="_blank" rel="noopener noreferrer"/);
  assert.match(html,/No school contact link/);
  assert.doesNotMatch(html,/mailto:|#\/policy\/refunds|data-resume-payment/);
  assert.doesNotMatch(paymentHistoryMarkup([row('approved',epoch)],{},links),/example.test\/contact|#\/policy\/refunds/);
 });
});

test('cancelled payment attempts display localized terminal status without resume or payment guidance',async()=>{
 for(const [lang,label] of [['en','Cancelled'],['es','Cancelado'],['uk','Скасовано']]){
  await withDocument(lang,()=>{
   const html=paymentHistoryMarkup([{id:8,status:'cancelled',order_epoch:Date.now()/1000,provider:'stripe',usd_cents:1500}],{enabled:true},schoolContext(approved).schoolPublicLinks());
   assert.match(html,new RegExp('15\\.00 USD · '+label+'</p>'));
   assert.match(html,/href="#\/payment\/8"/);
   assert.doesNotMatch(html,/data-resume-payment|example.test\/contact|#\/policy\/refunds|No school contact link/);
  });
 }
});
