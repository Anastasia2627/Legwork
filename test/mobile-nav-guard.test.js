import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
function section(first,last){
 const start=source.indexOf(first),end=source.indexOf(last,start);
 assert.ok(start>=0&&end>start,'mobile navigation source changed; update fixture boundary');
 return source.slice(start,end);
}
function fixture(withNav=true){
 const handlers=new Map(),queries=[],nodes=new Map(),outside={closest:()=>null};
 const classes=()=>{const values=new Set();return {contains:c=>values.has(c),toggle:(c,on)=>on?values.add(c):values.delete(c),remove:c=>values.delete(c)}};
 const nav={classList:classes(),contains:()=>false,nextElementSibling:null};
 const attrs=new Map();let focused=0;
 const actions={before:el=>{el.nextElementSibling=actions}};
 const toggle={parentElement:{querySelector:()=>actions},nextElementSibling:null,after:el=>{toggle.nextElementSibling=el},setAttribute:(key,value)=>attrs.set(key,value),focus:()=>focused++};
 if(withNav){nodes.set('#nav',nav);nodes.set('#menuBtn',toggle)}
 for(const id of ['#cartBtn','#closeCart','#shade','#cartDrawer'])nodes.set(id,{classList:classes()});
 const select=key=>nodes.get(key)||null;
 const context={$:select,t:en=>en,document:{querySelector:select,addEventListener:(name,fn)=>handlers.set(name,fn)},
  matchMedia:()=>{const q={matches:true,addEventListener:(name,fn)=>q.change=fn};queries.push(q);return q}};
 runInNewContext(section('function setMobileMenu(','function cartOwnership(')+'\n'+section("document.addEventListener('click',e=>{if($('#nav')","const languageLoadError="),context);
 return {context,handlers,queries,nodes,nav,toggle,attrs,outside,focused:()=>focused};
}

test('mobile public navigation global events tolerate absent header controls in a workspace',()=>{
 const f=fixture();
 f.nodes.delete('#nav');f.nodes.delete('#menuBtn');
 assert.doesNotThrow(()=>f.handlers.get('click')({target:f.outside}));
 assert.doesNotThrow(()=>f.handlers.get('focusin')({target:f.outside}));
 assert.doesNotThrow(()=>f.handlers.get('keydown')({key:'Escape'}));
 assert.doesNotThrow(()=>f.queries[0].change());
 assert.doesNotThrow(()=>f.context.setMobileMenu(false));
 assert.doesNotThrow(()=>fixture(false));
});

test('existing public controls still open, close, focus and reorder normally',()=>{
 const f=fixture();
 assert.equal(f.toggle.nextElementSibling,f.nav);
 f.context.setMobileMenu(true);assert.equal(f.nav.classList.contains('open'),true);assert.equal(f.attrs.get('aria-expanded'),'true');
 f.handlers.get('focusin')({target:f.outside});assert.equal(f.nav.classList.contains('open'),false);
 f.context.setMobileMenu(true);f.handlers.get('click')({target:f.outside});assert.equal(f.attrs.get('aria-expanded'),'false');
 f.context.setMobileMenu(true);f.handlers.get('keydown')({key:'Escape'});assert.equal(f.nav.classList.contains('open'),false);assert.equal(f.focused(),1);
 f.context.setMobileMenu(true);f.queries[0].matches=false;f.queries[0].change();assert.equal(f.attrs.get('aria-expanded'),'false');assert.ok(f.nav.nextElementSibling);
});
