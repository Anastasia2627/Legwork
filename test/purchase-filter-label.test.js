import {canResumePayment,orderDate} from '../public/commerce.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const start=source.indexOf('function studentDialogClose('),end=source.indexOf('function bindStudentPurchases(',start);
assert.ok(start>=0&&end>start);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function purchaseView(lang){
 const state={lang,lessons:[],bundles:[]};
 const stub=()=>{throw Error('unexpected payment or network call')};
 return new Function('orderDate','canResumePayment','state','esc','commerceReview','lessonArtwork','money','icon','schoolPublicLinks','paymentHistoryMarkup','orderSelectionMarkup',source.slice(start,end)+';return {purchaseState,studentPurchasesMarkup};')(
  orderDate,canResumePayment,state,esc,()=>null,()=>'',c=>'$'+(c/100).toFixed(2),()=>'',()=>[],stub,stub
 );
}
const orders=['cancelled','refunded','failed','approved','paid','pending','unknown'].map((status,index)=>({id:index+1,item_id:100+index,kind:'course',plan:'self',status,amount:1500,created_at:'2026-12-26'}));
test('the grouped purchase filter has a truthful native button label in EN, ES and UK',()=>{
 const expected={en:'Cancelled / refunded / failed / unknown status',es:'Cancelados / reembolsados / fallidos / estado desconocido',uk:'Скасовані / повернені / невдалі / невідомий статус'};
 for(const [lang,label] of Object.entries(expected)){
  const {studentPurchasesMarkup}=purchaseView(lang);
  const html=studentPurchasesMarkup({orders,mentorships:[]},new Map(),{groups:new Map(),purchased:[]},[],{enabled:false},true);
  const button=html.match(/<button type="button" data-no-action-icon data-purchase-tab="cancelled" aria-pressed="false" aria-label="([^"]+)"><span>([^<]+)<\/span> <small>(\d+)<\/small><\/button>/);
  const short=({en:'Other',es:'Otros',uk:'Інші'})[lang];
  assert.equal(button?.[1],short+' · '+label+' · 4');
  assert.equal(button?.[2],short);
  assert.equal(button?.[3],'4');
  assert.equal((html.match(/data-purchase-category="cancelled"/g)||[]).length,3);
  assert.equal((html.match(/data-purchase-category="paid"/g)||[]).length,2);
  assert.equal((html.match(/data-purchase-category="pending"/g)||[]).length,1);
  assert.equal((html.match(/data-purchase-category="other"/g)||[]).length,1);
 }
});

test('the existing category key and payment/cancellation guards remain unchanged',()=>{
 const {purchaseState}=purchaseView('en');
 const config={enabled:true};
 for(const [index,category] of ['cancelled','cancelled','cancelled','paid','paid','pending','other'].entries()){
  const o=orders[index],p=purchaseState(o,[],config,true);
  assert.equal(p.category,category);
  assert.equal(p.canPay,category==='pending');
  assert.equal(p.canCancel,category==='pending');
  assert.equal(p.canResume,false);
 }
 const pending=orders[5],active={status:'review_required',order_ids:[pending.id]};
 assert.equal(purchaseState(pending,[active],config,true).canPay,false);
 assert.equal(purchaseState(pending,[active],config,true).canCancel,false);
 assert.equal(purchaseState(pending,[],config,false).canPay,false);
 assert.equal(purchaseState(pending,[],config,false).canCancel,false);
});

test('purchase detail close and filtered empty use the shared student components without changing selectors',()=>{
 const {studentPurchasesMarkup}=purchaseView('en');
 const html=studentPurchasesMarkup({orders,mentorships:[]},new Map(),{groups:new Map(),purchased:[]},[],{enabled:false},true);
 assert.match(html,/<button type="button" class="student-explore-icon" data-purchase-close aria-label="Close" title="Close">/);
 assert.match(html,/<p class="purchase-empty description student-filter-empty" role="status" hidden>No purchases in this view\.<\/p>/);
 assert.match(html,/data-purchase-open="1"/);
});
