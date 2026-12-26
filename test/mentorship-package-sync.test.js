import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const start=source.indexOf(' const sync=()=>{',source.indexOf('function bindStudentMentorship('));
const end=source.indexOf(' const requested=',start);
const register=source.indexOf(" form.addEventListener('change',",end);
const registerEnd=source.indexOf(' const snapshot=',register);
assert.ok(start>=0&&end>start&&register>end&&registerEnd>register);
const make=new Function('form','state','t',source.slice(start,end)+source.slice(register,registerEnd)+'return sync;');

function fixture(){
 const listeners=new Map(),writes={label:0,hidden:0};
 let hidden=false,label='Continue to payment';
 const fields={get hidden(){return hidden},set hidden(value){writes.hidden++;hidden=value}};
 const submit={get textContent(){return label},set textContent(value){writes.label++;label=value}};
 const form={elements:{package:{value:'Deep'}},querySelector(selector){return selector==='.mentor-deep-fields'?fields:submit},addEventListener(type,listener){listeners.set(type,listener)}};
 const state={mentorshipOffers:[{package:'Deep',published:true},{package:'Basic',published:false}]};
 const sync=make(form,state,en=>en);
 return {writes,fields,submit,form,state,sync,change:name=>listeners.get('change')({target:{name}})};
}
test('text input change during a submit gesture does not rerender the mentorship button or fields',()=>{
 const f=fixture();assert.deepEqual(f.writes,{label:0,hidden:0});
 for(const name of ['goals','video_url','experience','training_frequency','instagram','teaching'])f.change(name);
 assert.deepEqual(f.writes,{label:0,hidden:0});
 assert.equal(f.submit.textContent,'Continue to payment');assert.equal(f.fields.hidden,false);
});
test('package changes update the actual offer label and deep fields once, not on repeated sync',()=>{
 const f=fixture();f.form.elements.package.value='Basic';f.change('package');
 assert.equal(f.fields.hidden,true);assert.equal(f.submit.textContent,'Send review request');assert.deepEqual(f.writes,{label:1,hidden:1});
 f.change('package');f.sync();assert.deepEqual(f.writes,{label:1,hidden:1});
 f.form.elements.package.value='Deep';f.change('package');
 assert.equal(f.fields.hidden,false);assert.equal(f.submit.textContent,'Continue to payment');assert.deepEqual(f.writes,{label:2,hidden:2});
});
test('explicit sync updates a changed offer without changing unrelated fields',()=>{
 const f=fixture();f.state.mentorshipOffers[0].published=false;f.sync();
 assert.equal(f.submit.textContent,'Send review request');assert.deepEqual(f.writes,{label:1,hidden:0});
 f.sync();assert.deepEqual(f.writes,{label:1,hidden:0});
});
