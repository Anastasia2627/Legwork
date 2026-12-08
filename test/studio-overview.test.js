import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import {overviewRange,readStudioOverview} from '../lib/studio-overview.js';
test('Overview validates inclusive dates and equal previous calendar period',()=>{
 const now=Date.parse('2026-12-08T12:00:00Z');
 const r=overviewRange('2026-12-01','2026-12-08',now);
 assert.equal(r.days,8);assert.equal(r.previous_start,'2026-11-23');assert.equal(r.previous_end,'2026-11-30');
 for(const [a,b] of [['2026-02-30','2026-03-01'],['2026-12-09','2026-12-09'],['2026-12-08','2026-12-07'],['2024-01-01','2026-12-08']])assert.throws(()=>overviewRange(a,b,now));
});
test('Overview excludes manual approvals and unconfirmed payments, fills calendar gaps and deduplicates assignments',()=>{
 const db=new Database(':memory:');
 try{
 db.exec("CREATE TABLE users(id INTEGER,name TEXT,email TEXT,role TEXT);CREATE TABLE courses(id INTEGER,title TEXT);CREATE TABLE lessons(id INTEGER,title TEXT,course_id INTEGER,published INTEGER);CREATE TABLE bundles(id INTEGER,title TEXT);CREATE TABLE mentorships(id INTEGER,package TEXT,created_at TEXT);CREATE TABLE enrollments(user_id INTEGER,course_id INTEGER);CREATE TABLE lesson_access(user_id INTEGER,lesson_id INTEGER);CREATE TABLE progress(user_id INTEGER,lesson_id INTEGER,completed INTEGER);CREATE TABLE activity(user_id INTEGER,day TEXT);CREATE TABLE orders(id INTEGER,user_id INTEGER,kind TEXT,item_id INTEGER,amount INTEGER,status TEXT,created_at TEXT);CREATE TABLE payment_attempts(id INTEGER,status TEXT,currency TEXT,usd_cents INTEGER,uah_kopecks INTEGER,updated_at TEXT);CREATE TABLE payment_attempt_orders(attempt_id INTEGER,order_id INTEGER,amount_usd_cents INTEGER)");
 db.exec("INSERT INTO users VALUES(1,'Student','student@example.test','student');INSERT INTO courses VALUES(1,'Course');INSERT INTO lessons VALUES(1,'Lesson',1,1),(2,'Other',1,1),(3,'Draft',1,0);INSERT INTO enrollments VALUES(1,1);INSERT INTO lesson_access VALUES(1,1);INSERT INTO progress VALUES(1,1,1);INSERT INTO orders VALUES(1,1,'course',1,1000,'approved','2026-12-01 12:00:00'),(2,1,'lesson',1,500,'approved','2026-12-02 12:00:00');INSERT INTO payment_attempts VALUES(1,'approved','UAH',1000,42000,'2026-12-01 12:00:00'),(2,'pending','UAH',500,21000,'2026-12-02 12:00:00'),(3,'review_required','UAH',1000,42000,'2026-12-02 12:00:00');INSERT INTO payment_attempt_orders VALUES(1,1,1000),(2,2,500)");
 const result=readStudioOverview(db,overviewRange('2026-12-01','2026-12-03',Date.parse('2026-12-08T12:00:00Z')));
 assert.equal(result.current.revenue,42000);assert.equal(result.current.orders,2);assert.equal(result.current.students,1);assert.equal(result.current.completion,50);assert.deepEqual(result.series.map(x=>x.amount),[42000,0,0]);assert.equal(result.products.length,1);assert.equal(result.products[0].amount,42000);assert.equal(result.recent.length,2);assert.equal(result.previous.revenue,0);
 }finally{db.close()}
});
