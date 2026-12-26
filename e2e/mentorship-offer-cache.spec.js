import {test,expect} from '@playwright/test';

async function fixture(page,{holdFirst=false}={}){
 const offers=[{package:'Basic',price_usd_cents:2500,turnaround_business_days:7,published:true},{package:'Deep',price_usd_cents:4000,turnaround_business_days:10,published:true}];
 let reads=0,release,settled=false;const held=new Promise(resolve=>release=resolve),writes=[];
 const publicOffer=o=>o.published?{...o}:{package:o.package,published:false,price_usd_cents:null,turnaround_business_days:null};
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('https://**',r=>r.abort());
 await page.route('**/api/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/api/mentorship/offers'){
   const snapshot=offers.map(publicOffer);reads++;
   if(holdFirst&&reads===1){await held;try{await route.fulfill({json:{offers:snapshot}})}catch{}finally{settled=true}return}
   return route.fulfill({json:{offers:snapshot}});
  }
  if(path.startsWith('/api/admin/mentorship/offers/')&&req.method()==='PATCH'){
   const pack=path.split('/').pop(),body=req.postDataJSON();writes.push({pack,body});
   if(pack==='Deep')return route.fulfill({json:{}}); // malformed success cannot confirm a save
   const offer=offers.find(o=>o.package===pack);Object.assign(offer,body);
   return route.fulfill({json:{ok:true,offer:publicOffer(offer)}});
  }
  const data={'/api/me':{user:{id:900,role:'admin',name:'Fixture owner'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/admin/overview':{users:[],orders:[],mentorships:[],courses:[],lessons:[]},'/api/admin/mentorship-queue':{requests:[],count:0,totals:{},has_more:false},'/api/admin/mentorship/offers':{offers:offers.map(o=>({...o}))}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 return {reads:()=>reads,writes,release,settled:()=>settled};
}
const card=(page,pack)=>page.locator('.mentor-public-plan').filter({has:page.getByRole('heading',{name:pack,exact:true})});
async function settings(page){
 await page.evaluate(()=>location.hash='#/admin/mentorship');
 await page.locator('[data-mentor-settings]').click();
 const dialog=page.getByRole('dialog',{name:'Mentorship settings'});
 await expect(dialog).toBeVisible();await dialog.locator('[data-package-tab=Basic]').click();
 return dialog;
}
async function save(page,dialog){
 page.once('dialog',d=>d.accept());await dialog.getByRole('button',{name:'Save changes'}).click();
}
test('Confirmed package change invalidates the same-tab public offer even when another package save is unconfirmed',async({page})=>{
 const f=await fixture(page);
 await page.goto('/#/mentorship');await expect(card(page,'Basic')).toContainText('$25');await expect(card(page,'Deep')).toContainText('$40');expect(f.reads()).toBe(1);
 const dialog=await settings(page);
 await dialog.locator('[data-offer=Basic] [name=published]').uncheck();
 await dialog.locator('[data-package-tab=Deep]').click();
 await dialog.locator('[data-offer=Deep] [name=price]').fill('45');
 await save(page,dialog);
 await expect(dialog.locator('[data-save-summary]')).toContainText('Some packages could not be saved');
 await expect(dialog.locator('[data-offer=Deep] .studio-offer-status')).toContainText('We could not confirm these terms were saved');
 await expect(dialog.locator('[data-offer=Deep] [name=price]')).toHaveValue('45');
 await expect(dialog.locator('[data-offer=Deep] .studio-offer-status')).not.toHaveText('Saved');
 expect(f.writes).toEqual([{pack:'Basic',body:{price_usd_cents:2500,turnaround_business_days:7,published:false}},{pack:'Deep',body:{price_usd_cents:4500,turnaround_business_days:10,published:true}}]);
 await dialog.locator('[data-package-tab=Basic]').click();await expect(dialog.locator('[data-offer=Basic] .studio-offer-status')).toHaveText('Saved');
 page.once('dialog',d=>d.accept());await dialog.locator('[data-close-settings]').click();await expect(dialog).toHaveCount(0);
 await page.evaluate(()=>location.hash='#/mentorship');
 await expect(card(page,'Basic')).toContainText('Price and turnaround confirmed by the school');
 await expect(card(page,'Deep')).toContainText('$40');expect(f.reads()).toBe(2);
 expect(f.writes).toHaveLength(2);
});
test('A retired public offer response cannot overwrite a newer same-tab refresh after a confirmed change',async({page})=>{
 const f=await fixture(page,{holdFirst:true});
 await page.goto('/#/mentorship',{waitUntil:'domcontentloaded'});
 try{
  await expect.poll(f.reads).toBe(1);
  const dialog=await settings(page);
  await dialog.locator('[data-offer=Basic] [name=published]').uncheck();
  await save(page,dialog);await expect(dialog).toHaveCount(0);
  expect(f.writes).toEqual([{pack:'Basic',body:{price_usd_cents:2500,turnaround_business_days:7,published:false}}]);
  await page.evaluate(()=>location.hash='#/mentorship');
  await expect(card(page,'Basic')).toContainText('Price and turnaround confirmed by the school');expect(f.reads()).toBe(2);
  f.release();await expect.poll(f.settled).toBe(true);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await expect(card(page,'Basic')).not.toContainText('$25');
  await page.evaluate(()=>location.hash='#/about');await expect(page.locator('.home-story')).toBeVisible();
  await page.evaluate(()=>location.hash='#/mentorship');
  await expect(card(page,'Basic')).toContainText('Price and turnaround confirmed by the school');expect(f.reads()).toBe(2);
  expect(f.writes).toHaveLength(1);
 }finally{f.release()}
});
