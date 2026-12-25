import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const root=path.resolve(import.meta.dirname,'..');
const inputs=['scripts/build-cloudflare.mjs','server.js','lib/mailing.js','lib/certificates.js'];
const generatedFiles=['app.js','mailing.js','certificates.js'];
// Static import declarations (including side-effect and multiline imports).
const staticImports=source=>[...source.matchAll(/^import\s+(?:[^'";]+?\s+from\s*)?(['"])([^'"\n]+)\1\s*;?/gm)].map(match=>match[2]);

test('Cloudflare generated app keeps shared Node modules and resolves all relative adapter imports',()=>{
 const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'legwork-build-contract-'));
 try{
  for(const relative of inputs){
   const target=path.join(fixture,relative);
   fs.mkdirSync(path.dirname(target),{recursive:true});
   fs.copyFileSync(path.join(root,relative),target);
  }
  const built=spawnSync(process.execPath,['scripts/build-cloudflare.mjs'],{cwd:fixture,encoding:'utf8',timeout:15000});
  assert.equal(built.status,0,built.stderr||built.error?.message||built.stdout);
  const generated=path.join(fixture,'cloudflare/generated');
  const read=name=>fs.readFileSync(path.join(generated,name),'utf8');
  const overrides=new Map([
   ['./lib/image-upload.js','../image-upload.js'],
   ['./lib/mailing.js','./mailing.js'],
   ['./lib/certificates.js','./certificates.js'],
  ]);
  const shared=[...new Set(staticImports(fs.readFileSync(path.join(fixture,'server.js'),'utf8')).filter(spec=>spec.startsWith('./lib/')))];
  assert.ok(shared.length>0,'expected shared modules in the Node app');
  const appImports=new Set(staticImports(read('app.js')));
  for(const spec of shared){
   const expected=overrides.get(spec)??'../../lib/'+spec.slice('./lib/'.length);
   assert.ok(appImports.has(expected),spec+' missing or incorrectly mapped in generated app');
  }
  for(const name of generatedFiles){
   for(const spec of staticImports(read(name)).filter(spec=>spec.startsWith('.'))){
    const relative=path.relative(fixture,path.resolve(generated,spec));
    const target=relative.startsWith('cloudflare'+path.sep+'generated'+path.sep)?path.join(fixture,relative):path.join(root,relative);
    assert.ok(fs.existsSync(target),name+' contains an unresolved relative import: '+spec);
   }
  }
 }finally{fs.rmSync(fixture,{recursive:true,force:true})}
});
