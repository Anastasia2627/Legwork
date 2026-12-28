import {test,expect} from '@playwright/test';

const lesson=(id,extra={})=>({id,course_id:1,title:'Technique '+id,price:1250,free:false,playback_ready:true,kind:'Element',category:'Legwork',level:'Beginner',duration:12,equipment:'Pole',...extra});
const lessons=Array.from({length:24},(_,i)=>lesson(i+1,i%2?{equipment:'Floor',level:'Advanced',title:'Floor technique '+(i+1)}:{}));
const free=lesson(25,{title:'Free preview',free:true,price:0,duration:null}),unready=lesson(26,{title:'Not ready preview',free:true,price:0,playback_ready:false,duration:null});
const unknown=lesson(27,{title:'Unknown runtime',duration:null,equipment:''});
const bundle={id:90,title:'Technique bundle',price:2200,lesson_ids:[1,3],direction:'Legwork'};
async function fixture(page,{lang='en',student=false,fail=false,savedIds=[]}={}){
 await page.addInitScript(l=>localStorage.setItem('legwork_lang',l),lang);
 let failed=fail,writes=0,savedChanges=0;const saved=new Set(savedIds);
 const user=student?{id:80,role:'student',name:'Fixture student'}:null;
 const catalog=[...lessons,free,unready,unknown];
 await page.route('**/api/**',r=>{
  const path=new URL(r.request().url()).pathname,method=r.request().method();
  if(method!=='GET'&&(/^\/api\/(orders|payments|auth)/.test(path)))writes++;
  if(path==='/api/account/saved-classes'){if(method==='POST')for(const [id,active] of r.request().postDataJSON().changes||[]){savedChanges++;active?saved.add(id):saved.delete(id)}return r.fulfill({json:{ids:[...saved]}})}
  if(path==='/api/lessons'&&failed)return r.fulfill({status:503,json:{error:'Unavailable fixture'}});
  const data={'/api/me':{user},'/api/courses':{courses:[{id:1,title:'Legwork Lab',slug:'legwork-lab',price:16000,guru_price:36000}]},'/api/lessons':{lessons:catalog},'/api/bundles':{bundles:[bundle]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/dashboard':{enrollments:[],lessonAccess:[1],progress:[],orders:[],mentorships:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/account/activity':{ok:true},'/api/account/notifications':{items:[]}};
  return Object.hasOwn(data,path)?r.fulfill({json:data[path]}):r.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 return {recover:()=>failed=false,writes:()=>writes,savedChanges:()=>savedChanges};
}

test('300ms query debounce keeps the same input and category actions preserve search and sort',async({page})=>{
 await fixture(page);await page.goto('/#/shop');
 const input=page.locator('#shopSearch'),grid=page.locator('.shop-results-grid'),sort=page.locator('#shopSort');
 await expect(grid.locator('article')).toHaveCount(27);
 await input.evaluate(el=>window.__shopInput=el);
 await input.fill('Floor');await expect(page.locator('#shopSearchClear')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>location.hash)).toContain('q=Floor');
 await expect(grid.locator('article')).toHaveCount(12);
 expect(await input.evaluate(el=>el===window.__shopInput)).toBe(true);await expect(input).toBeFocused();
 await sort.focus();await sort.selectOption('title');await expect(sort).toBeFocused();
 await page.locator('.shop-category-links [data-shop-category=free]').click();
 await expect(input).toHaveValue('Floor');await expect(sort).toHaveValue('title');
 await expect(grid.locator('.shop-empty')).toBeVisible();
 await page.locator('#shopSearchClear').click();await expect(grid.locator('h3')).toHaveText(['Free preview']);await expect(input).toBeFocused();
 await expect(page.locator('.shop-category-links [data-shop-category=free]')).toHaveAttribute('aria-current','page');
 await expect(page.locator('#shopSearchApply')).toHaveCount(0);
});

test('Filter panel persists selections, chips and sort through detail back and browser history',async({page})=>{
 await fixture(page);await page.setViewportSize({width:390,height:820});await page.goto('/#/shop?q=Technique&sort=title');
 const toggle=page.locator('#shopFiltersToggle'),panel=page.locator('#shopFilterPanel');
 await toggle.click();await expect(panel).toHaveAttribute('role','dialog');await expect(panel).toHaveAttribute('aria-modal','true');
 await expect(page.locator('.shop-heading')).toHaveAttribute('inert','');
 await expect(page.locator('#shopFiltersClose')).toBeFocused();
 await page.keyboard.press('Shift+Tab');await expect(page.locator('#shopFiltersResults')).toBeFocused();
 const control=panel.locator('[data-shop-filter=equipment][data-shop-value=Pole]');
 await control.click();await expect(control).toHaveAttribute('aria-pressed','true');await expect(control).toBeFocused();
 await expect(toggle).toHaveAccessibleName('Filters (1)');
 await page.keyboard.press('Escape');await expect(toggle).toBeFocused();await expect(page.locator('.shop-heading')).not.toHaveAttribute('inert','');
 await expect(page.locator('.shop-active-filters [data-shop-filter=equipment]')).toBeVisible();
 const hash=await page.evaluate(()=>location.hash),card=page.locator('.shop-results-grid h3 a').nth(10);
 await card.scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY);expect(y).toBeGreaterThan(150);
 await card.click();await expect(page.locator('.lesson-detail-purchase h1')).toBeVisible();
 await page.locator('.lesson-breadcrumbs a[data-catalog-return]').click();
 await expect(page).toHaveURL(new RegExp(hash.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$'));
 await expect.poll(async()=>Math.abs(await page.evaluate(()=>scrollY)-y)).toBeLessThan(60);
 await expect(page.locator('#shopSearch')).toHaveValue('Technique');await expect(page.locator('#shopSort')).toHaveValue('title');
 await card.click();await expect(page.locator('.lesson-detail-purchase h1')).toBeVisible();await page.goBack();
 await expect(page.locator('#shopSearch')).toHaveValue('Technique');await expect(page.locator('.shop-active-filters [data-shop-filter=equipment]')).toBeVisible();
 await page.setViewportSize({width:1440,height:900});
 await expect(panel).toBeHidden();await expect(toggle).toBeVisible();await toggle.click();await expect(panel).toHaveAttribute('role','dialog');await expect(panel).not.toHaveAttribute('inert','');
 await panel.locator('[data-shop-clear]').click();await page.keyboard.press('Escape');await expect(toggle).toBeFocused();
 await expect(page.locator('.shop-active-filters [data-shop-filter=equipment]')).toHaveCount(0);
 await expect(page.locator('#shopSearch')).toHaveValue('Technique');await expect(page.locator('#shopSort')).toHaveValue('title');
});

test('Pending clear before detail navigation saves the actual empty query and returns safely',async({page})=>{
 await fixture(page);await page.goto('/#/shop?q=Technique&sort=title');
 const input=page.locator('#shopSearch');await expect(input).toBeVisible();
 await page.evaluate(()=>{const input=document.querySelector('#shopSearch');input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.shop-results-grid h3 a').click()});
 await expect(page.locator('.lesson-detail-purchase h1')).toBeVisible();
 await page.locator('.lesson-breadcrumbs a[data-catalog-return]').click();
 await expect(page).toHaveURL(/#\/shop\?sort=title$/);await expect(input).toHaveValue('');
});

test('Cart, owned, unavailable, free and missing data actions preserve existing saved data without catalog favorites',async({page})=>{
 const f=await fixture(page,{student:true,savedIds:[3]});await page.setViewportSize({width:320,height:740});await page.goto('/#/shop');
 const card=id=>page.locator('[data-shop-card="lesson:'+id+'"]');
 await expect(card(1).locator('.public-catalog-action')).toHaveAttribute('href','#/study/1');
 await expect(card(25).locator('.public-catalog-action')).toHaveAttribute('href','#/study/25');
 await expect(card(26)).toHaveCount(0);
 await expect(card(27).locator('.lesson-catalog-meta')).toHaveCount(0);
 const paid=card(3),before=await paid.boundingBox();await expect(page.locator('.shop-main [data-practice-save]')).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_practice_v1_80')||'{}').saved)).toEqual([3]);
 await paid.locator('[data-cart]').click();await expect(paid.locator('[data-cart]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#cartDrawer')).not.toHaveClass(/open/);await expect(page.locator('#toast')).toContainText('Lesson added to bag');
 const after=await paid.boundingBox();expect(after.width).toBeCloseTo(before.width,0);expect(after.height).toBeCloseTo(before.height,0);
 await expect(paid.locator('h3 a')).toHaveAttribute('href','#/lesson/3');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_cart')))).toEqual([3]);
 await page.locator('#cartBtn').click();await expect(page.locator('.cart-item-price')).toHaveText('$12.50');
 expect(f.writes()).toBe(0);expect(f.savedChanges()).toBe(0);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_practice_v1_80')).saved)).toEqual([3]);
});

test('API failure retry restores truthful catalog and no image or video is fabricated',async({page})=>{
 const f=await fixture(page,{fail:true});await page.goto('/#/shop');
 await expect(page.locator('#app')).toContainText('Classes are temporarily unavailable');
 await expect(page.locator('.shop-results-grid')).toHaveCount(0);f.recover();
 await page.locator('[data-catalog-retry]').click();
 await expect(page.locator('.shop-results-grid article')).toHaveCount(27);
 await expect(page.locator('.shop-results-grid img,.shop-results-grid iframe,.shop-results-grid video')).toHaveCount(0);
 await expect(page.locator('.public-catalog-fallback').first()).toBeVisible();expect(f.writes()).toBe(0);
});

for(const [lang,title,filters,freeLabel] of [['es','Videoclases','Filtros','Gratis'],['en','Video lessons','Filters','Free']])test('Catalog translations and original titles survive updates in '+lang,async({page})=>{
 await fixture(page,{lang});await page.setViewportSize({width:390,height:820});await page.goto('/#/shop');
 await expect(page.locator('.shop-heading h1')).toHaveText(title);await expect(page.locator('#shopFiltersToggle')).toHaveAccessibleName(filters);
 await page.locator('.shop-category-links [data-shop-category=free]').click();
 await expect(page.locator('.shop-results-grid h3')).toHaveText(['Free preview']);await expect(page.locator('.shop-results-grid .public-catalog-price')).toHaveText(freeLabel);
 await expect(page.locator('.shop-results-grid')).not.toContainText('Duration not listed');
 await page.locator('#shopFiltersToggle').click();await expect(page.locator('#shopFiltersResults')).toContainText(lang==='en'?'View results':'Ver resultados');
});

for(const width of [390,1440])test('Sparse real-shaped catalog offers only equipment at '+width,async({page})=>{
 await fixture(page);await page.setViewportSize({width,height:820});
 const sparse=Array.from({length:17},(_,i)=>lesson(i+1,{category:'Legwork',kind:'Element',teacher:'One teacher',level:'',equipment:'Any support',duration:0}));
 const demo=lesson(24,{title:'Free lesson',free:true,price:0,level:'',equipment:'Pole',teacher:'One teacher',duration:11});
 const notReady=lesson(25,{playback_ready:false,category:'Warm-up',kind:'Warm-up',level:'Beginner',equipment:'Any support',duration:10});
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:[...sparse,demo,notReady]}}));await page.route('**/api/bundles',r=>r.fulfill({json:{bundles:[]}}));
 await page.goto('/#/shop');const toggle=page.locator('#shopFiltersToggle'),panel=page.locator('#shopFilterPanel');
 await expect(toggle).toBeVisible();await expect(panel).toBeHidden();await toggle.click();
 await expect(panel.locator('.shop-filter-group legend')).toHaveText(['Equipment']);
 await expect(panel.locator('[data-shop-filter=equipment]')).toHaveCount(2);
 await panel.locator('[data-shop-filter=equipment][data-shop-value=Pole]').click();await expect(toggle).toHaveAccessibleName('Filters (1)');
 await page.keyboard.press('Escape');await expect(page.locator('.shop-results-grid h3')).toHaveText(['Free lesson']);
 await page.locator('.shop-active-filters [data-shop-filter=equipment]').click();await expect(page.locator('.shop-results-grid article')).toHaveCount(18);
 await page.locator('.shop-category-links [data-shop-category=free]').click();await expect(page.locator('.shop-active-filters [data-shop-filter=free]')).toHaveCount(0);
 await expect(toggle).toHaveAccessibleName('Filters');
});

test('No differentiating facets means no filter control; legacy deep links and empty tabs remain reversible',async({page})=>{
 await fixture(page);await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:[lesson(1)]}}));await page.route('**/api/bundles',r=>r.fulfill({json:{bundles:[]}}));
 await page.goto('/#/shop');const toggle=page.locator('#shopFiltersToggle');await expect(toggle).toBeHidden();
 await expect(page.locator('.shop-category-links [data-shop-category=kind],.shop-category-links [data-shop-category=free]')).toHaveCount(0);
 await page.goto('/#/shop?kind=Bundle');
 await expect(page.locator('.shop-empty')).toBeVisible();
 await page.locator('.shop-empty a').click();await expect(page.locator('.shop-results-grid h3')).toHaveText(['Technique 1']);
 await page.goto('/#/shop?level=Advanced');await expect(toggle).toBeVisible();
 await toggle.click();await expect(page.locator('#shopFilterPanel [data-shop-filter=level][data-shop-value=Advanced]')).toHaveAttribute('aria-pressed','true');
 await page.locator('#shopFilterPanel [data-shop-filter=level][data-shop-value=Advanced]').click();
 await expect(page.locator('#shopFilterPanel')).toBeHidden();await expect(toggle).toBeHidden();await expect(page.locator('#shopSearch')).toBeFocused();
 await expect(page.locator('.shop-results-grid h3')).toHaveText(['Technique 1']);
});

