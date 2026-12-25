import {registerCertificateRoutes} from '../lib/certificates.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';

test('Independent requires every published lesson and manual issuance, Guru still requires reviews',()=>{
 const db=new DatabaseSync(':memory:');
 db.pragma=q=>db.prepare('PRAGMA '+q).all();
 db.transaction=fn=>fn;
 db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,email TEXT);
 CREATE TABLE courses(id INTEGER PRIMARY KEY,title TEXT);
 CREATE TABLE lessons(id INTEGER PRIMARY KEY,title TEXT,course_id INTEGER,published INTEGER,sort_order INTEGER);
 CREATE TABLE progress(user_id INTEGER,lesson_id INTEGER,completed INTEGER,homework_url TEXT);
 CREATE TABLE homework_reviews(user_id INTEGER,lesson_id INTEGER,feedback TEXT);
 CREATE TABLE enrollments(user_id INTEGER,course_id INTEGER,tier TEXT);
 INSERT INTO users VALUES(1,'Student',NULL),(2,'Guru',NULL),(3,'Admin',NULL);
 INSERT INTO courses VALUES(1,'Course');
 INSERT INTO lessons VALUES(1,'A',1,1,1),(2,'Draft',1,0,2);
 INSERT INTO enrollments VALUES(1,1,'self'),(2,1,'guru');
 INSERT INTO progress VALUES(2,1,1,NULL);`);
 const routes={};
 const bind=(url,...handlers)=>routes[url]=handlers.at(-1);
 registerCertificateRoutes({get:bind,post:bind},db,{});
 function call(path,uid=1,params={}){
  let status=200,body;
  routes[path]({user:{id:3},body:{user_id:uid,course_id:1},params},{setHeader(){},status(s){status=s;return this},json(b){body=b}});
  return {status,body};
 }
 const issue='/api/admin/certificates/issue';
 assert.equal(call(issue).status,409);
 db.exec('INSERT INTO progress VALUES(1,1,1,NULL)');
 assert.equal(call('/api/admin/certificates').body.metrics.ready,1);
 assert.equal(call(issue,2).status,409);
 const issued=call(issue);
 assert.equal(issued.status,201);
 assert.equal(call(issue).status,409);
 db.exec("UPDATE enrollments SET tier='guru' WHERE user_id=1");
 const serial=issued.body.certificate.serial;
 assert.equal(call('/api/certificates/verify/:serial',1,{serial}).body.tier,'self');
 db.close();
});
