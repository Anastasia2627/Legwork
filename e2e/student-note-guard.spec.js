import {test,expect} from '@playwright/test';

test('Student notes stay in the current card, use revisions and prevent accidental replacement',async({page})=>{
 await page.goto('/');
 await page.evaluate(async()=>{
  const {schoolTools}=await import('/admin-school-tools.js');
  const root=document.createElement('div');root.id='student-fixture';document.body.replaceChildren(root);
  const students=[{id:1,name:'First student',email:'first@example.test',courses:0,completed:0},{id:2,name:'Second student',email:'second@example.test',courses:0,completed:0}];
  let revision=0,note='',reads=0;
  await schoolTools({root,state:{courses:[]},esc:s=>String(s??''),t:en=>en,money:String,notice:()=>{},askConfirmation:()=>false,api:async(path,method,data)=>{
   if(path.includes('?'))return {total:2,students,has_more:false};
   if(method==='PUT'){if(data.expected_revision!==revision)throw Error('Wrong revision');note=data.note.trim();return {ok:true,revision:++revision}}
   reads++;root.dataset.reads=String(reads);
   const id=Number(path.split('/').pop());
   return {profile:students.find(s=>s.id===id),sessions:0,courses:[],lessons:[],orders:[],certificates:[],note:{note,revision}};
  }}).directory();
 });
 const root=page.locator('#student-fixture'),directory=root.locator('[data-student-directory]');
 await root.getByRole('button',{name:'Open student'}).first().click();
 await root.locator('summary').filter({hasText:'Private notes'}).click();
 const field=root.locator('[data-note] textarea'),save=root.getByRole('button',{name:'Save note'});
 await expect(field).toBeVisible();
 await expect(save).toBeDisabled();
 await field.fill('First private note');
 expect(await directory.evaluate(node=>node._hasUnsavedStudentNote())).toBe(true);
 await root.locator('[data-drawer-close]').click();
 await expect(root.locator('dialog')).toBeVisible();
 await expect(field).toHaveValue('First private note');
 await expect(root).toHaveAttribute('data-reads','1');
 await save.click();
 await expect(root.getByText('Note saved',{exact:true})).toBeVisible();
 expect(await directory.evaluate(node=>node._hasUnsavedStudentNote())).toBe(false);
 await field.fill('Second revision');
 await save.click();
 await expect(save).toBeDisabled();
 await expect(root).toHaveAttribute('data-reads','1');
 await root.locator('[data-drawer-close]').click();
 await expect(root.locator('dialog')).toBeHidden();
 await root.getByRole('button',{name:'Open student'}).last().click();
 await expect(root.locator('dialog')).toBeVisible();
 await expect(root).toHaveAttribute('data-reads','2');
});
