import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceLibrary} from '../public/practice-library.js';
test('Device practice lists persist, deduplicate, and isolate accounts',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const a=practiceLibrary(1,storage),b=practiceLibrary(2,storage),guest=practiceLibrary(null,storage);
 assert.equal(a.toggle('saved',8),true);assert.equal(a.has('saved',8),true);
 assert.deepEqual(b.list('saved'),[]);assert.deepEqual(guest.list('saved'),[]);
 assert.equal(practiceLibrary(1,storage).has('saved',8),true);
 assert.equal(a.toggle('saved',8),false);assert.equal(a.toggle('review',-1),false);
 a.visit('recent',8);a.visit('recent',9);a.visit('recent',8);assert.deepEqual(a.list('recent'),[8,9]);
 for(let i=1;i<=30;i++)a.visit('studied',i);assert.equal(a.list('studied').length,20);
 map.set('legwork_practice_v1_2','{"saved":[1,1,"2",-1]}');assert.deepEqual(b.list('saved'),[1]);
});
test('Practice lists still work when browser storage is unavailable',()=>{
 const storage={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
 const a=practiceLibrary(1,storage);a.toggle('review',5);assert.equal(a.has('review',5),true);
});

test('Personal reflections persist independently from repeat list and other accounts',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const a=practiceLibrary(1,storage);
 assert.equal(a.setRating(4,'difficult'),true);assert.equal(a.rating(4),'difficult');
 assert.equal(a.has('review',4),false);assert.equal(practiceLibrary(2,storage).rating(4),'');
 assert.equal(practiceLibrary(1,storage).rating(4),'difficult');
 assert.equal(a.setRating(4,'invalid'),false);assert.equal(a.setRating(4,''),true);assert.equal(a.rating(4),'');
});

test('Notes persist per account, can be cleared, and reject oversized content',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const a=practiceLibrary(1,storage);assert.equal(a.saveNote(9,'practice'),true);assert.equal(practiceLibrary(1,storage).note(9),'practice');assert.equal(practiceLibrary(2,storage).note(9),'');
 assert.equal(a.saveNote(9,'x'.repeat(1001)),false);assert.equal(a.note(9),'practice');
 assert.equal(a.saveNote(9,''),true);assert.equal(practiceLibrary(1,storage).note(9),'');
});

test('Daily practice preferences are bounded and isolated per account',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const a=practiceLibrary(1,storage);a.savePlanOptions({budget:40,goal:'repeat'});
 assert.deepEqual(practiceLibrary(1,storage).planOptions(),{budget:40,goal:'repeat'});
 assert.deepEqual(practiceLibrary(2,storage).planOptions(),{budget:20,goal:'balanced'});
 a.savePlanOptions({budget:0,goal:'bad'});assert.deepEqual(a.planOptions(),{budget:20,goal:'balanced'});
});

test('Read-only storage preserves the current visit without falsely claiming persistence',()=>{
 const map=new Map([['legwork_practice_v1_1','{"saved":[1]}'],['legwork_practice_v1_1_plan','{"budget":20,"goal":"balanced"}']]);
 const storage={getItem:k=>map.get(k)??null,setItem(){throw Error('quota')}};
 const a=practiceLibrary(1,storage);assert.equal(a.toggle('saved',2),true);assert.equal(a.listState(),'temporary');assert.deepEqual(a.list('saved'),[2,1]);
 assert.equal(a.savePlanOptions({budget:60,goal:'repeat'}),false);assert.deepEqual(a.planOptions(),{budget:60,goal:'repeat'});
 assert.deepEqual(practiceLibrary(1,storage).list('saved'),[1]);
});
test('Saved capacity does not silently discard existing favorites; clearing storage resets persisted lists',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const a=practiceLibrary(1,storage);for(let i=1;i<=200;i++)a.toggle('saved',i);
 assert.equal(a.toggle('saved',201),false);assert.equal(a.listState(),'full');assert.equal(a.has('saved',1),true);assert.equal(a.list('saved').length,200);
 map.clear();assert.deepEqual(a.list('saved'),[]);
});

test('A failed note write retains the current-session draft without changing the saved text',()=>{
 const map=new Map();let fail=false;
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');map.set(k,v)}};
 const a=practiceLibrary(1,storage);a.saveNote(9,'old');fail=true;
 assert.equal(a.saveNote(9,'draft','old'),false);assert.equal(a.note(9),'old');
 assert.deepEqual(a.noteDraft(9),{value:'draft',expected:'old'});
 assert.equal(practiceLibrary(2,storage).noteDraft(9),null);
 fail=false;assert.equal(a.saveNote(9,'draft','old'),true);assert.equal(a.noteDraft(9),null);assert.equal(a.note(9),'draft');
});
test('Stale tab cannot silently replace a newer note, including an intentional clear',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const a=practiceLibrary(1,storage),b=practiceLibrary(1,storage);a.saveNote(9,'old');
 b.saveNote(9,'new','old');assert.equal(a.saveNote(9,'','old'),false);
 assert.equal(a.note(9),'new');assert.deepEqual(a.noteDraft(9),{value:'',expected:'old'});
 a.discardNoteDraft(9);assert.equal(a.noteDraft(9),null);
 assert.equal(a.saveNote(9,'','new'),true);assert.equal(a.note(9),'');
});
