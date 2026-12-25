import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const clip='https://example.test/result.mp4',poster='https://example.test/poster.jpg';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function promo(media){
 const start=app.indexOf('const publicPromo='),end=app.indexOf('const approvedMediaKeys=',start);
 assert.ok(start>=0&&end>start);
 return new Function('state','mediaPicture','constrainedMedia','matchMedia','esc','t',app.slice(start,end)+'\nreturn publicPromo;')(
  {media},()=>'<img data-approved-still>',()=>false,()=>({matches:false}),esc,en=>en
 );
}
function sync(){
 const start=app.indexOf('function syncCurriculumPreviews('),end=app.indexOf('function layout(',start);
 assert.ok(start>=0&&end>start);
 return new Function(app.slice(start,end)+'\nreturn syncCurriculumPreviews;')();
}
function fakeVideo(kind,details){
 const key=kind==='outcome'?'outcomePreview':'curriculumPreview';
 const marker=kind==='outcome'?'data-outcome-preview-src':'data-curriculum-preview-src';
 const attrs=new Map([[marker,clip]]),operations=[];
 return {attrs,operations,dataset:{[key+'Src']:clip,[key+'Poster']:poster},isConnected:true,
  closest:selector=>details[selector]||null,
  hasAttribute:name=>attrs.has(name),
  setAttribute:(name,value)=>{attrs.set(name,value);operations.push(['set',name,value])},
  removeAttribute:name=>{attrs.delete(name);operations.push(['remove',name])},
  pause:()=>operations.push(['pause']),load:()=>operations.push(['load']),
  play:()=>{throw Error('unexpected autoplay')}
 };
}

