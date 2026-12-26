import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Fixture course',active:1,price:16000,guru_price:48000};
const lessons=[{id:41,title:'Fixture class one',course_id:1,price:1000,published:1,playback_ready:true,free:false},{id:42,title:'Fixture class two',course_id:1,price:1000,published:1,playback_ready:true,free:false}];
async function fixture(page,{malformedEdit=false,holdDisable=false}={}){
 let bundle=null,reads=0,holdRead=false,releaseRead,releasePatch,oldSettled=false,patchSeen=false;const writes=[];
 const readGate=new Promise(resolve=>releaseRead=resolve),patchGate=new Promise(resolve=>releasePatch=resolve);
 const publicRows=()=>bundle?.active?[{...bundle}]:[];
 const inventory=()=>bundle?[{...bundle,lesson_count:2,contents:lessons,savings:500,sales:0,revenue:0,locked_orders:0}]:[];
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('https://**',route=>route.abort());
 await page.route('**/api/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname,method=req.method();
  if(path==='/api/bundles'&&method==='GET'){
   reads++;const snapshot=publicRows();
   if(holdRead){holdRead=false;await readGate;try{await route.fulfill({json:{bundles:snapshot}})}catch{}finally{oldSettled=true}return}
   return route.fulfill({json:{bundles:snapshot}});
  }
  if(path==='/api/admin/bundles'&&method==='POST'){
   const body=req.postDataJSON();writes.push({path,method,body});bundle={...body,id:90,active:true};
   return route.fulfill({status:201,json:{id:90}});
  }
  if(path==='/api/admin/bundles/90'&&method==='PATCH'){
   const body=req.postDataJSON();writes.push({path,method,body});
   if(malformedEdit&&body.title){malformedEdit=false;return route.fulfill({json:{}})}
   if(holdDisable&&body.active===false){
    holdRead=true;patchSeen=true;await patchGate;
    bundle={...bundle,active:false};return route.fulfill({json:{ok:true}});
   }
   bundle={...bundle,...body};return route.fulfill({json:{ok:true}});
  }
  const data={'/api/me':{user:{id:900,role:'admin',name:'Fixture owner'}},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/admin/overview':{users:[],orders:[],mentorships:[],courses:[course],lessons},'/api/admin/studio/bundles':{bundles:inventory()}};
  return method==='GET'&&Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 return {reads:()=>reads,writes,patchSeen:()=>patchSeen,oldSettled:()=>oldSettled,releasePatch,releaseRead};
}
const card=(page,title)=>page.locator('.shop-results-grid .public-catalog-card').filter({has:page.getByRole('heading',{name:title,exact:true})});
async function create(page){
 const view=page.locator('#studioBundles');
 await view.getByRole('button',{name:'Create bundle',exact:true}).click();
 const dialog=view.getByRole('dialog',{name:'Create bundle',exact:true}),form=dialog.locator('form');
 await form.locator('[name=title]').fill('Fixture bundle');await form.locator('[name=slug]').fill('fixture-bundle');
 for(const id of [41,42])await form.locator('[name=lessons][value="'+id+'"]').check();
 await form.locator('[name=original]').fill('20');await form.locator('[name=price]').fill('15');
 page.once('dialog',d=>d.accept());await form.getByRole('button',{name:'Create bundle',exact:true}).click();
 await expect(dialog).toHaveCount(0);await expect(view.locator('[data-bundle="90"]')).toHaveText('Fixture bundle');
 return view;
}
test('Confirmed bundle create and edit refresh the same-tab public catalog, malformed success does not',async({page})=>{
 const f=await fixture(page,{malformedEdit:true});
 await page.goto('/#/admin/bundles');await create(page);
 await page.evaluate(()=>location.hash='#/shop');
 await expect(card(page,'Fixture bundle')).toBeVisible();await expect(card(page,'Fixture bundle').locator('.public-catalog-price')).toHaveText('$15');
 expect(f.reads()).toBe(2);
 await page.evaluate(()=>location.hash='#/admin/bundles');
 const view=page.locator('#studioBundles');await view.locator('[data-edit="90"]').click();
 const dialog=view.getByRole('dialog',{name:'Edit bundle',exact:true});
 await dialog.locator('[name=title]').fill('Fixture revised bundle');await dialog.getByRole('button',{name:'Save changes'}).click();
 await expect(dialog.locator('[role=alert]')).toContainText('Could not confirm the bundle changes');
 await expect(dialog.locator('[name=title]')).toHaveValue('Fixture revised bundle');
 expect(f.writes).toHaveLength(2);expect(f.reads()).toBe(2);
 await dialog.getByRole('button',{name:'Save changes'}).click();await expect(dialog).toHaveCount(0);
 await expect(view.locator('[data-bundle="90"]')).toHaveText('Fixture revised bundle');
 await page.evaluate(()=>location.hash='#/shop');
 await expect(card(page,'Fixture revised bundle')).toBeVisible();await expect(card(page,'Fixture bundle')).toHaveCount(0);
 expect(f.reads()).toBe(3);expect(f.writes).toHaveLength(3);
});
test('A retired bundle read cannot restore a bundle after confirmed availability change',async({page})=>{
 const f=await fixture(page,{holdDisable:true});
 await page.goto('/#/admin/bundles');const view=await create(page);
 try{
  await view.locator('[data-bundle="90"]').click();
  page.once('dialog',d=>d.accept());await view.locator('[data-toggle]').click();
  await expect.poll(f.patchSeen).toBe(true);
  // Create invalidated the cache; Shop now waits for the still-old bundle read.
  await page.evaluate(()=>location.hash='#/shop');await expect.poll(f.reads).toBe(2);
  const confirmed=page.waitForResponse(r=>r.url().endsWith('/api/admin/bundles/90')&&r.request().method()==='PATCH');
  f.releasePatch();expect((await confirmed).ok()).toBeTruthy();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  f.releaseRead();await expect.poll(f.oldSettled).toBe(true);
  await expect(page.locator('.shop-results-grid')).toBeVisible();await expect(card(page,'Fixture class one')).toBeVisible();
  await expect(card(page,'Fixture bundle')).toHaveCount(0);expect(f.reads()).toBe(3);
  await page.evaluate(()=>location.hash='#/about');await expect(page.locator('.home-story')).toBeVisible();await page.evaluate(()=>location.hash='#/shop');
  await expect(card(page,'Fixture class one')).toBeVisible();await expect(card(page,'Fixture bundle')).toHaveCount(0);
  expect(f.reads()).toBe(3);expect(f.writes).toHaveLength(2);expect(f.writes[1].body).toEqual({active:false});
 }finally{f.releasePatch();f.releaseRead()}
});
