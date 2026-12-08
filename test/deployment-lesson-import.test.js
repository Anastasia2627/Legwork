import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Database from 'better-sqlite3';
import {importDeploymentLessons} from '../cloudflare/deployment-lesson-import.js';
const content={group:'tutorial',intro:'Practice',preparation:[],tutorials:[{title:'Demo',url:'https://youtu.be/abcdefghijk'}],homework:'Practice',examples:[],closing:''};
const pack=(titles,stage='production')=>{
 const raw=Buffer.from(JSON.stringify({schema:'legwork-lesson-content-v1',lessons:titles.map(title=>({title,content}))}));
 return {LEGWORK_LESSON_IMPORT_MANIFEST:JSON.stringify({schema:'legwork-deployment-import-v1',mode:'drafts-only',stage,course_slug:'legwork-lab',chunks:1,sha256:createHash('sha256').update(raw).digest('hex')}),LEGWORK_LESSON_IMPORT_01:raw.toString('base64')};
};
function database(){
 const db=new Database(':memory:');
 db.exec("CREATE TABLE courses(id INTEGER PRIMARY KEY,slug TEXT,active INTEGER);INSERT INTO courses VALUES(1,'legwork-lab',1);CREATE TABLE lessons(id INTEGER PRIMARY KEY,course_id INTEGER,title TEXT,category TEXT,kind TEXT,level TEXT,duration INTEGER,price INTEGER,video_url TEXT,cover_url TEXT,free INTEGER,sort_order INTEGER,published INTEGER);CREATE TABLE lesson_content(lesson_id INTEGER PRIMARY KEY,curriculum_group TEXT,content_json TEXT,revision INTEGER);INSERT INTO lessons(id,course_id,title,free,sort_order,published,price) VALUES(1,1,'Published',0,1,1,1500),(2,1,'Draft',0,2,0,2500),(3,1,'Filled',0,3,0,1000),(4,1,'Free',1,4,0,0);INSERT INTO lesson_content VALUES(3,'tutorial','{}',2)");
 return db;
}
test('deployment import creates only drafts, fills empty drafts and preserves existing published/free/filled lessons',()=>{
 const db=database();const env=pack(['Published','Draft','Filled','Free','New']);
 assert.deepEqual(importDeploymentLessons(db,env,'production'),{created:1,filled:1,skipped:3,alreadyApplied:false});
 assert.deepEqual(importDeploymentLessons(db,env,'production'),{created:1,filled:1,skipped:3,alreadyApplied:true});
 assert.equal(db.prepare('SELECT price FROM lessons WHERE id=2').get().price,2500);
 assert.equal(db.prepare('SELECT published FROM lessons WHERE title=?').get('New').published,0);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lesson_content').get().n,3);
 assert.equal(db.prepare('SELECT revision FROM lesson_content WHERE lesson_id=3').get().revision,2);
 db.close();
});
test('missing bindings, wrong environment, duplicate titles and corrupted chunks never write lessons',()=>{
 const db=database();
 assert.equal(importDeploymentLessons(db,{},'production'),null);
 assert.throws(()=>importDeploymentLessons(db,pack(['New'],'staging'),'production'));
 assert.throws(()=>importDeploymentLessons(db,pack(['New',' new ']),'production'));
 const corrupt=pack(['New']);corrupt.LEGWORK_LESSON_IMPORT_01='YWJj';
 assert.throws(()=>importDeploymentLessons(db,corrupt,'production'));
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lessons').get().n,4);
 db.close();
});
test('database error rolls back every staged lesson and the import marker',()=>{
 const db=database();db.exec("CREATE TRIGGER reject_second BEFORE INSERT ON lessons WHEN NEW.title='Reject' BEGIN SELECT RAISE(ABORT,'test failure'); END;");
 assert.throws(()=>importDeploymentLessons(db,pack(['New','Reject']),'production'));
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lessons').get().n,4);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM lesson_deployment_imports').get().n,0);
 db.close();
});

test('repair fills existing empty paid lessons only, even after draft import; never creates or overwrites rows',()=>{
 const db=database();
 db.prepare("UPDATE lessons SET video_url=? WHERE id=2").run('https://youtu.be/abcdefghijk');
 const env=pack(['Published','Draft','Filled','Free','New']);
 importDeploymentLessons(db,env,'production');
 const repaired={...env,LEGWORK_LESSON_IMPORT_MANIFEST:JSON.stringify({...JSON.parse(env.LEGWORK_LESSON_IMPORT_MANIFEST),mode:'repair-existing'})};
 const before=db.prepare('SELECT * FROM lessons ORDER BY id').all();
 assert.deepEqual(importDeploymentLessons(db,repaired,'production'),{created:0,filled:1,skipped:4,alreadyApplied:false});
 assert.deepEqual(db.prepare('SELECT * FROM lessons ORDER BY id').all(),before);
 assert.equal(db.prepare('SELECT revision FROM lesson_content WHERE lesson_id=1').get().revision,1);
 assert.equal(db.prepare('SELECT revision FROM lesson_content WHERE lesson_id=3').get().revision,2);
 assert.equal(db.prepare('SELECT lesson_id FROM lesson_content WHERE lesson_id=4').get(),undefined);
 assert.equal(importDeploymentLessons(db,repaired,'production').alreadyApplied,true);
 db.close();
});
