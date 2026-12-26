import {test,expect} from '@playwright/test';
test('Catalog action names identify the exact product and survive save and bag state changes',async({page})=>{
 const title='Fixture <" & waves',other='Fixture turns',free='Fixture free class',bundle='Fixture bundle';
 const item=(id,title,free=false)=>({id,title,price:free?0:1500,free,level:'Beginner',kind:'Element',category:'Legwork',duration:12,playback_ready:true});
 const lessons=[item(25,title),item(26,other),item(27,free,true)],bundles=[{id:90,title:bundle,price:2500,lesson_ids:[25,26],direction:'Legwork'}];
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',route=>{
  const data={'/api/me':{user:null},'/api/courses':{courses:[]},'/api/lessons':{lessons},'/api/bundles':{bundles},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  const path=new URL(route.request().url()).pathname;
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/shop');
 const navigation=page.getByRole('navigation',{name:'Primary navigation',exact:true}),menu=page.locator('#menuBtn');
 if(await menu.isVisible()){
  await expect(navigation).toBeHidden();await menu.click();await expect(menu).toHaveAttribute('aria-expanded','true');await expect(navigation).toBeVisible();
  await menu.click();await expect(menu).toHaveAttribute('aria-expanded','false');await expect(navigation).toBeHidden();
 }else await expect(navigation).toBeVisible();
 const cards=page.locator('.shop-results-grid .public-catalog-card'),card=cards.filter({has:page.getByRole('heading',{name:title,exact:true})});
 await expect(card).toHaveCount(1);
 const save=card.getByRole('button',{name:'Save class: '+title,exact:true});
 await expect(save).toBeVisible();await save.click();
 await expect(card.getByRole('button',{name:'Remove from saved: '+title,exact:true})).toHaveAttribute('aria-pressed','true');
 await card.getByRole('button',{name:'Remove from saved: '+title,exact:true}).click();
 await expect(save).toHaveAttribute('aria-pressed','false');
 await expect(cards.getByRole('button',{name:'Add to bag: '+other,exact:true})).toBeVisible();
 await expect(cards.getByRole('link',{name:'Open class: '+free,exact:true})).toBeVisible();
 // Bundle may be in its own catalog filter; its distinct action remains named.
 await expect(page.locator('.public-catalog-card').filter({has:page.getByRole('heading',{name:bundle,exact:true})}).getByRole('button',{name:'Add to bag: '+bundle,exact:true})).toBeVisible();
 await card.getByRole('button',{name:'Add to bag: '+title,exact:true}).click();
 await expect(page.locator('#cartDrawer')).not.toHaveClass(/open/);await expect(page.locator('#toast')).toContainText('Lesson added to bag');
 await expect(card.getByRole('button',{name:'In bag · View bag: '+title,exact:true})).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_cart')))).toEqual([25]);
 expect(await cards.locator('a button,a a,button a,button button').count()).toBe(0);
 await page.goto('/#/lesson/25');
 await expect(page.getByRole('navigation',{name:'Lesson navigation',exact:true})).toBeVisible();
 await expect(page.locator('#app .lesson-detail-purchase h1')).toHaveText(title);
 await expect(page.locator('aside.lesson-detail-purchase')).toHaveCount(0);
});
