import {test,expect} from '@playwright/test';

const course={id:1,title:'Legwork Lab',slug:'legwork-lab',description:'Fixture course',price:16000,guru_price:36000};
const base={course_id:1,category:'Legwork',kind:'Element',price:1500,free:false,level:'',duration:0,equipment:'Any support',playback_ready:true};
const missing={...base,id:1,title:'Prestart without video',category:'Warm-up',level:'Beginner',playback_ready:false};
const demo={...base,id:24,title:'Lesson 8 · Leg Throw Over the Pole (Free Demo)',price:0,free:true,duration:11,equipment:'Pole'};
const owned={...base,id:25,title:'Introduction. Full list of preparing exercises with a realistically long original title'};
const paid={...base,id:26,title:'Fixture paid technique'};
const actualShape=[missing,owned,paid,...Array.from({length:15},(_,i)=>({...base,id:27+i,title:'Fixture technique '+(27+i)})),demo];
const user={id:88,name:'Fixture student',role:'student',email:'fixture@example.test'};
const dashboard={enrollments:[],lessonAccess:[owned.id],progress:[],orders:[],mentorships:[]};
async function mock(page,lang='en',changes={}){
 const f={...{user,lessons:actualShape,bundles:[],dashboard,writes:[]},...changes};
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',route=>{
  const p=new URL(route.request().url()).pathname,method=route.request().method();if(method!=='GET')f.writes.push(p);
  const data={'/api/me':{user:f.user},'/api/courses':{courses:[course]},'/api/lessons':{lessons:f.lessons},'/api/bundles':{bundles:f.bundles},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/dashboard':f.dashboard,'/api/account/achievements':{streak:0,badges:[],completed:0},'/api/account/homework-reviews':{reviews:[]},'/api/account/email-status':{verified:true,verification_required:true,delivery_enabled:false},'/api/account/activity':{ok:true},'/api/learning/25':{lesson:{...owned,completed:false,video_available:false,content:{intro:'Synthetic classroom'}},course:{...course,tier:'none'},syllabus:[{...owned,accessible:true}]},'/api/learning/25/notes':{note:{body:'',revision:0}},'/api/learning/25/materials':{materials:[]}};
  return Object.hasOwn(data,p)?route.fulfill({json:data[p]}):route.fulfill({status:503,json:{error:'Fixture isolated'}});
 });
 return f;
}
const words={
 en:{program:'Complete program',catalog:'Catalog',classes:'Classes',free:'Free',equipment:'Equipment',matches:'results',unavailable:'Video not available yet'},
 es:{program:'Programa completo',catalog:'Catálogo',classes:'Clases',free:'Gratis',equipment:'Equipo',matches:'resultados',unavailable:'Vídeo aún no disponible'},
 uk:{program:'Повна програма',catalog:'Каталог',classes:'Уроки',free:'Безкоштовно',equipment:'Обладнання',matches:'результатів',unavailable:'Відео поки недоступне'}
};
const root=page=>page.locator('#studentExplore');
const lessons=page=>root(page).locator('[data-explore-kind=classes]');
const visibleLessons=page=>lessons(page).filter({visible:true});
const row=(page,title)=>lessons(page).filter({has:page.getByRole('heading',{name:title,exact:true})});

