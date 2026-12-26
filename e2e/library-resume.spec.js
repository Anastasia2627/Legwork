import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',tier:'self'};
const archive={id:2,slug:'archived-course',title:'Archived course',tier:'self'};
const base={course_id:1,category:'Legwork',kind:'Element',price:1500,free:false,level:'Beginner',duration:11};
const unready={...base,id:1,title:'Prestart without video',sort_order:1,playback_ready:false,duration:null};
const completed={...base,id:24,title:'Free Demo technique',sort_order:2,playback_ready:true,free:true};
const next={...base,id:25,title:'Next ready technique with a deliberately long title',sort_order:3,playback_ready:true};
const archiveLesson={...base,id:101,course_id:2,title:'Archived entitled classroom',sort_order:1};
const standalone={...base,id:201,course_id:3,title:'Purchased individual lesson',sort_order:1,playback_ready:true};
const bundleUnavailable={...base,id:202,course_id:3,title:'Bundle video unavailable',sort_order:2,playback_ready:false};
const missing={...base,id:203,course_id:3,title:'Unknown video status',sort_order:3};
const bundle={id:900,title:'Owned bundle',lesson_ids:[201,202],price:2000};
const defaultDashboard={enrollments:[course,archive],lessonAccess:[standalone.id,bundleUnavailable.id,missing.id],archived_lessons:[archiveLesson],progress:[{lesson_id:24,completed:1}],orders:[{kind:'bundle',item_id:900,status:'approved'}],mentorships:[]};