test('Program order, breadcrumbs and active navigation stay aligned across smartphone and desktop',async({page})=>{
 await fixture(page);
 const preview={...free,title:'Lesson 8 · Technique (Free Demo)'};
 const full=lesson(8,{free_demo_id:preview.id});
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:[unready,preview,full]}}));
 await page.route('**/api/bundles',r=>r.fulfill({json:{bundles:[{...bundle,lesson_ids:[8,26]}]}}));
 const active=page.locator('#nav a[aria-current=page],.footer-links a[aria-current=page]');
 await page.goto('/#/course');
 await expect(active).toHaveText(['Legwork Lab','Legwork Lab']);
 await expect(page.locator('.course-curriculum-lesson')).toHaveCount(1);
 await expect(page.locator('.course-curriculum-lesson .lab-lesson-copy small')).toHaveText('Lesson 01');
 await expect(page.locator('.lab-hero .lab-demo-link')).toHaveAttribute('href','#/lesson/25');
 for(const width of [390,1440]){
  await page.setViewportSize({width,height:860});
  await page.goto('/#/shop');
  await expect(active).toHaveText(['Video lessons','Video lessons']);
  await expect(page.locator('.shop-results-grid article')).toHaveCount(2);
  await expect(page.locator('[data-shop-category=kind]')).toHaveCount(0);
  const card=page.locator('.shop-results-grid [data-shop-card="lesson:8"]');
  await expect(card.locator('.lesson-mark')).toHaveAttribute('data-mark','01');
  await card.locator('h3 a').click();
  await expect(page.locator('.lesson-detail-purchase h1')).toHaveText('Technique 8');
  await expect(active).toHaveText(['Video lessons','Video lessons']);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
});
