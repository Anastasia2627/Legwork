import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:36000};
const otherCourse={id:2,slug:'second-fixture',title:'Second fixture course',price:16000,guru_price:36000};
const lesson=(id,extra={})=>({id,course_id:1,title:'Technique '+id,price:1500,free:false,playback_ready:true,category:'Legwork',kind:'Element',duration:0,equipment:'Any support',...extra});
const target=lesson(1,{title:'Technique 99 · An exceptionally long original lesson title for the full lesson detail',prerequisite_ids:[7],description:'A teacher-provided lesson description.'});
const paid=lesson(2,{title:'Related paid technique',price:1200}),free=lesson(3,{title:'Related free technique',free:true,price:0,duration:11}),owned=lesson(4,{title:'Related owned technique',price:1800}),invalid=lesson(5,{title:'Related missing price',price:null}),paused=lesson(6,{sale_paused:1}),prep=lesson(7,{title:'School-approved preparation'}),unready=lesson(8,{title:'Unready demo',playback_ready:false,free:true,price:0});
async function fixture(page,{lang='en',student=false,accessUnknown=false,rows=[target,paid,free,owned,invalid,paused,prep,unready]}={}){
 await page.addInitScript(l=>{localStorage.setItem('legwork_lang',l);localStorage.setItem('legwork_practice_v1_guest',JSON.stringify({saved:[2],recent:[],review:[],studied:[]}))},lang);
 let lessons=rows,orders=0,savedChanges=0;
 const requests=[],user=student?{id:90,role:'student',name:'Fixture student'}:null;
 await page.route('**/api/**',r=>{
  const path=new URL(r.request().url()).pathname,method=r.request().method();requests.push(path);
  if(method!=='GET'&&/^\/api\/(orders|payments|auth)/.test(path))orders++;
  if(path==='/api/account/saved-classes'){if(method==='POST')savedChanges+=(r.request().postDataJSON().changes||[]).length;return r.fulfill({json:{ids:[2]}})}
  if(path==='/api/dashboard'&&accessUnknown)return r.fulfill({status:503,json:{error:'Fixture unavailable'}});
  const data={'/api/me':{user},'/api/courses':{courses:[course,otherCourse]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/dashboard':{enrollments:[],lessonAccess:student?[1,4]:[],progress:[],mentorships:[],orders:[]},'/api/email/config':{enabled:true,registration_open:true,verification_required:false},'/api/account/practice-collections':{revision:0,collections:[]},'/api/account/notifications':{items:[]},'/api/learning/1':{lesson:{...target,content:{},completed:false,video_available:true},course:{...course,tier:'none'},syllabus:[]},'/api/learning/1/materials':{materials:[]},'/api/account/activity':{ok:true}};
  return Object.hasOwn(data,path)?r.fulfill({json:data[path]}):r.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 return {requests,orders:()=>orders,savedChanges:()=>savedChanges,change:newRows=>lessons=newRows};
}

test('Neutral replacement-ready cover and related cards stay honest and preserve purchase actions',async({page})=>{
 const f=await fixture(page);await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/#/lesson/1');
 const detail=page.locator('.lesson-detail-purchase'),related=page.locator('.lesson-related-catalog'),buy=detail.locator('[data-catalog-purchase="lesson:1"]');
 await expect(detail.locator('h1')).toHaveText(target.title);await expect(page.locator('.lesson-detail-layout')).toHaveClass(/has-lesson-media/);
 const frame=page.locator('.lesson-detail-media .lesson-landing-cover'),placeholder=frame.locator('.lesson-landing-placeholder');await expect(placeholder).toBeVisible();await expect(placeholder).toHaveAttribute('aria-hidden','true');
 await expect(frame.locator('img,a,button,video,.lesson-landing-locked')).toHaveCount(0);await expect(detail.locator('.lesson-media-notice')).toHaveCount(0);
 await expect(detail).not.toContainText('No public preview');
 await expect(detail.locator('.lesson-catalog-meta')).toHaveText('Any support');
 await expect(detail).not.toContainText('Duration not listed');await expect(detail).not.toContainText(course.title);
 await expect(detail.locator('.price')).toHaveText('$15');await expect(buy).toBeInViewport({ratio:1});
 await expect(page.locator('.lesson-membership a')).toHaveCount(1);await expect(page.locator('.lesson-membership a')).toHaveAccessibleName(course.title);
 await expect(page.locator('[aria-labelledby=lessonPreparationTitle] a')).toHaveText(prep.title);
 const cards=related.locator('[data-shop-card]');await expect(cards).toHaveCount(4);
 await expect(related.locator('[data-practice-save]')).toHaveCount(0);await expect(related).not.toContainText(course.title);
 expect(await related.locator('.public-catalog-cover').allTextContents()).toEqual(['','','','']);
 await expect(related.locator('a[href="#/lesson/7"],a[href="#/lesson/6"],a[href="#/lesson/8"]')).toHaveCount(0);
 const item=id=>related.locator('[data-shop-card="lesson:'+id+'"]');
 await expect(item(3).locator('.public-catalog-price')).toHaveText('Free');await expect(item(3).locator('.public-catalog-action')).toHaveAttribute('href','#/lesson/3');
 await expect(item(3).locator('.lesson-catalog-meta')).toContainText('11 min');
 await expect(item(5).locator('.public-catalog-action')).toHaveClass(/is-disabled/);await expect(item(5).locator('button,a')).toHaveCount(0);
 await item(2).locator('[data-cart]').click();
 await expect(page.locator('#cartDrawer')).not.toHaveClass(/open/);await expect(page.locator('#toast')).toContainText('Lesson added to bag');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_cart')))).toEqual([2]);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_practice_v1_guest')).saved)).toEqual([2]);
 await buy.focus();await page.keyboard.press('Enter');const sheet=page.getByRole('dialog',{name:target.title});
 await expect(sheet).toBeVisible();await expect(sheet.locator('.student-purchase-price')).toHaveText('$15');await page.keyboard.press('Escape');await expect(buy).toBeFocused();expect(f.orders()).toBe(0);
});