test('only the result promo defers real source and poster while preserving owner label and static fallback',()=>{
 const render=promo({course_result_video:{type:'video',url:clip,alt:'Owner & clip'},course_preview:{type:'image',url:poster},course_hero_video:{type:'video',url:clip,alt:'Hero'}});
 const result=render('course_result_video','course_preview','course-result-promo','');
 assert.match(result,/class="course-result-promo public-promo"/);
 assert.match(result,/controls playsinline aria-label="Owner &amp; clip"/);
 assert.match(result,/preload="none"/);
 assert.match(result,/data-outcome-preview-src="https:\/\/example.test\/result.mp4"/);
 assert.match(result,/data-outcome-preview-poster="https:\/\/example.test\/poster.jpg"/);
 assert.doesNotMatch(result,/\s(?:src|poster)="|<source|autoplay/);
 const hero=render('course_hero_video','course_preview','course-photo','');
 assert.match(hero,/<source src="https:\/\/example.test\/result.mp4">/);
 assert.match(hero,/\sposter="https:\/\/example.test\/poster.jpg"/);
 assert.doesNotMatch(hero,/data-outcome-preview/);
 assert.equal(promo({course_result_video:{type:'image',url:clip}})('course_result_video','course_preview','course-result-promo',''),'<img data-approved-still>');
});

test('closed result has no source, explicit opening sets it, close and navigation dispose pause and detach',()=>{
 const details={open:false},video=fakeVideo('outcome',{'.lab-outcome-details':details});
 const root={querySelectorAll:selector=>{assert.ok(selector.includes('[data-outcome-preview-src]'));return [video]}};
 const update=sync();
 update(root);assert.deepEqual(video.operations,[]);assert.equal(video.attrs.has('src'),false);
 details.open=true;update(root);
 assert.deepEqual(video.operations,[['set','src',clip],['set','poster',poster]]);
 update(root);assert.equal(video.operations.length,2);
 details.open=false;update(root);
 assert.deepEqual(video.operations.slice(2),[['pause'],['remove','src'],['remove','poster'],['load']]);
 assert.equal(video.attrs.has('src'),false);assert.equal(video.attrs.has('poster'),false);
 details.open=true;update(root);update(root,true);
 assert.equal(video.attrs.has('src'),false);assert.equal(video.attrs.has('poster'),false);
 assert.deepEqual(video.operations.slice(-4),[['pause'],['remove','src'],['remove','poster'],['load']]);
});

test('curriculum preview still requires both nested details to be open and detached result cannot activate',()=>{
 const lesson={open:true},group={open:false},curriculum=fakeVideo('curriculum',{'.course-curriculum-lesson':lesson,'.course-curriculum-group':group});
 const detached=fakeVideo('outcome',{'.lab-outcome-details':{open:true}});detached.isConnected=false;
 const root={querySelectorAll:()=>[curriculum,detached]},update=sync();
 update(root);assert.deepEqual(curriculum.operations,[]);assert.deepEqual(detached.operations,[]);
 group.open=true;update(root);assert.equal(curriculum.attrs.get('src'),clip);
 lesson.open=false;update(root);assert.equal(curriculum.attrs.has('src'),false);
 assert.deepEqual(detached.operations,[]);
});

test('result toggle listens on the existing capture lifecycle and layout disposes before replacing markup',()=>{
 const line=app.split('\n').find(line=>line.startsWith("document.addEventListener('toggle'")&&line.includes('syncCurriculumPreviews'));
 assert.ok(line);
 let handler,targets=[];
 new Function('document','syncCurriculumPreviews',line)({addEventListener:(name,callback,capture)=>{assert.equal(name,'toggle');assert.equal(capture,true);handler=callback}},target=>targets.push(target));
 const details={isConnected:true,matches:selector=>selector==='.lab-outcome-details'};
 handler({target:details});assert.deepEqual(targets,[details]);
 details.isConnected=false;handler({target:details});assert.deepEqual(targets,[details]);
 const layout=app.slice(app.indexOf('function layout('),app.indexOf('function scrollPublicSection('));
 assert.ok(layout.indexOf('syncCurriculumPreviews(app,true)')>=0&&layout.indexOf('syncCurriculumPreviews(app,true)')<layout.indexOf('app.innerHTML='));
});

function recoveryFixture(kind='outcome'){
 const details={open:false},video=fakeVideo(kind,{'.lab-outcome-details':details});
 const handlers={},feedbacks=[];
 function node(tag){
  const children=[],events={};
  return {tag,children,events,removed:false,setAttribute(){},append(...nodes){children.push(...nodes)},
   contains:child=>children.includes(child),remove(){this.removed=true},
   addEventListener:(name,fn)=>{events[name]=fn}};
 }
 const baseLoad=video.load;video.load=()=>{baseLoad();video.error=null};
 video.controls=true;video.error=null;video.querySelector=()=>null;
 video.addEventListener=(name,fn)=>{handlers[name]=fn};
 video.after=element=>feedbacks.push(element);
 video.play=()=>{video.operations.push(['play']);return Promise.resolve()};
 const root={querySelectorAll:()=>[video]};
 const start=app.indexOf('function setupPromoRecovery()'),end=app.indexOf('let backgroundVideoObserver',start);
 assert.ok(start>=0&&end>start);
 new Function('app','document','t',app.slice(start,end)+'\nsetupPromoRecovery();')(root,{createElement:node},en=>en);
 return {video,details,root,handlers,feedbacks,active:()=>feedbacks.filter(f=>!f.removed)};
}

test('result recovery feedback and stale retry are cleared on close/reopen; a fresh failure can still retry',()=>{
 const {video,details,root,handlers,active}=recoveryFixture();
 const update=sync();
 details.open=true;update(root);
 video.error={code:4};handlers.error();
 assert.equal(active().length,1);
 const oldRetry=active()[0].children[1];
 details.open=false;update(root);
 assert.equal(active().length,0);
 assert.equal(video.attrs.has('src'),false);
 handlers.error();assert.equal(active().length,0);
 details.open=true;update(root);
 assert.equal(active().length,0);
 const before=video.operations.length;
 handlers.error(); // A queued old notification with no current MediaError.
 assert.equal(active().length,0);
 oldRetry.events.click();assert.equal(video.operations.length,before);
 video.error={code:4};handlers.error();
 assert.equal(active().length,1);
 const newRetry=active()[0].children[1];
 newRetry.events.click();assert.equal(active().length,0);
 assert.deepEqual(video.operations.slice(-2),[['load'],['play']]);
});

test('ordinary public promo recovery still accepts its existing source failure and explicit retry',()=>{
 const {video,handlers,active}=recoveryFixture('curriculum');
 handlers.error(); // Existing non-outcome source errors may precede video.error.
 assert.equal(active().length,1);
 active()[0].children[1].events.click();
 assert.deepEqual(video.operations.slice(-2),[['load'],['play']]);
});
