import {test,expect} from '@playwright/test';

test('Private lesson editor reports unsaved content and retries failed loading',async({page})=>{
 await page.goto('/');
 await page.evaluate(async()=>{
  const {mountLessonContentEditor}=await import('/admin-lesson-content.js');
  const root=document.createElement('section');root.id='editor-fixture';document.body.replaceChildren(root);
  let reads=0;
  const content={revision:0,group:'unassigned',intro:'',intro_videos:[],preparation_notes:'',preparation:[],tutorial_notes:'',tutorials:[],homework:'',examples:[],closing:'',closing_videos:[]};
  mountLessonContentEditor(root,[{id:1,title:'Fixture lesson',published:0}],{lang:'en',notice:()=>{},api:async(path,method,data)=>{
   if(path.endsWith('/public-preview'))return {url:'',revision:0};
   if(method==='PUT')return {content:{...data.content,revision:1}};
   if(++reads===1)throw Error('Temporary lesson error');
   return {content};
  }});
 });
 const root=page.locator('#editor-fixture');
 await expect(root.getByRole('button',{name:'Retry lesson loading'})).toBeVisible();
 await root.getByRole('button',{name:'Retry lesson loading'}).click();
 const intro=root.locator('textarea[name=intro]');
 await expect(intro).toBeVisible();
 expect(await root.evaluate(node=>node._hasUnsavedLessonContent())).toBe(false);
 await intro.fill('Private draft content');
 expect(await root.evaluate(node=>node._hasUnsavedLessonContent())).toBe(true);
 await root.getByRole('button',{name:'Save private lesson content'}).click();
 await expect(root.getByText('Saved · revision 1',{exact:true})).toBeVisible();
 expect(await root.evaluate(node=>node._hasUnsavedLessonContent())).toBe(false);
 await root.getByText('Public class teaser',{exact:true}).click();
 await root.locator('.admin-public-preview input[type=url]').fill('https://example.org/teaser.mp4');
 expect(await root.evaluate(node=>node._hasUnsavedLessonContent())).toBe(true);
});
