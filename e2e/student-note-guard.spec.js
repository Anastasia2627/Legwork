import {test,expect} from '@playwright/test';

test('Student notes stay in the current card, use revisions and prevent accidental replacement',async({page})=>{
 // Use the actual Studio shell and drawer geometry, with every API intercepted.
 // The old standalone fixture removed the live app DOM and lost workspace CSS
 // scoping; the drawer header then intercepted the real mobile close button.
 const students=[{id:1,name:'First student',email:'first@example.test',courses:0,completed:0},{id:2,name:'Second student',email:'second@example.test',courses:0,completed:0}];
 const notes=new Map(students.map(s=>[s.id,{note:'',revision:0}])),reads=[],writes=[];
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('https://**',route=>route.abort());
 await page.route('**/api/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/api/admin/students'&&req.method()==='GET')return route.fulfill({json:{total:2,students,has_more:false}});
  const profile=/^\/api\/admin\/students\/(\d+)$/.exec(path);
  if(profile&&req.method()==='GET'){
   const id=Number(profile[1]);reads.push(id);
   return route.fulfill({json:{profile:students.find(s=>s.id===id),sessions:0,courses:[],lessons:[],orders:[],certificates:[],note:{...notes.get(id)}}});
  }
  const update=/^\/api\/admin\/students\/(\d+)\/note$/.exec(path);
  if(update&&req.method()==='PUT'){
   const id=Number(update[1]),data=req.postDataJSON(),prior=notes.get(id);writes.push({id,...data});
   if(!prior||data.expected_revision!==prior.revision)return route.fulfill({status:409,json:{error:'Revision conflict'}});
   const next={note:data.note.trim(),revision:prior.revision+1};notes.set(id,next);
   return route.fulfill({json:{ok:true,revision:next.revision}});
  }
  const data={'/api/me':{user:{id:900,role:'admin',name:'Fixture owner'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/admin/overview':{users:[],orders:[],mentorships:[],courses:[],lessons:[]}};
  return Object.hasOwn(data,path)&&req.method()==='GET'?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/admin/students');
 const root=page.locator('#studio-students'),directory=root.locator('[data-student-directory]'),drawer=directory.getByRole('dialog',{name:'Student profile'}),close=drawer.locator('[data-drawer-close]');
 await directory.getByRole('button',{name:'Open student: First student',exact:true}).click();
 await drawer.locator('summary').filter({hasText:'Private notes'}).click();
 const field=drawer.locator('[data-note] textarea'),save=drawer.getByRole('button',{name:'Save note',exact:true});
 await expect(field).toBeVisible();await expect(save).toBeDisabled();
 await field.fill('First private note');
 expect(await directory.evaluate(node=>node._hasUnsavedStudentNote())).toBe(true);
 page.once('dialog',dialog=>dialog.dismiss());await close.click();
 await expect(drawer).toBeVisible();await expect(field).toHaveValue('First private note');
 expect(reads).toEqual([1]);expect(writes).toEqual([]);
 await save.click();await expect(drawer.getByText('Note saved',{exact:true})).toBeVisible();
 expect(await directory.evaluate(node=>node._hasUnsavedStudentNote())).toBe(false);
 await field.fill('Second revision');await save.click();await expect(drawer.getByText('Note saved',{exact:true})).toBeVisible();await expect(save).toBeDisabled();
 expect(reads).toEqual([1]);
 expect(writes).toEqual([{id:1,note:'First private note',expected_revision:0},{id:1,note:'Second revision',expected_revision:1}]);
 await close.click();await expect(drawer).toBeHidden();
 await directory.getByRole('button',{name:'Open student: Second student',exact:true}).click();
 await expect(drawer).toBeVisible();await drawer.locator('summary').filter({hasText:'Private notes'}).click();
 await expect(field).toHaveValue('');await expect(save).toBeDisabled();expect(reads).toEqual([1,2]);
 // A concurrent update for the second student must not replace the typed
 // draft or overwrite either student's authoritative note.
 await field.fill('Second student draft');notes.set(2,{note:'Concurrent server note',revision:1});
 await save.click();await expect(drawer.locator('[data-note] [role=status]')).toContainText(/changed since you opened/i);
 await expect(field).toHaveValue('Second student draft');await expect(save).toBeEnabled();
 expect(writes.at(-1)).toEqual({id:2,note:'Second student draft',expected_revision:0});
 expect(notes.get(1)).toEqual({note:'Second revision',revision:2});expect(notes.get(2)).toEqual({note:'Concurrent server note',revision:1});
 page.once('dialog',dialog=>dialog.dismiss());await close.click();await expect(drawer).toBeVisible();await expect(field).toHaveValue('Second student draft');
 expect(reads).toEqual([1,2]);expect(writes).toHaveLength(3);
});
