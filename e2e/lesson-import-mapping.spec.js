import {test,expect} from '@playwright/test';

test('Batch importer allows explicit manual matches, rejects duplicate targets and keeps existing content protected',async({page})=>{
 await page.goto('/#/');
 await page.evaluate(async()=>{
  const {mountLessonContentEditor}=await import('/admin-lesson-content.js');
  const root=document.createElement('section');root.id='importTest';document.body.replaceChildren(root);
  const lessons=[
   {id:701,title:'Exact class',course_id:70,published:0,structured_content_revision:0},
   {id:702,title:'Renamed class',course_id:70,published:1,structured_content_revision:0},
   {id:703,title:'Existing class',course_id:70,published:0,structured_content_revision:2}
  ];
  const empty={group:'unassigned',intro:'',intro_videos:[],preparation_notes:'',preparation:[],tutorial_notes:'',tutorials:[],homework:'',examples:[],closing:'',closing_videos:[],revision:0};
  const api=async(path,method,payload)=>{
   if(path==='/admin/lesson-content/import'){
    root.dataset.submitted=JSON.stringify(payload);
    for(const item of payload.items)lessons.find(l=>l.id===item.lesson_id).structured_content_revision=1;
    return {saved:payload.items.map(item=>({lesson_id:item.lesson_id,revision:1}))};
   }
   if(path.endsWith('/public-preview'))return {url:'',revision:0};
   const id=Number(path.split('/')[3]);
   return {content:{...empty,revision:lessons.find(l=>l.id===id)?.structured_content_revision||0}};
  };
  mountLessonContentEditor(root,lessons,{api,notice:message=>{root.dataset.notice=message},lang:'en',courses:[{id:70,title:'Import course'}],onSaved:updates=>{root.dataset.updated=JSON.stringify(updates)}});
 });
 const root=page.locator('#importTest');
 const importer=root.locator('.lesson-content-import').filter({has:page.getByText('Import private lesson content',{exact:true})});
 await importer.locator(':scope > summary').click();
 const content={group:'tutorial',intro:'Test introduction',intro_videos:[],preparation_notes:'',preparation:[],tutorial_notes:'',tutorials:[{title:'Tutorial',url:'https://youtu.be/abcdefghijk'}],homework:'Practice',examples:[],closing:'',closing_videos:[]};
 await importer.locator('input[type=file]').setInputFiles({name:'test-import.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:'legwork-lesson-content-v1',lessons:[{title:'Exact class',content},{title:'Old class title',content},{title:'Existing class',content}]}))});
 const plan=root.locator('.lesson-content-import-plan');
 await plan.locator('summary').click();
 await plan.getByLabel('Import target course').selectOption('70');
 const exact=plan.getByRole('checkbox',{name:'Include Exact class',exact:true}),manual=plan.getByRole('checkbox',{name:'Include Old class title',exact:true});
 await expect(exact).toBeEnabled();await expect(manual).toBeDisabled();
 await expect(plan.getByRole('checkbox',{name:'Include Existing class',exact:true})).toBeDisabled();
 await plan.getByLabel('Target for Old class title').selectOption('701');
 await expect(exact).toBeDisabled();await expect(manual).toBeDisabled();
 await plan.getByLabel('Target for Old class title').selectOption('702');
 await expect(exact).toBeEnabled();await expect(manual).toBeEnabled();
 await exact.check();await manual.check();
 await plan.getByText('I confirm updates to published lessons in this selection.',{exact:false}).click();
 page.once('dialog',dialog=>dialog.accept());
 await plan.getByRole('button',{name:'Import selected lessons',exact:true}).click();
 await expect(root).toHaveAttribute('data-submitted',/confirm_published/);
 const submitted=JSON.parse(await root.getAttribute('data-submitted'));
 expect(submitted.items.map(item=>item.lesson_id)).toEqual([701,702]);
 expect(submitted.confirm_published).toBe(true);
 await expect(root).toHaveAttribute('data-updated',/videoCount/);
 await expect(exact).toBeDisabled();await expect(manual).toBeDisabled();
});