for(const [lang,notice,equipment,heading] of [
 ['en','No public preview','Any support','Related classes'],
 ['uk','Немає публічного прев’ю','Будь-яка опора','Схожі уроки'],
 ['es','Sin vista previa pública','Cualquier apoyo','Clases relacionadas']
])test('Lesson UI uses '+lang+' and never invents a missing duration',async({page})=>{
 await fixture(page,{lang});await page.goto('/#/lesson/1');
 await expect(page.locator('html')).toHaveAttribute('lang',lang);await expect(page.locator('.lesson-detail-purchase h1')).toHaveText(target.title);
 await expect(page.locator('.lesson-landing-placeholder')).toBeVisible();await expect(page.locator('.lesson-detail-purchase')).not.toContainText(notice);await expect(page.locator('.lesson-detail-purchase .lesson-catalog-meta')).toHaveText(equipment);
 await expect(page.locator('.lesson-related-catalog h2')).toHaveText(heading);await expect(page.locator('.lesson-related-catalog .public-catalog-price').first()).not.toContainText('Duration not listed');
});

test('Approved cover stays widescreen and failed image keeps the same decorative gray slot',async({page})=>{
 let broken=false;
 await fixture(page,{rows:[{...target,cover_url:'/assets/lesson-test-cover.svg'},paid]});
 await page.route('**/assets/lesson-test-cover.svg',r=>broken?r.fulfill({status:404,body:''}):r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#708090"/></svg>'}));
 await page.setViewportSize({width:390,height:844});await page.goto('/#/lesson/1');
 const cover=page.locator('.lesson-landing-cover'),img=cover.locator('img'),detail=page.locator('.lesson-detail-purchase');
 await expect(cover).toBeVisible();await expect.poll(()=>img.evaluate(i=>i.naturalWidth)).toBe(640);await expect(img).toBeVisible();
 await expect(page.locator('.lesson-detail-layout')).toHaveClass(/has-lesson-media/);
 await expect(cover.locator('.lesson-landing-placeholder')).toBeHidden();await expect(detail.locator('.lesson-media-notice')).toHaveCount(0);
 await expect(cover.locator('button,a,.lesson-landing-locked')).toHaveCount(0);
 const before=await cover.boundingBox(),ctaBefore=await detail.locator('[data-catalog-purchase]').boundingBox();
 broken=true;await page.reload();await expect(page.locator('.lesson-detail-media')).toHaveClass(/artwork-unavailable/);await expect(page.locator('.lesson-detail-layout')).toHaveClass(/has-lesson-media/);
 await expect(cover.locator('.lesson-landing-placeholder')).toBeVisible();await expect(img).toBeHidden();
 const after=await cover.boundingBox(),ctaAfter=await detail.locator('[data-catalog-purchase]').boundingBox();expect(Math.abs(before.width-after.width)).toBeLessThanOrEqual(1);expect(Math.abs(before.height-after.height)).toBeLessThanOrEqual(1);expect(Math.abs(ctaBefore.y-ctaAfter.y)).toBeLessThanOrEqual(1);
 await expect(detail.locator('.lesson-media-notice')).toHaveCount(0);await expect(detail.locator('.price')).toHaveText('$15');await expect(detail.locator('[data-catalog-purchase]')).toBeVisible();
});

test('An owned actual image replaces the decorative slot without layout shift or a fake play control while loading',async({page})=>{
 const f=await fixture(page,{student:true,rows:[{...target,cover_url:'/assets/lesson-delayed-cover.svg'},paid]});
 let release;const held=new Promise(resolve=>release=resolve);
 await page.route('**/assets/lesson-delayed-cover.svg',async r=>{await held;await r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#708090"/></svg>'})});
 try{
  await page.setViewportSize({width:390,height:844});await page.goto('/#/lesson/1',{waitUntil:'domcontentloaded'});
  const frame=page.locator('.lesson-landing-cover'),placeholder=frame.locator('.lesson-landing-placeholder'),image=frame.locator('img'),play=frame.locator('.lesson-landing-play'),cta=page.locator('.lesson-detail-purchase a[href="#/study/1"]');
  await expect(placeholder).toBeVisible();await expect(image).toBeHidden();await expect(play).toBeHidden();await expect(cta).toBeVisible();
  const before=await frame.boundingBox(),ctaBefore=await cta.boundingBox();
  release();await expect(image).toBeVisible();await expect(placeholder).toBeHidden();await expect(play).toBeVisible();await expect(play).toHaveAttribute('href','#/study/1');
  const after=await frame.boundingBox(),ctaAfter=await cta.boundingBox();expect(Math.abs(before.width-after.width)).toBeLessThanOrEqual(1);expect(Math.abs(before.height-after.height)).toBeLessThanOrEqual(1);expect(Math.abs(ctaBefore.y-ctaAfter.y)).toBeLessThanOrEqual(1);
  expect(f.requests.some(p=>p.startsWith('/api/learning/'))).toBe(false);expect(f.orders()).toBe(0);
 }finally{release()}
});

test('Owned and free actions are direct and saved data remains independent',async({page})=>{
 const f=await fixture(page,{student:true});await page.goto('/#/lesson/1');
 const detail=page.locator('.lesson-detail-purchase'),related=page.locator('.lesson-related-catalog');
 await expect(detail.locator('.lesson-landing-context')).toHaveText('In your library');await expect(detail.locator('.price,[data-catalog-purchase]')).toHaveCount(0);
 await expect(detail.locator('a[href="#/study/1"]')).toBeVisible();await expect(page.locator('.lesson-landing-placeholder')).toBeVisible();await expect(page.locator('.lesson-media-notice,.lesson-landing-play')).toHaveCount(0);
 await expect(related.locator('[data-shop-card="lesson:4"] .public-catalog-action')).toHaveAttribute('href','#/study/4');
 await expect(related.locator('[data-shop-card="lesson:3"] .public-catalog-action')).toHaveAttribute('href','#/study/3');
 await expect(related.locator('[data-practice-save]')).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('legwork_practice_v1_90')||'{}').saved)).toEqual([2]);
 await detail.locator('a[href="#/study/1"]').click();await expect(page).toHaveURL(/#\/study\/1$/);await expect(page.locator('#studyVideoHost .study-play-button')).toBeVisible();
 expect(f.orders()).toBe(0);expect(f.savedChanges()).toBe(0);expect(f.requests.some(p=>p.endsWith('/playback'))).toBe(false);
});

test('Free ready guest stays registration-only, unready/price unknown show no purchase',async({page})=>{
 const f=await fixture(page);await page.goto('/#/lesson/3');
 const detail=page.locator('.lesson-detail-purchase');
 await expect(detail.locator('.lesson-landing-context')).toHaveText('Free lesson');await expect(detail.locator('[data-landing-unlock="3"]')).toHaveCount(1);await expect(detail.locator('.price,[data-catalog-purchase]')).toHaveCount(0);
 await detail.locator('[data-landing-unlock="3"]').click();await expect(page).toHaveURL(/#\/register$/);await expect(page.locator('.auth-continuation')).toContainText(free.title);
 await page.goto('/#/lesson/8');await expect(page.locator('.public-state h1')).toHaveText('Video not available yet');await expect(page.locator('[data-catalog-purchase],[data-landing-unlock]')).toHaveCount(0);
 await page.goto('/#/lesson/5');await expect(detail).toContainText('Price not available yet');await expect(detail.locator('.price,[data-catalog-purchase]')).toHaveCount(0);
 expect(f.orders()).toBe(0);
});

test('Unknown ownership keeps direct and related purchases blocked',async({page})=>{
 const f=await fixture(page,{student:true,accessUnknown:true});await page.goto('/#/lesson/1');const detail=page.locator('.lesson-detail-purchase');
 await expect(detail.locator('.catalog-access-warning')).toBeVisible();await expect(detail.locator('.price,[data-catalog-purchase],a[href="#/study/1"]')).toHaveCount(0);
 await expect(page.locator('.lesson-related-catalog [data-cart]')).toHaveCount(0);
 await expect(page.locator('.lesson-related-catalog [data-shop-card="lesson:3"] .public-catalog-action')).toHaveAttribute('href','#/study/3');
 expect(f.orders()).toBe(0);
});

test('Filtered catalog origin and scroll survive opening a related lesson and a now-unavailable lesson',async({page})=>{
 const filler=Array.from({length:20},(_,i)=>lesson(100+i,{course_id:2,title:'Technique '+String(i).padStart(2,'0')}));
 const rows=[target,paid,free,owned,invalid,paused,prep,unready,...filler];const f=await fixture(page,{rows});
 await page.setViewportSize({width:390,height:844});await page.goto('/#/shop?q=Technique&sort=title');
 const link=page.locator('.shop-results-grid [data-shop-card="lesson:1"] h3 a');await link.scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY);expect(y).toBeGreaterThan(150);
 await link.click();await expect(page).toHaveURL(/#\/lesson\/1$/);
 await page.locator('.lesson-related-catalog [data-shop-card="lesson:3"] .public-catalog-cover').click();
 await expect(page).toHaveURL(/#\/lesson\/3$/);await expect(page.locator('.lesson-breadcrumbs a')).toHaveAttribute('href','#/shop?q=Technique&sort=title');
 await page.locator('.lesson-breadcrumbs a').click();await expect(page).toHaveURL(/#\/shop\?q=Technique&sort=title$/);
 await expect.poll(async()=>Math.abs(await page.evaluate(()=>scrollY)-y)).toBeLessThan(80);
 await link.click();await expect(page).toHaveURL(/#\/lesson\/1$/);f.change(rows.map(l=>l.id===1?{...l,playback_ready:false}:l));await page.reload();
 await expect(page.locator('.public-state h1')).toHaveText('Video not available yet');
 await expect(page.locator('.public-state-actions [data-catalog-return]')).toHaveAttribute('href','#/shop?q=Technique&sort=title');
 await page.locator('.public-state-actions [data-catalog-return]').click();await expect(page).toHaveURL(/#\/shop\?q=Technique&sort=title$/);
 expect(f.orders()).toBe(0);
});

test('Catalog origin is committed before the detail route can reload',async({page})=>{
 await page.addInitScript(()=>window.addEventListener('hashchange',event=>{
  if(location.hash!=='#/lesson/1'||sessionStorage.getItem('reload-catalog-origin-test')!=='1')return;
  sessionStorage.removeItem('reload-catalog-origin-test');event.stopImmediatePropagation();location.reload();
 },{capture:true}));
 const rows=[target,paid,free];const f=await fixture(page,{rows});
 await page.setViewportSize({width:390,height:844});await page.goto('/#/shop?q=Technique&sort=title');
 const link=page.locator('.shop-results-grid [data-shop-card="lesson:1"] h3 a');
 await expect(link).toBeVisible();
 f.change(rows.map(l=>l.id===1?{...l,playback_ready:false}:l));
 // Simulate reloading in the earliest same-document navigation notification,
 // before the normal route listener or its asynchronous work can persist state.
 await page.evaluate(()=>sessionStorage.setItem('reload-catalog-origin-test','1'));
 await link.click();
 await expect(page.locator('.public-state h1')).toHaveText('Video not available yet');
 await expect(page.locator('.public-state-actions [data-catalog-return]')).toHaveAttribute('href','#/shop?q=Technique&sort=title');
 await page.locator('.public-state-actions [data-catalog-return]').click();await expect(page).toHaveURL(/#\/shop\?q=Technique&sort=title$/);
 expect(f.orders()).toBe(0);
});

test('Catalog entries retain independent origin on browser back and forward, not on direct links',async({page})=>{
 const filler=Array.from({length:20},(_,i)=>lesson(100+i,{course_id:2,title:'Technique '+String(i).padStart(2,'0')}));
 const f=await fixture(page,{rows:[target,paid,free,...filler]});
 const origin='#/shop?q=Technique&sort=title';
 await page.setViewportSize({width:390,height:844});await page.goto('/'+origin);
 const link=page.locator('.shop-results-grid [data-shop-card="lesson:1"] h3 a');await link.scrollIntoViewIfNeeded();
 await link.click();await expect(page.locator('.lesson-breadcrumbs a')).toHaveAttribute('href',origin);
 const saved=await page.evaluate(()=>history.state.legworkCatalogOrigin.view);
 expect(saved.hash).toBe(origin);expect(saved.y).toBeGreaterThan(150);
 await page.locator('.lesson-related-catalog [data-shop-card="lesson:3"] .public-catalog-cover').click();await expect(page).toHaveURL(/#\/lesson\/3$/);
 await page.reload();await expect(page.locator('.lesson-breadcrumbs a')).toHaveAttribute('href',origin);
 expect(await page.evaluate(()=>history.state.legworkCatalogOrigin)).toEqual({target:'#/lesson/3',view:saved});
 await page.goBack();await expect(page).toHaveURL(/#\/lesson\/1$/);await expect(page.locator('.lesson-breadcrumbs a')).toHaveAttribute('href',origin);
 expect(await page.evaluate(()=>history.state.legworkCatalogOrigin)).toEqual({target:'#/lesson/1',view:saved});
 await page.goBack();await expect(page).toHaveURL(/#\/shop\?q=Technique&sort=title$/);
 await expect.poll(async()=>Math.abs(await page.evaluate(()=>scrollY)-saved.y)).toBeLessThan(80);
 await page.goForward();await expect(page).toHaveURL(/#\/lesson\/1$/);await expect(page.locator('.lesson-breadcrumbs a')).toHaveAttribute('href',origin);
 await page.goForward();await expect(page).toHaveURL(/#\/lesson\/3$/);await expect(page.locator('.lesson-breadcrumbs a')).toHaveAttribute('href',origin);
 await page.goto('/#/lesson/2');await expect(page.locator('.lesson-detail-purchase h1')).toHaveText(paid.title);
 await expect(page.locator('.lesson-breadcrumbs a')).toHaveAttribute('href','#/shop');
 await expect(page.locator('.lesson-breadcrumbs [data-catalog-return]')).toHaveCount(0);
 expect(f.orders()).toBe(0);
});

test('Catalog history does not intercept same-hash, modified, redirected or canceled link activation',async({page})=>{
 const f=await fixture(page,{rows:[target,paid,free]});
 await page.goto('/#/shop?q=Technique&sort=title');
 await page.locator('.shop-results-grid [data-shop-card="lesson:1"] h3 a').click();
 await expect(page.locator('.lesson-breadcrumbs a')).toHaveAttribute('href','#/shop?q=Technique&sort=title');
 const link=page.locator('.lesson-related-catalog [data-shop-card="lesson:3"] .public-catalog-cover');
 // Observe whether the app intercepted each activation before suppressing its
 // native browser action. Avoid creating real popups/downloads in this fixture.
 const results=await link.evaluate(anchor=>{
  const cases=[{href:location.hash},{init:{ctrlKey:true}},{init:{metaKey:true}},{init:{shiftKey:true}},{init:{altKey:true}},{init:{button:1}},{target:'_blank'},{target:'named-window'},{download:true},{canceled:true}];
  return cases.map(c=>{
   const original=anchor.getAttribute('href'),originalTarget=anchor.getAttribute('target');
   if(c.href)anchor.setAttribute('href',c.href);
   if(c.target)anchor.setAttribute('target',c.target);
   if(c.download)anchor.setAttribute('download','');
   const before=location.hash,length=history.length,state=JSON.stringify(history.state);let prevented;
   if(c.canceled)window.addEventListener('click',e=>e.preventDefault(),{capture:true,once:true});
   document.addEventListener('click',e=>{prevented=e.defaultPrevented;e.preventDefault()},{once:true});
   anchor.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,...c.init}));
   anchor.setAttribute('href',original);
   if(originalTarget===null)anchor.removeAttribute('target');else anchor.setAttribute('target',originalTarget);
   anchor.removeAttribute('download');
   return{prevented,expected:!!c.canceled,unchanged:location.hash===before&&history.length===length&&JSON.stringify(history.state)===state};
  });
 });
 for(const result of results){expect(result.prevented).toBe(result.expected);expect(result.unchanged).toBe(true)}
 const length=await page.evaluate(()=>history.length);
 await link.click();await expect(page).toHaveURL(/#\/lesson\/3$/);
 expect(await page.evaluate(()=>history.length)).toBe(length+1);expect(f.orders()).toBe(0);
});

test('Catalog retains normal hash navigation if the history push cannot be committed',async({page})=>{
 const f=await fixture(page,{rows:[target,paid,free]});
 const origin='#/shop?q=Technique&sort=title';
 await page.goto('/'+origin);
 const link=page.locator('.shop-results-grid [data-shop-card="lesson:1"] h3 a');
 await expect(link).toBeVisible();
 await page.evaluate(()=>{
  const push=history.pushState;
  history.pushState=function(state,title,url){
   if(url==='#/lesson/1'){history.pushState=push;throw new DOMException('Isolated test failure','SecurityError')}
   return push.apply(this,arguments);
  };
 });
 await link.click();await expect(page).toHaveURL(/#\/lesson\/1$/);
 await expect(page.locator('.lesson-breadcrumbs a')).toHaveAttribute('href',origin);
 await page.reload();await expect(page.locator('.lesson-breadcrumbs a')).toHaveAttribute('href',origin);
 expect(f.orders()).toBe(0);
});
