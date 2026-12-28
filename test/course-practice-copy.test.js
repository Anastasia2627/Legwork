import {explicitCopy} from '../public/public-copy.js';
import {publicCurriculum} from '../public/catalog-model.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EDITORIAL_DEFAULTS} from '../public/editorial-fallback.js';

const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const learning=readFileSync(new URL('../public/learning.js',import.meta.url),'utf8');
const practice=readFileSync(new URL('../public/practice-tools.js',import.meta.url),'utf8');
const copy={en:'In your lesson space, use a practice timer, count repetitions and keep personal notes.',es:'En tu espacio de clase, usa un temporizador, cuenta repeticiones y guarda notas personales.',uk:'У просторі уроку користуйся таймером, рахуй повторення та веди особисті нотатки.'};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Exercise the existing course renderer with synthetic public catalog data,
// no session, no media authorization, and owner-custom content.
function renderCourse(lang){
 const start=app.indexOf('\nfunction course(){')+1,end=app.indexOf('\nfunction catalogOwned(',start);
 assert.ok(start>0&&end>start);
 let markup='';
 const state={lang,user:null,courses:[{id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Owner description & custom copy',price:16000,guru_price:48000}],lessons:[{id:9,course_id:1,title:'Class',duration:22,free:0,curriculum_group:'tutorial',playback_ready:true}],documents:{'faq-course':{en:[['Owner question?','Owner FAQ & custom answer']]}}};
 const deps={state,esc,faqText:(...args)=>explicitCopy(lang,...args),EDITORIAL_DEFAULTS,t:(en,es)=>lang==='es'?es:en,publicLoc:(en,es,uk)=>esc(lang==='uk'?uk:lang==='es'?es:en),
  publicCurriculum,money:c=>'$'+(c/100),orderedCourseLessons:(rows,id)=>rows.filter(row=>row.course_id===id),
  totalListedMinutes:rows=>rows.reduce((sum,row)=>sum+row.duration,0),featuredFreeLesson:()=>null,
  stripFreeDemoSuffix:title=>title,lessonArtwork:()=>'',publicPromo:()=>'',mediaInline:()=>'',mediaPicture:()=>'',approvedMediaKeys:()=>[],
  approvedMedia:()=>'',publicClip:()=>'',lazyPublicLessonArtwork:()=>'',durationLabel:n=>n+' min',guruPeriodText:()=>'',
  icon:()=>'',freeEntryContext:()=>'',btn:()=>'',editableFaq:()=>'<p>'+esc(state.documents['faq-course'].en[0][1])+'</p>',
  section:(title,body)=>'<section><h2>'+title+'</h2>'+body+'</section>',layout:value=>markup=value
 };
 new Function(...Object.keys(deps),app.slice(start,end)+'\n;course();')(...Object.values(deps));
 return markup;
}

test('authorized classroom implements the tools described in the public copy',()=>{
 assert.match(learning,/model=await api\('\/learning\/'\+encodeURIComponent\(id\)\)/);
 assert.match(learning,/homework=guru\?addTab\('homework',[^;]+:null,notes=addTab\('notes'/);
 assert.match(learning,/mountPracticeTools\(toolkit,\{label,practice,lessonId:Number\(l.id\)\}\)/);
 assert.match(practice,/label\('Practice timer','Temporizador'\)/);
 assert.match(practice,/label\('Repetition counter','Contador de repeticiones'\)/);
});

test('practice tools copy appears once in the existing plan intro in every locale, preserving owner content and access actions',()=>{
 for(const [lang,line] of Object.entries(copy)){
  const html=renderCourse(lang);
  const intro=html.match(/<p class="course-pricing-intro">([^<]+)<\/p>/)?.[1];
  assert.ok(intro?.endsWith(' '+line));
  assert.equal(html.split(line).length-1,1);
  assert.match(html,/Owner description &amp; custom copy/);
  assert.match(html,/Owner FAQ &amp; custom answer/);
  assert.match(html,/data-order="course" data-plan="self" data-id="1" data-display-price="16000"/);
  assert.match(html,/data-order="course" data-plan="guru" data-id="1" data-display-price="48000"/);
  assert.doesNotMatch(html,/href="#\/study\/9"/);
 }
});
