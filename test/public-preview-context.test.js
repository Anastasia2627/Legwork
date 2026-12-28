import {orderedCourseLessons} from '../public/catalog-navigation.js';
import {storefrontItems,publicCurriculum,catalogProduct,lessonPresentation} from '../public/catalog-model.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const clip='https://example.test/class-teaser.mp4';
const copy={
 en:['Preview available','Class preview · full lesson requires access'],
 es:['Vista previa disponible','Vista previa de la clase · la clase completa requiere acceso'],
 uk:['Доступне прев’ю','Прев’ю уроку · для повного уроку потрібен доступ']
};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pick=(lang,en,es,uk)=>lang==='uk'?uk:lang==='es'?es:en;
function snippet(start,end){
 const a=app.indexOf(start),b=app.indexOf(end,a+1);assert.ok(a>=0&&b>a);return app.slice(a,b);
}
// Execute the actual public renderers and entitlement/clip predicates with
// only synthetic catalog data. Rendering cannot access any network or media.
function render({lang='en',mode='guest',changes={},bundle=false}={}){
 const item={id:1,course_id:10,title:'Fixture lesson',free:0,price:1500,playback_ready:true,sale_paused:0,level:'Beginner',duration:12,public_preview_url:clip,...changes};
 const user=mode==='guest'?null:{role:mode==='admin'?'admin':'student'};
 let catalogAccess=null;
 if(['verified','course-owned','lesson-owned'].includes(mode))catalogAccess={user,courses:new Set(mode==='course-owned'?[10]:[]),lessons:new Set(mode==='lesson-owned'?[1]:[])};
 if(mode==='unknown')catalogAccess={user,status:'unknown'};
 if(mode==='stale')catalogAccess={user:{role:'student'},courses:new Set(),lessons:new Set()};
 const state={lang,user,catalogAccess,courses:[{id:10,slug:'legwork-lab',title:'Fixture course'}],lessons:[item],bundles:[]};
 let markup='';
 const deps={orderedCourseLessons,storefrontItems,publicCurriculum,catalogProduct,lessonPresentation,state,esc,t:(en,es)=>lang==='es'?es:en,publicLoc:(en,es,uk)=>esc(pick(lang,en,es,uk)),explicitCopy:pick,
  stripFreeDemoSuffix:title=>title,lessonArtwork:()=>'',lazyPublicLessonArtwork:()=>'',bundleArtwork:()=>'<span>Bundle</span>',
  durationLabel:n=>n+' min',translateText:value=>value,money:n=>'$'+n/100,icon:()=>'',courseRoute:()=> 'course',savedButton:()=> '',
  catalogAccessLabel:()=> 'Access not verified',catalogAccessNotice:()=>'<p>Access not verified</p>',getId:()=>1,
  publicState:title=>'<p>'+title+'</p>',btn:()=>'',layout:value=>markup=value,practice:()=>({visit(){}}),approvedPrerequisites:()=>[],catalogBackLink:()=>'<a href="#/shop">Classes</a>'
 };
 const declarations=[
  snippet('function publicClip(','function previewBadge('),
  snippet('function catalogOwned(','const catalogAccessLabel='),
  snippet('function publicLessonMetadata(','function lessonCard('),
  snippet('function productView(','function shop('),
  snippet('function lessonDetailMetadata(','// Keep a guest')
 ].join('\n');
 const {publicCatalogCard,lessonLanding}=new Function(...Object.keys(deps),declarations+'\nreturn {publicCatalogCard,lessonLanding}')( ...Object.values(deps));
 const card=publicCatalogCard(bundle?{...item,id:5,lesson_ids:[1]}:item,bundle);
 lessonLanding('lesson/1');return {card,detail:markup};
}

test('valid paid preview is labeled for a guest or verified unowned student in all supported languages',()=>{
 for(const [lang,[badge,caption]] of Object.entries(copy))for(const mode of ['guest','verified']){
  const {card,detail}=render({lang,mode});
  assert.ok(card.includes(badge));assert.ok(detail.includes(caption));
  assert.match(card,/data-cart="1"/);
  assert.match(detail,/data-catalog-purchase="lesson:1"/);
  assert.doesNotMatch(card,/example.test\/class-teaser|<video/);
  assert.equal((detail.match(/src="https:\/\/example.test\/class-teaser.mp4"/g)||[]).length,1);
 }
});

test('unknown, missing, stale, owned or admin access never presents the unowned preview claim',()=>{
 for(const mode of ['unknown','missing','stale','course-owned','lesson-owned','admin']){
  const {card,detail}=render({mode});
  assert.doesNotMatch(card,/Preview available/);assert.doesNotMatch(detail,/full lesson requires access/);
  assert.match(detail,/<p class="lesson-landing-note">Preview<\/p>/);
  if(mode==='unknown'){assert.match(card,/Access not verified/);assert.doesNotMatch(card,/data-cart=/);assert.doesNotMatch(detail,/data-catalog-purchase=/)}
  if(mode.endsWith('owned'))assert.match(detail,/href="#\/study\/1"/);
 }
});

test('invalid, absent, free, unavailable, paused or nonpaid preview claims are suppressed',()=>{
 const variants=[
  {public_preview_url:''},{public_preview_url:'http://example.test/a.mp4'},
  {public_preview_url:'https://user:pass@example.test/a.mp4'},
  {public_preview_url:'https://example.test:8443/a.mp4'},
  {public_preview_url:'https://example.test/a.mp4#fragment'},
  {public_preview_url:'https://example.test/a.html'},
  {free:1,price:0},{playback_ready:false},{playback_ready:undefined},
  {sale_paused:1},{price:0},{price:'1500'}
 ];
 for(const changes of variants){
  const {card,detail}=render({changes});
  assert.doesNotMatch(card,/Preview available/);assert.doesNotMatch(detail,/full lesson requires access/);
 }
 const free=render({changes:{free:1,price:0}});
 assert.match(free.detail,/Free account. No payment required./);
 assert.match(free.detail,/<p class="lesson-landing-note">Preview<\/p>/);
 const missing=render({changes:{price:'1500'}});
 assert.doesNotMatch(missing.detail,/data-catalog-purchase=/);
 assert.match(missing.detail,/Price not available yet/);
 const noCover=render({changes:{public_preview_url:'',duration:0}});
 assert.match(noCover.detail,/class="lesson-detail-media has-placeholder"/);
 assert.match(noCover.detail,/class="lesson-landing-placeholder" aria-hidden="true"/);
 assert.doesNotMatch(noCover.detail,/No public preview|lesson-landing-play|lesson-landing-locked|<video/);
 const bundled=render({bundle:true});
 assert.doesNotMatch(bundled.card,/Preview available/);
 assert.match(bundled.card,/data-cart-bundle="5"/);
});
