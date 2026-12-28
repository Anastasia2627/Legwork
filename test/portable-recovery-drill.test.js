import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {writeEncryptedBackup,verifyEncryptedBackup} from '../lib/backup-archive.js';

test('restore a disposable school and reject an incomplete export or orphaned purchase',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'legwork-drill-'));
 t.after(()=>rm(dir,{force:true,recursive:true}));
 const key=randomUUID();
 const manifest={format:'LEGWORK-PORTABLE-1',images:[],total_rows:2,tables:[
  {name:'students',rows:1,sql:'CREATE TABLE students(id INTEGER PRIMARY KEY)'},
  {name:'purchases',rows:1,sql:'CREATE TABLE purchases(student INTEGER REFERENCES students(id))'}
 ]};
 async function restore(student,finished){
  const file=join(dir,randomUUID());
  const records=[{type:'manifest',data:manifest},
   {type:'table',name:'students',offset:0,rows:[{id:1}]},
   {type:'table',name:'purchases',offset:0,rows:[{student}]}];
  if(finished)records.push({type:'finished'});
  await writeEncryptedBackup(file,key,records);
  return verifyEncryptedBackup(file,key);
 }
 const result=await restore(1,true);
 assert.equal(result.verified,true);
 assert.equal(result.rows,2);
 await assert.rejects(restore(1,false),/completion marker/);
 await assert.rejects(restore(2,true),/foreign_key_check/);
});