async function fixture(page,lang='en',changes={}){
 const f={lessons:[unready,completed,next,standalone,bundleUnavailable,missing],dashboard:defaultDashboard,writes:[],saved:[],...changes};
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',route=>{
  const p=new URL(route.request().url()).pathname;
  if(route.request().method()!=='GET'){
   const payload=route.request().postDataJSON();
   // Existing read-only sync polls are POST with no pending changes. Reject
   // any actual bookmark/collection mutation, rather than treating all POSTs as writes.
   const savedPoll=p==='/api/account/saved-classes'&&payload?.owner===88&&Array.isArray(payload.changes)&&payload.changes.length===0;
   const collectionPoll=p==='/api/account/practice-collections'&&payload?.owner===88&&Object.keys(payload).length===1;
   if(!savedPoll&&!collectionPoll)f.writes.push({path:p,payload});
   if(p==='/api/account/saved-classes'&&Array.isArray(payload?.changes)){const ids=new Set(f.saved);for(const [id,active] of payload.changes)active?ids.add(id):ids.delete(id);f.saved=[...ids];return route.fulfill({json:{ids:f.saved}});}
  }
  const data={'/api/me':{user:{id:88,name:'Fixture student',role:'student',email:'fixture@example.test'}},'/api/courses':{courses:[course]},'/api/lessons':{lessons:f.lessons},'/api/bundles':{bundles:[bundle]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/dashboard':f.dashboard,'/api/account/achievements':{streak:0,badges:[],completed:1},'/api/account/homework-reviews':{reviews:[]},'/api/account/email-status':{verified:true,verification_required:true,delivery_enabled:false},'/api/account/activity':{ok:true},'/api/learning/25':{lesson:{...next,completed:false,video_available:false,content:{intro:'Synthetic classroom entry'}},course,syllabus:[{...next,accessible:true}]},'/api/learning/25/notes':{note:{body:'',revision:0}},'/api/learning/25/materials':{materials:[]}};
  return Object.hasOwn(data,p)?route.fulfill({json:data[p]}):route.fulfill({status:503,json:{error:'Fixture endpoint isolated'}});
 });
 return f;
}
const labels={
 en:{continue:'Continue learning',review:'Review lesson',lessons:'Lessons',unavailable:'Video unavailable',unknown:'Video status unavailable',none:'No playable lessons in this view'},
 es:{continue:'Continuar aprendiendo',review:'Repasar clase',lessons:'Clases',unavailable:'Vídeo no disponible',unknown:'Estado del vídeo no disponible',none:'No hay clases reproducibles en esta vista'},
 uk:{continue:'Продовжити навчання',review:'Повторити урок',lessons:'Уроки',unavailable:'Відео недоступне',unknown:'Статус відео недоступний',none:'У цьому розділі немає уроків з доступним відео'}
};
const program=page=>page.locator('.library-group-card').filter({has:page.locator('[data-library-group="programs:1"]')});
const open=card=>card.locator('.library-product-group summary');
const row=(card,title)=>card.locator('.library-lesson-row').filter({hasText:title});
for(const lang of ['en','es','uk'])test('Visible resume and native syllabus remain separate, responsive and localized: '+lang,async({page})=>{
 const words=labels[lang],f=await fixture(page,lang);
 await page.setViewportSize({width:390,height:844});await page.goto('/#/account?tab=lessons');
 const card=program(page),details=card.locator('.library-product-group'),cta=card.locator('.library-continue'),summary=open(card);
 await expect(cta).toBeVisible();await expect(cta).toHaveText(words.continue);await expect(cta).toHaveAccessibleName(words.continue+' · '+next.title);
 await expect(cta).toHaveAttribute('href','#/study/25');await expect(details).not.toHaveAttribute('open','');
 await expect(card.locator('.library-group-progress')).toHaveAttribute('aria-valuenow','33');
 await expect(summary).toHaveText(words.lessons+' · 3');await expect(summary.locator('a,button')).toHaveCount(0);
 await expect(card.locator('.library-group-content')).toBeHidden();
 await summary.focus();await summary.press('Enter');await expect(details).toHaveAttribute('open','');await expect(summary).toBeFocused();
 await expect(row(card,unready.title)).toContainText(words.unavailable);await expect(row(card,unready.title).locator('a[href*="study"]')).toHaveCount(0);await expect(row(card,unready.title).locator('.student-save-icon')).toBeVisible();await expect(row(card,unready.title)).not.toContainText('Duration not listed');
 await expect(row(card,completed.title).locator('a')).toHaveAttribute('href','#/study/24');
 for(const width of [320,360,390,768,1024,1440]){
  await page.setViewportSize({width,height:880});
  const result=await page.locator('#studentLibraryMount').evaluate(root=>{
   const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
   const controls=[...root.querySelectorAll('.library-continue,.library-group-summary,.library-row-link[href],.library-lesson-row>.student-save-icon,.library-tabs button')].filter(visible).map(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height}});
   const covers=[...root.querySelectorAll('.library-row-cover')].filter(visible).map(e=>{const r=e.getBoundingClientRect();return Math.abs(r.height-r.width*9/16)});
   return {overflow:document.documentElement.scrollWidth>innerWidth+1,small:controls.filter(r=>r.w<43.99||r.h<43.99),badRatio:covers.filter(r=>r>1)};
  });
  expect(result,{message:'geometry '+lang+' '+width}).toEqual({overflow:false,small:[],badRatio:[]});
 }
 await summary.press('Enter');await expect(details).not.toHaveAttribute('open','');await expect(cta).toBeVisible();
 expect(f.writes).toEqual([]);
});
test('Resume follows search and status filters; clearing restores manually chosen disclosure state',async({page})=>{
 const f=await fixture(page);await page.goto('/#/account?tab=lessons');const card=program(page),details=card.locator('.library-product-group'),resume=card.locator('.library-continue');
 const search=page.locator('#studentLibrarySearch'),toggle=page.locator('[data-library-search-toggle]'),filter=page.locator('[data-library-filter-open]');
 await expect(details).not.toHaveAttribute('open','');await toggle.click();await search.fill('Prestart');
 await expect(details).toHaveAttribute('open','');await expect(resume).toHaveCount(0);await expect(card.locator('.library-group-status')).toHaveText(labels.en.none);await expect(row(card,unready.title)).toBeVisible();await expect(search).toBeFocused();
 await search.fill('Free Demo');await expect(resume).toHaveText(labels.en.review);await expect(resume).toHaveAttribute('href','#/study/24');
 await search.fill('');await expect(details).not.toHaveAttribute('open','');await expect(resume).toHaveAttribute('href','#/study/25');
 await open(card).click();await expect(details).toHaveAttribute('open','');await search.fill('Next ready');await expect(details).toHaveAttribute('open','');await search.fill('');await expect(details).toHaveAttribute('open','');
 await filter.click();await page.locator('[data-library-filter=done]').click();await expect(resume).toHaveAttribute('href','#/study/24');await expect(resume).toHaveText(labels.en.review);await expect(row(card,unready.title)).toHaveCount(0);
 await filter.click();await page.locator('[data-library-filter=unfinished]').click();await expect(resume).toHaveAttribute('href','#/study/25');await expect(row(card,completed.title)).toHaveCount(0);
 await filter.click();await page.locator('[data-library-filter=all]').click();await expect(details).toHaveAttribute('open','');await expect(filter).toBeFocused();
 await resume.click();await expect(page).toHaveURL(/#\/study\/25$/);await expect(page.locator('.study-title')).toHaveText(next.title);
 await page.goBack();await expect(card.locator('.library-continue')).toBeVisible();await expect(details).toHaveAttribute('open','');
 expect(f.writes.some(({path})=>/\/auth\/|\/orders|\/payments|\/mail/.test(path))).toBe(false);
});
test('Archives retain authorized per-lesson access; unknown or explicitly unready rows never offer false resume',async({page})=>{
 const f=await fixture(page);await page.goto('/#/account?tab=lessons');
 const archived=page.locator('.library-group-card').filter({has:page.locator('[data-library-group="programs:2"]')});
 await expect(archived.locator('.library-continue')).toHaveCount(0);await expect(archived.locator('.library-group-status')).toHaveText(labels.en.unknown);
 await open(archived).click();const archiveRow=row(archived,archiveLesson.title);await expect(archiveRow.locator('a')).toHaveAttribute('href','#/study/101');await expect(archiveRow).toContainText(labels.en.unknown);
 const bundleCard=page.locator('.library-group-card').filter({has:page.locator('[data-library-group="bundles:900"]')});
 await expect(bundleCard.locator('.library-continue')).toHaveAttribute('href','#/study/201');await open(bundleCard).click();
 await expect(row(bundleCard,bundleUnavailable.title).locator('a')).toHaveCount(0);await expect(row(bundleCard,bundleUnavailable.title)).toContainText(labels.en.unavailable);
 const unknown=page.locator('.library-lesson-row').filter({hasText:missing.title});await expect(unknown.locator('a')).toHaveCount(0);await expect(unknown).toContainText(labels.en.unknown);await expect(unknown.locator('.student-save-icon')).toBeVisible();
 expect(f.writes).toEqual([]);
});
test('All ready lessons completed selects review; zero playable keeps real group and progress visible',async({page})=>{
 const f=await fixture(page,'en',{dashboard:{...defaultDashboard,progress:[{lesson_id:24,completed:1},{lesson_id:25,completed:true}]}});
 await page.goto('/#/account?tab=lessons');const card=program(page),resume=card.locator('.library-continue');
 await expect(resume).toHaveText(labels.en.review);await expect(resume).toHaveAttribute('href','#/study/24');await expect(card.locator('.library-group-progress')).toHaveAttribute('aria-valuenow','67');
 f.lessons=f.lessons.map(l=>l.course_id===1?{...l,playback_ready:false}:l);await page.reload();
 await expect(card.locator('.library-group-status')).toHaveText(labels.en.none);await expect(resume).toHaveCount(0);await expect(card.locator('.library-group-progress')).toHaveAttribute('aria-valuenow','67');await open(card).click();await expect(card.locator('.library-lesson-row')).toHaveCount(3);await expect(card.locator('.library-group-content a[href*="study"]')).toHaveCount(0);await expect(card.locator('.library-group-content .student-save-icon')).toHaveCount(3);
 expect(f.writes).toEqual([]);
});

test('Unavailable bought lesson can still be bookmarked and appears in saved library without misleading study link',async({page})=>{
 const f=await fixture(page);await page.goto('/#/account?tab=lessons');const card=program(page);await open(card).click();
 const save=row(card,unready.title).locator('.student-save-icon');await expect(save).toHaveAccessibleName('Save class: '+unready.title);await save.click();
 await expect.poll(()=>f.saved).toEqual([unready.id]);await expect(save).toHaveAttribute('aria-pressed','true');await expect(save).toHaveAccessibleName('Remove from saved: '+unready.title);
 await page.locator('[data-library-category=saved]').click();const saved=page.locator('#studentLibraryResults .library-lesson-row').filter({hasText:unready.title});await expect(saved).toBeVisible();await expect(saved.locator('a[href*="study"]')).toHaveCount(0);
 await saved.locator('.student-save-icon').click();await expect.poll(()=>f.saved).toEqual([]);await expect(saved).toHaveCount(0);
 expect(f.writes).toEqual([{path:'/api/account/saved-classes',payload:{owner:88,changes:[[1,true]]}},{path:'/api/account/saved-classes',payload:{owner:88,changes:[[1,false]]}}]);
});

for(const [input,view] of [['click','search'],['Enter','filter']])test('Rapid '+input+' and '+view+' restore both manual disclosure states before native toggle delivery',async({page})=>{
 const f=await fixture(page);await page.goto('/#/account?tab=lessons');
 const card=program(page),summary=open(card),details=card.locator('details');
 await page.locator('[data-library-search-toggle]').click();
 for(const wantOpen of [true,false]){
  await expect(details).toHaveJSProperty('open',!wantOpen);
  // Exercise actual native activation; the next UI input can be processed
  // before the deferred toggle event. Do not wait for that event or fake open.
  await details.evaluate((old,view)=>{
   const observer=new MutationObserver(()=>{
    observer.disconnect();
    if(view==='search'){
     const field=document.querySelector('#studentLibrarySearch');
     for(const value of ['Next ready','']){field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));}
    }else{
     for(const status of ['done','all']){
      document.querySelector('[data-library-filter-open]').click();
      document.querySelector('[data-library-filter="'+status+'"]').click();
     }
    }
    window.libraryReplacements=(window.libraryReplacements||0)+Number(!old.isConnected);
   });
   observer.observe(old,{attributeFilter:['open']});
  },view);
  if(input==='click')await summary.click();else{await summary.focus();await summary.press('Enter');}
  await expect.poll(()=>page.evaluate(()=>window.libraryReplacements)).toBe(wantOpen?1:2);
  expect(await details.evaluate(el=>el.open)).toBe(wantOpen);
 }
 expect(f.writes).toEqual([]);
});
