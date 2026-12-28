import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {usageMetrics} from '../public/ux-metrics.js';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const key='legwork_ux_metrics_consent_v1';
function storage(){
 const values=new Map();
 return {getItem:name=>values.get(name)??null,setItem:(name,value)=>values.set(name,String(value))};
}
const flush=async()=>{await Promise.resolve();await Promise.resolve()};
function preferenceView(ux,state,confirm,trackRoute){
 const start=source.indexOf('function syncUsagePreference()'),end=source.indexOf('function trackRoute()',start);
 assert.ok(start>=0&&end>start);
 const buttons=[];
 const create=()=>({dataset:{},textContent:'',onclick:null});
 const footer={querySelector:()=>buttons.find(b=>b.footer),append:button=>{button.footer=true;buttons.push(button)}};
 const document={querySelector:selector=>selector==='.site-footer'?footer:null,querySelectorAll:selector=>selector==='[data-ux-consent]'?buttons:[],createElement:create};
 const sync=new Function('document','window','state','ux','trackRoute',source.slice(start,end)+';return syncUsagePreference')(document,{confirm},state,ux,trackRoute);
 return {sync,buttons,addProfile:()=>{const button=create();buttons.push(button);return button}};
}

test('public opt-in and student profile off share one persisted preference and synchronize labels',async()=>{
 const local=storage(),session=storage(),sent=[];
 const ux=usageMetrics({storage:local,session,send:payload=>sent.push(payload)});
 const state={lang:'en'};let confirmations=0,approved=false;
 const view=preferenceView(ux,state,()=>{confirmations++;return approved},()=>ux.track('landing'));
 view.sync();
 assert.equal(ux.allowed(),false);
 assert.match(view.buttons[0].textContent,/^Allow anonymous statistics$/);
 view.buttons[0].onclick();assert.equal(local.getItem(key),null);assert.equal(confirmations,1);
 approved=true;view.buttons[0].onclick();assert.equal(local.getItem(key),'yes');
 await flush();assert.deepEqual(sent,[{event:'landing',consent:true}]);
 const profile=view.addProfile();view.sync();
 assert.equal(profile.textContent,view.buttons[0].textContent);
 assert.match(profile.textContent,/^Turn off anonymous statistics$/);
 assert.equal(ux.track('study'),true);
 profile.onclick();assert.equal(local.getItem(key),'no');assert.equal(ux.allowed(),false);
 assert.equal(confirmations,2,'opt-out never requires confirmation');
 assert.equal(view.buttons[0].textContent,profile.textContent);
 assert.match(profile.textContent,/^Allow anonymous statistics$/);
 await flush();
 assert.deepEqual(sent,[{event:'landing',consent:true}],'queued study event never sent after opt-out');
 assert.equal(ux.track('course'),false);
 assert.equal(usageMetrics({storage:local,session,send:()=>{throw Error('unexpected send')}}).allowed(),false);
 for(const [lang,expected] of [['es','Permitir estadísticas anónimas'],['uk','Дозволити анонімну статистику']]){
  state.lang=lang;view.sync();assert.ok(profile.textContent.includes(expected));assert.equal(profile.textContent,view.buttons[0].textContent);
 }
});

test('revoking consent cancels a queued send even when consent is granted again before the microtask',async()=>{
 const local=storage(),session=storage(),sent=[];
 const ux=usageMetrics({storage:local,session,send:payload=>sent.push(payload)});
 ux.set(true);assert.equal(ux.track('catalog'),true);
 ux.set(false);ux.set(true);
 await flush();assert.deepEqual(sent,[]);
 assert.equal(ux.track('catalog'),false,'existing session deduplication is preserved');
 assert.equal(ux.track('course'),true);
 await flush();assert.deepEqual(sent,[{event:'course',consent:true}]);
});

test('student profile exposes a native optional preference control and excludes admin preview',()=>{
 assert.match(source,/state\.user\.role==='student'\?setting\(loc\('Usage analytics','Estadísticas de uso','Аналітика використання'\)/);
 assert.match(source,/<button type="button" class="btn btn-outline btn-small" data-ux-consent="1">/);
});