for(const lang of ['en','es','uk'])test('Differentiated catalog hierarchy and complete real filters remain responsive: '+lang,async({page})=>{
 const f=await mock(page,lang),copy=words[lang];await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/#/account?tab=explore');
 const pageRoot=root(page),program=pageRoot.locator('[data-explore-kind=course]'),mentor=pageRoot.locator('[data-explore-kind=mentorship]'),grid=pageRoot.locator('[data-explore-section=classes] .student-explore-list'),filter=pageRoot.locator('#studentExploreFilterToggle'),dialog=pageRoot.locator('#studentExploreFilter');
 await expect(program).toContainText(copy.program);await expect(program).toHaveAttribute('href','#/course');await expect(mentor).toBeVisible();await expect(pageRoot.locator('h2')).toHaveText(copy.catalog);await expect(pageRoot.locator('.student-explore-count')).toBeHidden();await expect(pageRoot.locator('.student-explore-tab[data-explore-category=bundles]')).toHaveCount(0);
 for(const width of [320,360,390,768,1024,1440]){
  await page.setViewportSize({width,height:880});
  const columns=width>=1100?4:width>=680?3:2;
  await expect(visibleLessons(page)).toHaveCount(columns);
  await expect(visibleLessons(page).first()).toContainText('Lesson 8 · Leg Throw Over the Pole');await expect(visibleLessons(page).first()).toContainText(copy.free);
  await expect(row(page,missing.title)).toBeHidden();
  const layout=await pageRoot.evaluate(el=>{
   const rect=e=>e.getBoundingClientRect(),visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
   const productGrid=el.querySelector('[data-explore-section=classes] .student-explore-list'),program=el.querySelector('[data-explore-kind=course]'),mentor=el.querySelector('[data-explore-kind=mentorship]');
   const controls=[...el.querySelectorAll('button,a')].filter(visible).map(e=>rect(e)).filter(r=>r.width>0&&r.height>0);
   const frames=[...el.querySelectorAll('[data-explore-kind=classes]>.student-explore-cover,[data-explore-kind=course]>.student-explore-cover')].filter(visible).map(rect);
   const titles=[...el.querySelectorAll('[data-explore-kind=classes] .student-explore-title')].filter(visible).map(e=>rect(e).height);
   return {columns:getComputedStyle(productGrid).gridTemplateColumns.split(' ').length,small:controls.filter(r=>r.width<43.99||r.height<43.99).map(r=>({w:r.width,h:r.height})),overflow:document.documentElement.scrollWidth>innerWidth+1,badRatio:frames.filter(r=>Math.abs(r.height-r.width*9/16)>1).length,titleTooTall:titles.some(h=>h>38.1),programColumns:getComputedStyle(program).gridTemplateColumns.split(' ').length,mentorColumns:getComputedStyle(mentor).gridTemplateColumns.split(' ').length};
  });
  expect(layout).toEqual({columns,small:[],overflow:false,badRatio:0,titleTooTall:false,programColumns:3,mentorColumns:3});
 }
 await expect(row(page,owned.title).locator('h3')).toHaveText(owned.title);await expect(row(page,owned.title)).toHaveAccessibleName(new RegExp(owned.title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
 await expect(row(page,owned.title)).not.toContainText('Duration not listed');await expect(row(page,owned.title).locator('.student-explore-cover svg.lucide-image')).toHaveCount(1);
 await filter.click();await expect(dialog).toBeVisible();await expect(dialog.locator('select')).toHaveCount(1);await expect(dialog.locator('#studentExploreEquipment')).toBeVisible();
 expect(await dialog.locator('#studentExploreEquipment option').evaluateAll(opts=>opts.map(x=>x.value))).toEqual(['','Any support','Pole'].sort((a,b)=>a===''?-1:b===''?1:a.localeCompare(b)));
 await dialog.press('Escape');await expect(dialog).not.toBeVisible();await expect(filter).toBeFocused();
 await filter.click();await dialog.locator('#studentExploreEquipment').selectOption('Pole');await dialog.locator('[data-explore-apply]').click();
 await expect(pageRoot.locator('.student-explore-tab[data-explore-category=classes]')).toHaveAttribute('aria-pressed','true');await expect(visibleLessons(page)).toHaveCount(1);await expect(visibleLessons(page).first()).toHaveAttribute('href','#/study/24');await expect(pageRoot.locator('.student-explore-count')).toHaveText('1 '+copy.matches);
 const chip=pageRoot.locator('[data-explore-remove=equipment]');await expect(chip).toContainText(copy.equipment);await chip.click();await expect(chip).toHaveCount(0);await expect(visibleLessons(page)).toHaveCount(19);await expect(row(page,missing.title)).toContainText(copy.unavailable);await expect(row(page,missing.title)).not.toHaveAttribute('data-explore-purchase');
 await filter.click();await dialog.locator('#studentExploreEquipment').selectOption('Any support');await dialog.locator('[data-explore-apply]').click();await expect(visibleLessons(page)).toHaveCount(17);await expect(row(page,missing.title)).toBeHidden();await expect(pageRoot.locator('.student-explore-count')).toHaveText('17 '+copy.matches);
 await pageRoot.locator('.student-explore-tab[data-explore-category=mentorship]').click();await expect(filter).toBeHidden();await expect(mentor).toBeVisible();await expect(pageRoot.locator('.student-explore-applied')).toBeHidden();await expect(pageRoot.locator('.student-explore-count')).toBeHidden();
 expect(f.writes.some(p=>/\/orders|\/payments|\/auth\//.test(p))).toBe(false);
});
test('Existing purchase dialog, category, active facet, query, and actual scroll context survive return',async({page})=>{
 const f=await mock(page);await page.setViewportSize({width:390,height:844});await page.goto('/#/account?tab=explore');const pageRoot=root(page),filter=pageRoot.locator('#studentExploreFilterToggle'),dialog=pageRoot.locator('#studentExploreFilter');
 await pageRoot.locator('.student-explore-section-head [data-explore-category=classes]').click();await expect(visibleLessons(page)).toHaveCount(19);
 const paidRow=row(page,paid.title);await paidRow.click();const sheet=page.locator('.student-purchase-sheet');await expect(sheet).toBeVisible();await expect(sheet.locator('#studentPurchaseTitle')).toHaveText(paid.title);await sheet.locator('[data-purchase-close]').click();await expect(sheet).toHaveCount(0);await expect(paidRow).toBeFocused();
 await filter.click();await dialog.locator('#studentExploreEquipment').selectOption('Any support');await dialog.locator('[data-explore-apply]').click();await expect(visibleLessons(page)).toHaveCount(17);
 await pageRoot.locator('#studentExploreSearchToggle').click();const search=pageRoot.locator('#studentExploreSearch');await search.fill('Fixture');
 await expect(visibleLessons(page)).toHaveCount(16);await expect(search).toBeFocused();await search.fill('Prestart');await expect(pageRoot.locator('.student-explore-empty-state')).toBeVisible();await pageRoot.locator('[data-explore-clear]').click();await expect(visibleLessons(page)).toHaveCount(2);await expect(pageRoot.locator('.student-explore-applied')).toBeHidden();await expect(search).toHaveValue('');
 await search.fill('Prestart');await expect(visibleLessons(page)).toHaveCount(1);const unavailable=row(page,missing.title);await unavailable.click();await expect(page).toHaveURL(/#\/lesson\/1\?from=explore$/);await page.getByRole('link',{name:'Back to classes'}).click();await expect(search).toHaveValue('Prestart');await expect(unavailable).toBeVisible();
 await search.fill('');await filter.click();await dialog.locator('#studentExploreEquipment').selectOption('Any support');await dialog.locator('[data-explore-apply]').click();await expect(row(page,owned.title)).toBeVisible();
 // Move an existing accessible ready lesson to the end of the result list
 // (in the fixture only) to exercise return from a genuinely long shelf.
 const old=f.lessons.find(l=>l.id===owned.id);f.lessons=[...f.lessons.filter(l=>l.id!==owned.id),old];
 await page.reload();await pageRoot.locator('.student-explore-tab[data-explore-category=classes]').click();await filter.click();await dialog.locator('#studentExploreEquipment').selectOption('Any support');await dialog.locator('[data-explore-apply]').click();
 const ownedRow=row(page,owned.title);await ownedRow.scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY);expect(y).toBeGreaterThan(0);await ownedRow.click();await expect(page).toHaveURL(/#\/study\/25$/);await expect(page.locator('.study-title')).toHaveText(owned.title);
 await page.goBack();await expect(pageRoot.locator('[data-explore-remove=equipment]')).toBeVisible();await expect(ownedRow).toBeVisible();await expect.poll(async()=>Math.abs(await page.evaluate(()=>scrollY)-y)).toBeLessThan(80);
 f.user={...user,id:99,name:'Other fixture student'};await page.reload();await expect(pageRoot.locator('.student-explore-tab[data-explore-category=all]')).toHaveAttribute('aria-pressed','true');await expect(pageRoot.locator('.student-explore-applied')).toBeHidden();await expect(search).toBeHidden();
 expect(f.writes.some(p=>/\/orders|\/payments|\/auth\//.test(p))).toBe(false);
});
test('Meaningless choices are hidden; future meaningful class and bundle values remain usable',async({page})=>{
 const f=await mock(page,'en',{lessons:[{...demo,equipment:'Pole'},missing]});await page.goto('/#/account?tab=explore');const pageRoot=root(page),filter=pageRoot.locator('#studentExploreFilterToggle'),dialog=pageRoot.locator('#studentExploreFilter');
 await expect(filter).toBeHidden();await expect(row(page,missing.title)).toBeVisible();
 f.lessons=[{...demo,category:'Legwork',level:'Beginner',equipment:'Pole'},{...paid,category:'Floor work',level:'Advanced',equipment:'Mat'},missing];
 f.bundles=[{id:501,title:'Pole bundle',direction:'Legwork',lesson_ids:[24],price:1200},{id:502,title:'Floor bundle',direction:'Floor work',lesson_ids:[26],price:1200},{id:503,title:'Unready bundle',direction:'Other',lesson_ids:[1],price:1200}];
 await page.reload();await filter.click();await expect(dialog.locator('select')).toHaveCount(3);await dialog.locator('#studentExploreDirection').selectOption('Floor work');await dialog.locator('#studentExploreLevel').selectOption('Advanced');await dialog.locator('#studentExploreEquipment').selectOption('Mat');await dialog.locator('[data-explore-apply]').click();await expect(visibleLessons(page)).toHaveCount(1);await expect(pageRoot.locator('[data-explore-remove]')).toHaveCount(3);
 await pageRoot.locator('[data-explore-clear-facets]').click();await expect(visibleLessons(page)).toHaveCount(3);await expect(pageRoot.locator('[data-explore-remove]')).toHaveCount(0);
 await pageRoot.locator('.student-explore-tab[data-explore-category=bundles]').click();await filter.click();await expect(dialog.locator('select')).toHaveCount(1);await expect(dialog.locator('#studentExploreDirection option[value="Other"]')).toHaveCount(0);await dialog.locator('#studentExploreDirection').selectOption('Floor work');await dialog.locator('[data-explore-apply]').click();
 await expect(pageRoot.locator('[data-explore-kind=bundles]:visible')).toHaveCount(1);await expect(pageRoot.locator('[data-explore-kind=bundles]:visible')).toContainText('Floor bundle');await expect(pageRoot.locator('[data-explore-purchase="bundle:502"]')).toBeVisible();
 expect(f.writes.some(p=>/\/orders|\/payments|\/auth\//.test(p))).toBe(false);
});
