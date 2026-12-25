import {test,expect} from '@playwright/test';

const base={course_id:1,category:'Practice',kind:'Tutorial',duration:12,price:1500,free:false,playback_ready:true};
const lesson={...base,id:201,title:'Técnica de giro',level:'Beginner',equipment:'Pole',free:true,price:0};
const other={...base,id:202,title:'Floor routine',level:'Advanced',equipment:'Mat'};
const unknown={...base,id:203,title:'Unlisted metadata',duration:0,playback_ready:false};

async function mockCatalog(page,student=false){
 const user=student?{id:88,role:'student',name:'Library Tester'}:null;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 for(const [path,json] of Object.entries({
  '/api/me':{user},'/api/courses':{courses:[{id:1,title:'Legwork Lab',slug:'legwork-lab',price:16000,guru_price:48000}]},
  '/api/lessons':{lessons:[lesson,other,unknown]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/media':{assets:{}},
  '/api/dashboard':{enrollments:[],lessonAccess:[other.id],progress:[],mentorships:[],orders:[]}
 }))await page.route('**'+path,r=>r.fulfill({json}));
}

test('catalog cards show supplied level, duration and equipment without inventing missing values',async({page})=>{
 await page.setViewportSize({width:320,height:780});
 await mockCatalog(page);
 await page.goto('/#/shop');
 const cards=page.locator('.shop-results-grid .public-catalog-card');
 const card=cards.filter({hasText:lesson.title});
 const meta=card.locator('.lesson-catalog-meta');
 await expect(meta).toContainText('Beginner');
 await expect(meta).toContainText('12 min');
 await expect(meta).toContainText('Pole');
 const missing=cards.filter({hasText:unknown.title}).locator('.lesson-catalog-meta');
 await expect(missing).toHaveText('Duration not listed');
 await expect(card.getByRole('link',{name:lesson.title,exact:true})).toHaveAttribute('href','#/lesson/201');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});

test('library search matches accent-insensitive words and equipment without losing the search input',async({page})=>{
 await mockCatalog(page,true);
 await page.goto('/#/account?tab=lessons');
 const root=page.locator('#studentLibraryMount'),input=root.locator('#studentLibrarySearch'),cards=root.locator('.library-lesson-row');
 await expect(cards).toHaveCount(2);
 if(await root.locator('[data-library-search-toggle]').isVisible())await root.locator('[data-library-search-toggle]').click();
 await input.fill('giro tecnica');
 await expect(cards).toHaveCount(1);
 await expect(cards.first()).toContainText(lesson.title);
 await expect(input).toBeFocused();
 await input.fill('mat advanced');
 await expect(cards).toHaveCount(1);
 await expect(cards.first()).toContainText(other.title);
 await input.fill('not a matching class');
 await expect(cards).toHaveCount(0);
 await root.locator('[data-library-reset]').click();
 await expect(input).toHaveValue('');
 await expect(cards).toHaveCount(2);
});

test('Phone library keeps paid progress independent of free previews and opens search on demand',async({page})=>{
 await page.setViewportSize({width:320,height:780});
 await mockCatalog(page,true);
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[other.id],progress:[{lesson_id:other.id,completed:true}],mentorships:[],orders:[]}}));
 await page.goto('/#/account?tab=lessons');
 const root=page.locator('#studentLibraryMount'),input=root.locator('#studentLibrarySearch'),toggle=root.locator('[data-library-search-toggle]');
 await expect(root.locator('.library-lesson-row').filter({hasText:other.title}).locator('.library-lesson-state')).toHaveText('Completed');
 await expect(root.locator('.library-lesson-row').filter({hasText:lesson.title}).locator('.library-lesson-state')).toHaveText('Free class');
 await expect(root.locator('.library-lesson-state.is-done')).toHaveCount(1);
 await expect(input).toBeHidden();
 await toggle.click();await expect(input).toBeFocused();
 await input.fill('Floor routine');
 await expect(root.locator('.library-lesson-row')).toHaveCount(1);
 await toggle.click();await expect(input).toBeHidden();await expect(root.locator('.library-lesson-row')).toHaveCount(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});

test('beginner shortcut only points to a level with an available lesson',async({page})=>{
 await mockCatalog(page);
 let lessons=[{...lesson,playback_ready:false},other];
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons}}));
 await page.goto('/#/shop');
 await expect(page.locator('.shop-results-grid')).toBeVisible();
 const shortcut=page.getByRole('link',{name:'For beginners',exact:true});
 await expect(shortcut).toHaveCount(0);
 lessons=[...lessons,{...lesson,id:204,level:'Basic',title:'Ready basic lesson'}];
 await page.reload();
 await expect(shortcut).toHaveAttribute('href','#/shop?level=Basic');
 await shortcut.click();
 await expect(page.locator('.shop-results-grid .public-catalog-card').filter({hasText:'Ready basic lesson'})).toBeVisible();
});

test('Explore distinguishes owned, unavailable, and purchasable bundles',async({page})=>{
 await mockCatalog(page,true);
 const unlocked={...other,id:204,title:'Unowned class'};
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:[{...lesson,title:'Intro (Free Demo)'},other,unknown,unlocked]}}));
 const bundles=[[301,[201,202]],[302,[203]],[303,[204]],[304,[]]].map(([id,lesson_ids])=>({id,title:'Bundle '+id,price:2500,lesson_ids}));
 await page.route('**/api/bundles',r=>r.fulfill({json:{bundles}}));
 await page.goto('/#/account?tab=explore');
 const row=id=>page.locator('.student-explore-row').filter({has:page.getByRole('heading',{name:'Bundle '+id,exact:true})});
 await expect(page.locator('#studentExplore')).toBeVisible();
 await expect(row(301)).toContainText('In your library');await expect(row(301)).toHaveAttribute('href','#/account?tab=lessons');
 await page.locator('.student-explore-tab[data-explore-category=bundles]').click();
 for(const id of [302,304]){await expect(row(id)).toContainText('Video not available yet');await expect(row(id)).not.toHaveAttribute('aria-haspopup','dialog')}
 await expect(row(303)).toHaveAttribute('data-explore-purchase','bundle:303');
 await page.locator('.student-explore-tab[data-explore-category=classes]').click();
 await expect(page.locator('h3').filter({hasText:/^Intro$/}).first()).toBeVisible();
});

test('restored bag uses ownership already loaded for this catalog session',async({page})=>{
 await mockCatalog(page,true);
 await page.addInitScript(()=>localStorage.setItem('legwork_cart','[202]'));
 await page.goto('/#/shop');
 await expect(page.locator('.shop-results-grid')).toBeVisible();
 await page.locator('#cartBtn').click();
 await expect(page.locator('#cartRemoveOwned')).toBeVisible();
 await page.locator('#cartRemoveOwned').click();
 await expect(page.locator('#cartBody')).toContainText('Your bag is empty.');
});

test('fresh catalog access supersedes an older dashboard after an entitlement changes',async({page})=>{
 await mockCatalog(page,true);
 await page.addInitScript(()=>localStorage.setItem('legwork_cart','[202]'));
 let hasAccess=true;
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:hasAccess?[202]:[],progress:[],mentorships:[],orders:[]}}));
 await page.goto('/#/account?tab=explore');
 await expect(page.locator('#studentExplore')).toBeVisible();
 hasAccess=false;
 await page.evaluate(()=>location.hash='#/shop');
 await expect(page.locator('.shop-results-grid')).toBeVisible();
 await page.locator('#cartBtn').click();
 await expect(page.locator('#cartBody')).toContainText('Floor routine');
 await expect(page.locator('#cartRemoveOwned')).toHaveCount(0);
});
