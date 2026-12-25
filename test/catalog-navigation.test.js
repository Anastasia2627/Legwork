import {test} from 'node:test';
import assert from 'node:assert/strict';
import {courseRoute,findCourseByRoute,orderPublicCourses,courseEntryRoute,isLocalizedPublicRoute,publicRoutePath,orderedCourseLessons} from '../public/catalog-navigation.js';

const flagship={id:8,slug:'legwork-lab'};
const flow={id:'2',slug:'flow'};
const basics={id:1,slug:'basics'};
const courses=[flow,flagship,basics];

test('public course links retain the flagship alias and encoded dynamic slug',()=>{
 assert.equal(courseRoute(flagship),'course');
 assert.equal(courseRoute({slug:'flow & turns'}),'course/flow%20%26%20turns');
 assert.equal(findCourseByRoute(courses,'course'),flagship);
 assert.equal(findCourseByRoute(courses,'course/legwork-lab'),flagship);
 assert.equal(findCourseByRoute(courses,'course/flow'),flow);
 assert.equal(findCourseByRoute(courses,'course/unknown'),undefined);
 assert.equal(findCourseByRoute([flow],'course'),undefined);
});

test('navigation orders the flagship first and uses the only available course directly',()=>{
 assert.deepEqual(orderPublicCourses(courses),[flagship,basics,flow]);
 assert.deepEqual(courses,[flow,flagship,basics]);
 assert.equal(courseEntryRoute([]),'courses');
 assert.equal(courseEntryRoute([flagship]),'course');
 assert.equal(courseEntryRoute([flow]),'course/flow');
 assert.equal(courseEntryRoute(courses),'courses');
});

test('crawlable paths preserve localized static pages and exclude missing/private routes',()=>{
 assert.equal(publicRoutePath(courses,'','es'),'/es');
 assert.equal(publicRoutePath(courses,'course/legwork-lab','es'),'/es/course');
 assert.equal(publicRoutePath(courses,'course/flow','es'),'/course/flow');
 assert.equal(publicRoutePath(courses,'shop','uk'),'/shop');
 assert.equal(publicRoutePath([flow],'course','en'),null);
 assert.equal(publicRoutePath([],'courses','en'),'/courses');
 assert.equal(publicRoutePath(courses,'course/missing','en'),null);
 assert.equal(publicRoutePath(courses,'account','en'),null);
 assert.equal(publicRoutePath(courses,'shop?q=flow','en'),null);
 assert.equal(isLocalizedPublicRoute('course'),true);
 assert.equal(isLocalizedPublicRoute('course/flow'),false);
});

test('course curriculum uses numeric IDs/rank with deterministic ties, without mutating source',()=>{
 const a={id:'10',course_id:'8',sort_order:'2'};
 const b={id:1,course_id:9,sort_order:1};
 const c={id:4,course_id:8,sort_order:2};
 const d={id:3,course_id:'8',sort_order:'1'};
 const rows=[a,b,c,d];
 assert.deepEqual(orderedCourseLessons(rows,8),[d,c,a]);
 assert.deepEqual(rows,[a,b,c,d]);
 assert.deepEqual(orderedCourseLessons(rows,40),[]);
});
