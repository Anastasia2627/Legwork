import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {homeworkDisplayLessons,homeworkStatus} from '../public/student-homework-model.js';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const start=source.indexOf('function studentDialogClose('),end=source.indexOf('function purchaseState(',start);
assert.ok(start>=0&&end>start);
const helperSource=source.slice(start,end);
const icon=(name,size)=>'<svg data-fixture-icon="'+name+'" data-size="'+size+'"></svg>';
const {studentDialogClose,studentFilterEmpty}=new Function('icon',helperSource+'\nreturn {studentDialogClose,studentFilterEmpty};')(icon);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

test('all student sheet close controls retain fixed markers and localized native accessible labels',()=>{
 for(const marker of ['data-purchase-close','data-mentor-close','data-homework-close','data-library-filter-close="1"','data-explore-close','data-profile-close']){
  assert.ok(source.includes("studentDialogClose(")&&source.includes("'"+marker+"'"));
  for(const label of ['Close','Cerrar','Закрити'])assert.equal(studentDialogClose(label,marker),
   '<button type="button" class="student-explore-icon" '+marker+' aria-label="'+label+'" title="'+label+'"><svg data-fixture-icon="x" data-size="22"></svg></button>');
 }
 assert.equal(studentDialogClose(esc('Close "sheet"'),'data-profile-close'),'<button type="button" class="student-explore-icon" data-profile-close aria-label="Close &quot;sheet&quot;" title="Close &quot;sheet&quot;"><svg data-fixture-icon="x" data-size="22"></svg></button>');
 assert.match(source,/studentDialogClose\(esc\(t\('Close','Cerrar'\)\),'data-profile-close'\)/);
});

test('filtered empty markup retains list hooks, hidden state and single status channel',()=>{
 const cases=[
  ['purchase-empty description','',true,'<p class="purchase-empty description student-filter-empty" role="status" hidden>Empty</p>'],
  ['mentor-empty-view','',true,'<p class="mentor-empty-view student-filter-empty" role="status" hidden>Empty</p>'],
  ['student-explore-empty','',true,'<p class="student-explore-empty student-filter-empty" role="status" hidden>Empty</p>'],
  ['description','homeworkEmpty',false,'<p id="homeworkEmpty" class="description student-filter-empty" hidden>Empty</p>']
 ];
 for(const [className,id,announce,html] of cases)assert.equal(studentFilterEmpty('Empty',{className,id,announce}),html);
 for(const className of ['purchase-empty description','mentor-empty-view','student-explore-empty'])assert.ok(source.includes("{className:'"+className+"',announce:true}"));
 assert.ok(source.includes("{id:'homeworkEmpty',className:'description'}"));
});

test('actual homework list retains the count live region and filtered-empty ID without duplicate announcement',()=>{
 const start=source.indexOf('function studentHomeworkMarkup('),end=source.indexOf('function bindStudentHomework(',start);
 assert.ok(start>=0&&end>start);
 const state={lang:'uk'},lesson={id:1,course_id:10,title:'Fixture lesson'};
 const model={purchased:[lesson],enrollments:new Map([[10,{tier:'guru'}]]),progress:new Map(),groups:new Map([[10,[lesson]]])};
 const render=new Function('state','esc','icon','lessonArtwork','homeworkDisplayLessons','homeworkStatus','studentFilterEmpty',source.slice(start,end)+'\nreturn studentHomeworkMarkup;')(state,esc,icon,()=>'',homeworkDisplayLessons,homeworkStatus,studentFilterEmpty);
 const html=render(model,[],new Map([[10,'Fixture course']]));
 assert.match(html,/id="homeworkCount" role="status"/);
 assert.match(html,/<p id="homeworkEmpty" class="description student-filter-empty" hidden>У цьому розділі немає завдань\.<\/p>/);
 assert.match(html,/data-homework-id="1" data-homework-status="todo"/);
});
