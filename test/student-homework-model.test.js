import test from 'node:test';
import assert from 'node:assert/strict';
import {homeworkDisplayLessons,homeworkReviewTimestamp,homeworkStatus} from '../public/student-homework-model.js';

const reviewed=Date.parse('2026-12-20T10:00:00Z');
const submitted=homework_submitted_at=>({homework_url:'synthetic-submission',homework_submitted_at});

test('homework status preserves submission and approval precedence and the 999ms review boundary',()=>{
 const feedback={feedback:'Synthetic feedback',reviewed_at:'2026-12-20 10:00:00'};
 assert.equal(homeworkStatus(undefined,{approved:1}),'todo');
 assert.equal(homeworkStatus({homework_url:''},{approved:true}),'todo');
 assert.equal(homeworkStatus(submitted(reviewed+1000),{...feedback,approved:1}),'completed');
 assert.equal(homeworkStatus(submitted(reviewed+1000),{...feedback,approved:true}),'completed');
 assert.equal(homeworkStatus(submitted(reviewed+1000),{...feedback,approved:'1'}),'review');
 assert.equal(homeworkStatus(submitted(reviewed+999),feedback),'todo');
 assert.equal(homeworkStatus(submitted(reviewed+1000),feedback),'review');
 assert.equal(homeworkStatus(submitted(reviewed-1),feedback),'todo');
 assert.equal(homeworkStatus(submitted(reviewed),{reviewed_at:feedback.reviewed_at}),'review');
});

test('missing/malformed timestamps and explicit time zones keep historical status semantics',()=>{
 assert.equal(homeworkReviewTimestamp('2026-12-20 10:00:00'),reviewed);
 assert.equal(homeworkReviewTimestamp('2026-12-20T10:00:00Z'),reviewed);
 assert.equal(homeworkReviewTimestamp('2026-12-20T12:00:00+02:00'),reviewed);
 assert.equal(homeworkReviewTimestamp('2026-12-20T05:00:00-05:00'),reviewed);
 for(const value of [undefined,null,'','not-a-date']){
  assert.ok(Number.isNaN(homeworkReviewTimestamp(value)));
  assert.equal(homeworkStatus(submitted(reviewed),{feedback:'Synthetic',reviewed_at:value}),'todo');
  assert.equal(homeworkStatus(submitted(reviewed),{reviewed_at:value}),'review');
 }
 for(const value of [undefined,null,NaN,'1766224800000']){
  assert.equal(homeworkStatus(submitted(value),{feedback:'Synthetic',reviewed_at:'2026-12-20 10:00:00'}),'todo');
 }
});

test('display projection retains expired Guru and previously reviewed purchased lessons, never adds unrelated rows',()=>{
 const past=Date.parse('2020-01-01T00:00:00Z');
 const purchased=Object.freeze([
  Object.freeze({id:'1',course_id:'10'}),Object.freeze({id:2,course_id:20}),
  Object.freeze({id:3,course_id:20}),Object.freeze({id:'bad',course_id:'bad'})
 ]);
 const model={purchased,enrollments:new Map([[10,{tier:'guru',guru_feedback_expires_at:past}],[20,{tier:'self'}]])};
 const reviews=Object.freeze([{lesson_id:'2'},{lesson_id:99},{lesson_id:'bad'}]);
 assert.deepEqual(homeworkDisplayLessons(model,reviews),[purchased[0],purchased[1]]);
 // This is historical homework visibility, not permission to submit.
 // A different caller-scoped purchase list must not inherit another account's rows.
 const other={purchased:[{id:99,course_id:90},{id:100,course_id:90}],enrollments:new Map()};
 assert.deepEqual(homeworkDisplayLessons(other,[{lesson_id:100}]),[other.purchased[1]]);
 assert.deepEqual(homeworkDisplayLessons({purchased:[],enrollments:new Map()},reviews),[]);
 assert.equal(model.purchased,purchased);
});

test('numeric ID coercion and source order remain unchanged, even malformed Guru map keys',()=>{
 const purchased=[{id:'02',course_id:'20'},{id:'bad',course_id:'bad'},{id:1,course_id:10},{id:2,course_id:20}];
 const model={purchased,enrollments:new Map([[NaN,{tier:'guru'}]])};
 assert.deepEqual(homeworkDisplayLessons(model,[{lesson_id:2}]),[purchased[0],purchased[1],purchased[3]]);
});
