import {test,expect} from '@playwright/test';

for(const [lang,copy] of Object.entries({
 en:{title:'My collections',create:'Create collection',rename:'Rename',add:'Add class',remove:'Remove class',delete:'Delete collection',empty:'Create your first collection.'},
 es:{title:'Mis colecciones',create:'Crear colección',rename:'Renombrar',add:'Añadir clase',remove:'Quitar clase',delete:'Eliminar colección',empty:'Crea tu primera colección.'},
 uk:{title:'Мої колекції',create:'Створити колекцію',rename:'Перейменувати',add:'Додати урок',remove:'Видалити урок',delete:'Видалити колекцію',empty:'Створіть свою першу колекцію.'}
})){
 test('One Collections disclosure keeps library and device-only collection actions usable in '+lang,async({page},info)=>{
  const user={id:88,role:'student',name:'Collections Tester'};
  const course={id:1,title:'Legwork Lab',slug:'legwork-lab',price:16000,guru_price:48000};
  const base={course_id:1,category:'Practice',kind:'Tutorial',level:'Beginner',duration:6,video_available:true};
  const purchased={...base,id:2,title:'First lesson',price:1500,free:false},free={...base,id:3,title:'Free demo',price:0,free:true};
  await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
  await page.setViewportSize({width:info.project.name.includes('mobile')?320:1024,height:800});
  for(const [path,json] of Object.entries({
   '/api/me':{user},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[purchased,free]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},
   '/api/dashboard':{enrollments:[],lessonAccess:[purchased.id],progress:[{lesson_id:purchased.id,completed:true}],mentorships:[],orders:[]}
  }))await page.route('**'+path,r=>r.fulfill({json}));
  await page.route('**/api/account/practice-collections',r=>r.fulfill({status:503,json:{error:'Device-only fixture'}}));
  await page.goto('/#/account?tab=lessons');
  const root=page.locator('#practiceCollectionsMount'),summary=page.locator('summary').filter({hasText:new RegExp('^'+copy.title+'$')});
  const progress=page.locator('#studentLibraryMount .library-lesson-row').filter({hasText:purchased.title}).locator('.library-lesson-state.is-done');
  await expect(progress).toBeVisible();
  await expect(summary.first()).toBeVisible();
  await expect(root.locator('#collectionName')).toBeHidden();
  await summary.first().click();
  await expect(root.locator('#collectionName')).toBeVisible();
  await expect(summary).toHaveCount(1);
  await expect(root.getByText(copy.empty,{exact:true})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await root.locator('#collectionName').fill('Flow');
  await root.getByRole('button',{name:copy.create,exact:true}).click();
  await root.locator('#collectionRename').fill('Morning flow');
  await root.getByRole('button',{name:copy.rename,exact:true}).click();
  await expect(root.locator('#collectionPicker option:checked')).toHaveText('Morning flow');
  await root.locator('#collectionLesson').selectOption(String(purchased.id));
  await root.getByRole('button',{name:copy.add,exact:true}).click();
  const cardLink=root.getByRole('link',{name:purchased.title});
  await expect(cardLink).toHaveAttribute('href','#/study/'+purchased.id);
  await page.locator('[data-library-filter-open]').click();await page.locator('[data-library-filter=purchased]').click();
  await expect(page.locator('#studentLibraryMount .library-lesson-row')).toHaveCount(1);
  await expect(cardLink).toBeVisible();
  await expect(progress).toBeVisible();
  await page.reload();
  await expect(root.locator('#collectionName')).toBeHidden();
  await summary.click();
  await expect(cardLink).toBeVisible();
  await root.getByRole('button',{name:copy.remove+' '+purchased.title,exact:true}).click();
  await expect(cardLink).toHaveCount(0);
  page.once('dialog',dialog=>dialog.accept());
  await root.getByRole('button',{name:copy.delete,exact:true}).click();
  await expect(root.getByText(copy.empty,{exact:true})).toBeVisible();
  await expect(progress).toBeVisible();
 });
}

for(const remoteChange of [false,true])test('sync response preserves a focused collection rename draft: '+remoteChange,async({page})=>{
 const collections=[{id:1,name:'Floorwork',lessons:[]}];
 await page.addInitScript(collections=>{
  localStorage.setItem('legwork_lang','en');
  localStorage.setItem('legwork_practice_v1_88_collections',JSON.stringify({collections,syncRevision:1,syncPending:false}));
 },collections);
 for(const [path,json] of Object.entries({
  '/api/me':{user:{id:88,role:'student',name:'Test'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},
  '/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]}
 }))await page.route('**'+path,r=>r.fulfill({json}));
 let release;const gate=new Promise(resolve=>{release=resolve});
 await page.route('**/api/account/practice-collections',async route=>{await gate;await route.fulfill({json:{collections:remoteChange?[...collections,{id:2,name:'Other collection',lessons:[]}]:collections,revision:remoteChange?2:1}})});
 await page.goto('/#/account?tab=lessons');
 await page.locator('summary').filter({hasText:/^My collections$/}).first().click();
 const input=page.locator('#collectionRename');
 try{await expect(input).toHaveValue('Floorwork');await input.fill('My unsaved draft')}finally{release()}
 await expect(page.getByText('Synced with your account',{exact:true})).toBeVisible();
 await expect(input).toHaveValue('My unsaved draft');await expect(input).toBeFocused();
 if(remoteChange)await expect(page.locator('#collectionPicker option')).toHaveCount(2);
});
