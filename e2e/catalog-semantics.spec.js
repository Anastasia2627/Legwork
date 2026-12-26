import {test,expect} from '@playwright/test';
for(const width of [320,390,1440])test('Visible filter cue and single readable lesson level at '+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const lessons=[{id:25,title:'Fixture pole technique',price:1500,free:false,playback_ready:true,level:'Beginner',equipment:'Pole',duration:12},{id:26,title:'Fixture floor technique',price:1500,free:false,playback_ready:true,level:'Intermediate',equipment:'Floor',duration:10}];
  const data={'/api/me':{user:null},'/api/courses':{courses:[]},'/api/lessons':{lessons},'/api/bundles':{bundles:[{id:90,title:'Fixture bundle',price:2500,lesson_ids:[25,26]}]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/shop');
 const button=page.locator('#shopFiltersToggle'),hint=page.locator('#shopFilterHint'),card=page.locator('.public-catalog-card').filter({hasText:'Fixture pole technique'});
 if(width<1000)await expect(button).toBeVisible();else await expect(page.locator('#shopFilterPanel')).toBeVisible();await expect(button).toContainText('Filters');await expect(hint).toContainText('Equipment');await expect(button).toHaveAttribute('aria-describedby','shopFilterHint');
 await expect(card.locator('.lesson-catalog-meta')).toContainText('Pole');await expect(card.locator('.public-catalog-level')).toHaveCount(0);
 await expect(page.locator('.public-catalog-card').filter({hasText:'Fixture bundle'}).locator('.lesson-catalog-meta')).toContainText('2 classes');
 if(width<1000)await button.click();await page.locator('#shopFilterPanel [data-shop-filter=equipment][data-shop-value=Pole]').click();
 await expect(page).toHaveURL(/equipment=Pole/);await expect(page.locator('.public-catalog-card')).toHaveCount(1);
 if(width<1000){await page.keyboard.press('Escape');await expect(button).toBeFocused();}else await expect(page.locator('#shopFilterPanel')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
