import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {posix} from 'node:path';

// These patterns cover the existing single-line local ESM declarations and
// literal dynamic import() calls reachable from index.html. Not a JS parser:
// computed specifiers, multiline declarations and external URLs are out of scope.
const imports=/(?:^\s*(?:import|export)\s+(?:[^;\r\n]*?\s+from\s+)?|\bimport\s*\(\s*)['"]((?:\.{1,2}\/|\/)[^'"\n]+\.js(?:\?[^'"\n]*)?)['"]/gm;
const entryScripts=/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["'](\/[^"']+\.js(?:\?[^"']*)?)["']/g;
const readSource=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

function moduleUrls(read){
 const seen=new Set(),groups=new Map();
 const queue=[...read('public/index.html').matchAll(entryScripts)].map(match=>['public/index.html',match[1]]);
 while(queue.length){
  const [from,specifier]=queue.shift(),split=specifier.indexOf('?');
  const name=split===-1?specifier:specifier.slice(0,split);
  const query=split===-1?'':specifier.slice(split+1);
  const path=posix.normalize(name.startsWith('/')?'public'+name:posix.join(posix.dirname(from),name));
  assert.ok(path.startsWith('public/'),'local module URL must resolve under public/: '+specifier);
  if(!groups.has(path))groups.set(path,new Set());
  groups.get(path).add(query);
  if(seen.has(path))continue;
  seen.add(path);
  for(const match of read(path).matchAll(imports))queue.push([path,match[1]]);
 }
 return groups;
}

test('reachable browser modules use a single URL per local module path',()=>{
 const groups=moduleUrls(readSource);
 for(const [path,queries] of groups){
  if(queries.size===1)continue;
  assert.fail(path+' has multiple module URLs: '+[...queries].join(', '));
 }
 for(const path of ['public/skeletons.js','public/ui-icons.js','public/studio-toolbar.js','public/student-workspace.js']){
  const queries=groups.get(path);
  assert.equal(queries?.size,1,path+' must be reachable under one URL');
  assert.match([...queries][0],/^v=.+$/,path+' must retain cache version');
 }
});
