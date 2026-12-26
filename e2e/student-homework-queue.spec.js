import {test,expect} from '@playwright/test';

const c1={id:1,title:'Legwork Lab',slug:'legwork-lab',tier:'guru'};
const c2={id:2,title:'Second program with a longer course name',slug:'second',tier:'guru'};
const c3={id:3,title:'Archived program',slug:'archived',tier:'self'};
const base={free:false,price:1500,kind:'Element',level:'Beginner',duration:10,playback_ready:true};
const lesson=(id,course_id,title,sort_order=id)=>({...base,id,course_id,title,sort_order});
const rows=[lesson(1,1,'Prestart · The basics'),lesson(2,1,'Lesson 8 · Leg Throw Over the Pole (Free Demo)'),lesson(3,1,'Awaiting after resubmission'),lesson(4,1,'Parterre Side Leg Waves'),lesson(5,1,'Revision with teacher feedback'),lesson(6,1,'Completed without comment'),lesson(10,2,'Second course assignment'),lesson(11,2,'Second course awaiting review'),lesson(30,undefined,'Assignment with unavailable course metadata'),lesson(31,5,'Non-Guru purchased class'),lesson(99,5,'Unowned draft')];
const archived=lesson(20,3,'Archived entitled assignment');
const submitted=Date.parse('2026-12-21T12:00:00Z');
const url=id=>'https://example.test/homework/'+id;
const progress=[{lesson_id:1,completed:1},{lesson_id:2,completed:1},{lesson_id:3,completed:1,homework_url:url(3),homework_submitted_at:submitted},{lesson_id:4,completed:1,homework_url:url(4)},{lesson_id:5,completed:1,homework_url:url(5),homework_submitted_at:submitted},{lesson_id:6,completed:1,homework_url:url(6)},{lesson_id:11,completed:1,homework_url:url(11)},{lesson_id:20,completed:1,homework_url:url(20)}];
const feedback=[{lesson_id:4,feedback:'Actual approved comment',reviewed_at:'2026-12-22T12:00:00Z',approved:true},{lesson_id:5,feedback:'Actual revision comment',reviewed_at:'2026-12-21T13:00:00Z',approved:false},{lesson_id:3,feedback:'Earlier comment, awaiting new submission',reviewed_at:'2026-12-20T12:00:00Z',approved:false},{lesson_id:6,feedback:'',reviewed_at:'2026-12-19T12:00:00Z',approved:1},{lesson_id:20,feedback:'Archived real feedback',reviewed_at:'2026-10-01T12:00:00Z',approved:true},{lesson_id:30,feedback:'Prior feedback with unavailable date',reviewed_at:'not-a-date',approved:false},{lesson_id:99,feedback:'Out of scope comment',reviewed_at:'2026-12-22T12:00:00Z',approved:true}];
const dash={enrollments:[c1,c2,c3],archived_lessons:[archived],lessonAccess:[30,31],progress,orders:[],mentorships:[]};
async function fixture(page,lang='en',changes={}){
 const f={dashboard:dash,reviews:feedback,lessons:rows,writes:[],submissions:[],...changes};
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('**/api/**',route=>{
  const p=new URL(route.request().url()).pathname,method=route.request().method();if(method!=='GET')f.writes.push(p);
  if(p==='/api/progress/1'&&method==='POST'){
   const link=route.request().postDataJSON().homework_url;f.submissions.push(link);
   f.dashboard={...f.dashboard,progress:[...f.dashboard.progress.filter(x=>x.lesson_id!==1),{lesson_id:1,completed:1,homework_url:link,homework_submitted_at:submitted}]};
   return route.fulfill({json:{ok:true,homework_url:link}});
  }
  const match=/^\/api\/learning\/(\d+)$/.exec(p);
  if(match){
   const id=Number(match[1]),l=[...f.lessons,...(f.dashboard.archived_lessons||[])].find(l=>l.id===id),course=f.dashboard.enrollments.find(c=>c.id===l?.course_id);
   if(!l||(!course&&!f.dashboard.lessonAccess.includes(id)))return route.fulfill({status:403,json:{error:'Fixture not entitled'}});
   const pr=f.dashboard.progress.find(x=>x.lesson_id===id),review=f.reviews.find(x=>x.lesson_id===id);
   return route.fulfill({json:{lesson:{...l,completed:pr?.completed===1,homework_url:pr?.homework_url||'',approved:review?.approved||false,teacher_feedback:review?.feedback||'',reviewed_at:review?.reviewed_at||null,content:{homework:'Actual assignment instructions'}},course:course||{id:0,tier:'none'},syllabus:[{...l,accessible:true}]}});
  }
  const data={'/api/me':{user:{id:88,name:'Fixture student',role:'student',email:'fixture@example.test'}},'/api/courses':{courses:[c1,c2]},'/api/lessons':{lessons:f.lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/dashboard':f.dashboard,'/api/account/homework-reviews':{reviews:f.reviews},'/api/account/activity':{ok:true}};
  return Object.hasOwn(data,p)?route.fulfill({json:data[p]}):route.fulfill({status:503,json:{error:'Fixture endpoint isolated'}});
 });
 return f;
}
const words={
 en:{todo:'Not submitted',revision:'Needs revision',review:'Awaiting review',approved:'Approved',feedback:'Feedback available',previous:'Previous feedback available',unknown:'Course title unavailable'},
 es:{todo:'Sin entregar',revision:'Necesita revisión',review:'Pendiente de revisión',approved:'Aprobada',feedback:'Comentarios disponibles',previous:'Comentarios anteriores disponibles',unknown:'Título del curso no disponible'},
 uk:{todo:'Не надіслано',revision:'Потрібне доопрацювання',review:'Очікує перевірки',approved:'Схвалено',feedback:'Відгук доступний',previous:'Попередній відгук доступний',unknown:'Назва курсу недоступна'}
};
const root=page=>page.locator('#studentHomework');
const row=(page,id)=>root(page).locator('.homework-row[data-homework-id="'+id+'"]');
const anchor=(page,id)=>root(page).locator('.homework-feedback-card[data-homework-id="'+id+'"]');
const group=(page,key)=>root(page).locator('[data-homework-group="'+key+'"]');
const tab=(page,status)=>root(page).locator('[data-homework-tab="'+status+'"]');
const countText=(lang,n)=>lang==='uk'?n+' '+([1,2,3,4].includes(n)?'завдання':'завдань'):lang==='es'?n+' '+(n===1?'tarea':'tareas'):n+' '+(n===1?'task':'tasks');
async function counts(page,expected){for(const [status,n] of Object.entries(expected))await expect(tab(page,status).locator('[data-homework-tab-count]')).toHaveText(String(n));}

for(const lang of ['en','es','uk'])test('Typographic assignment queue uses true course counts, ordinals and contextual feedback: '+lang,async({page})=>{
 const f=await fixture(page,lang),copy=words[lang];await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await page.goto('/#/account?tab=homework');
 const hw=root(page);await expect(hw).toBeVisible();await counts(page,{todo:5,review:2,completed:3});await expect(hw.locator('#homeworkCount')).toHaveText(countText(lang,5));await expect(group(page,'1').locator('[data-homework-group-count]')).toHaveText(countText(lang,3));await expect(group(page,'2').locator('[data-homework-group-count]')).toHaveText(countText(lang,1));
 await expect(hw.locator('.homework-cover,.homework-row img,.homework-row .lucide-play')).toHaveCount(0);await expect(row(page,31)).toHaveCount(0);await expect(row(page,99)).toHaveCount(0);
 await expect(group(page,'1').locator('h3')).toHaveText(c1.title);await expect(group(page,'2').locator('h3')).toHaveText(c2.title);await expect(group(page,'unknown').locator('h3')).toHaveText(copy.unknown);await expect(row(page,30).locator('.homework-ordinal')).toHaveCount(0);
 await expect(row(page,1).locator('.homework-ordinal')).toHaveText('01');await expect(row(page,5).locator('.homework-ordinal')).toHaveText('05');await expect(row(page,2).locator('strong')).toHaveText(rows[1].title);
 await expect(row(page,1).locator('.homework-state')).toHaveText(copy.todo);await expect(row(page,5).locator('.homework-state')).toContainText(copy.revision);await expect(row(page,5)).toContainText(copy.feedback);
 await expect(anchor(page,4)).toBeVisible();await expect(anchor(page,5)).toBeHidden();await expect(anchor(page,4)).not.toContainText('Svitlana');
 expect(await row(page,1).locator('.homework-state').evaluate(el=>getComputedStyle(el).color)).toBe('rgb(98, 100, 107)');expect(await row(page,5).locator('.homework-state').evaluate(el=>getComputedStyle(el).color)).toBe('rgb(163, 11, 50)');
 for(const width of [320,360,390,768,1024,1440]){
  await page.setViewportSize({width,height:880});
  const geo=await hw.evaluate(el=>{const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';const controls=[...el.querySelectorAll('button,summary')].filter(visible).map(e=>e.getBoundingClientRect());return {overflow:document.documentElement.scrollWidth>innerWidth+1,small:controls.filter(r=>r.width<43.99||r.height<43.99).length,queue:[...el.querySelectorAll('.homework-row')].filter(visible).length,tabs:[...el.querySelectorAll('.homework-tabs button')].filter(visible).length};});
  expect(geo).toEqual({overflow:false,small:0,queue:5,tabs:3});
 }
 await tab(page,'review').click();await expect(row(page,3).locator('.homework-state')).toContainText(copy.review);await expect(row(page,3)).toContainText(copy.previous);await expect(anchor(page,4)).toBeVisible();await expect(anchor(page,5)).toBeVisible();
 await tab(page,'completed').click();await expect(row(page,4).locator('.homework-ordinal')).toHaveText('04');await expect(row(page,4)).toContainText(copy.approved);await expect(row(page,4)).toContainText(copy.feedback);await expect(row(page,6)).not.toContainText(copy.feedback);await expect(anchor(page,4)).toBeHidden();await expect(anchor(page,5)).toBeVisible();await expect(group(page,'3').locator('h3')).toHaveText(c3.title);await expect(group(page,'3').locator('[data-homework-group-count]')).toHaveText(countText(lang,1));await expect(row(page,20)).toBeVisible();
 expect(await row(page,4).locator('.homework-state').evaluate(el=>getComputedStyle(el).color)).toBe('rgb(40, 118, 73)');
 const filter=hw.locator('.homework-filter summary');await filter.click();const select=hw.locator('#homeworkCourseFilter');await select.selectOption('2');await counts(page,{todo:1,review:1,completed:0});await expect(hw.locator('#homeworkEmpty')).toBeVisible();await expect(hw.locator('.homework-recent')).toBeHidden();await expect(group(page,'1')).toBeHidden();await expect(group(page,'2')).toBeHidden();await tab(page,'todo').click();await expect(group(page,'2')).toBeVisible();await expect(row(page,10).locator('.homework-ordinal')).toHaveText('01');await expect(hw.locator('#homeworkEmpty')).toBeHidden();
 await select.selectOption('');await counts(page,{todo:5,review:2,completed:3});await expect(row(page,5)).toBeVisible();await expect(anchor(page,4)).toBeVisible();expect(f.writes.some(p=>p.includes('/progress')||p.includes('/homework-file'))).toBe(false);
});
test('Feedback anchor and row open the same authorized sheet and restore focus; real submission updates scoped counts',async({page})=>{
 const f=await fixture(page);await page.goto('/#/account?tab=homework');const hw=root(page),sheet=hw.locator('#homeworkSheet');
 const a=anchor(page,4);await a.focus();await a.press('Enter');await expect(sheet.locator('h2')).toHaveText('Parterre Side Leg Waves');await expect(sheet).toContainText('Actual approved comment');await expect(sheet.locator('.homework-detail-link[href="#/study/4?tab=homework"]')).toBeVisible();await sheet.press('Escape');await expect(sheet).toBeHidden();await expect(a).toBeFocused();
 await tab(page,'completed').click();await expect(a).toBeHidden();await row(page,4).click();await expect(sheet).toContainText('Actual approved comment');await sheet.locator('[data-homework-close]').click();await expect(row(page,4)).toBeFocused();
 await tab(page,'todo').click();await row(page,1).click();await expect(sheet.locator('#homeworkQuickForm')).toBeVisible();await expect(sheet).toContainText('Actual assignment instructions');
 const input=sheet.locator('#homeworkQuickForm [name=video_url]');await input.fill('https://example.test/new-submission');const post=page.waitForResponse(r=>r.url().endsWith('/api/progress/1')&&r.request().method()==='POST');await sheet.locator('#homeworkQuickForm button[type=submit]').click();await post;
 await expect(tab(page,'review')).toHaveAttribute('aria-pressed','true');await counts(page,{todo:4,review:3,completed:3});await expect(row(page,1)).toBeVisible();await expect(row(page,1).locator('.homework-state')).toHaveText(words.en.review);expect(f.submissions).toEqual(['https://example.test/new-submission']);
});
test('Empty, genuine archived feedback and missing date remain honest; expired Guru stays read-only',async({page})=>{
 const f=await fixture(page,'en',{dashboard:{...dash,enrollments:[{...c1,guru_feedback_expires_at:1},c2,c3]},reviews:[feedback.find(r=>r.lesson_id===30),...feedback.filter(r=>r.lesson_id!==30)]});await page.goto('/#/account?tab=homework');const hw=root(page),sheet=hw.locator('#homeworkSheet');
 await row(page,1).click();await expect(sheet.locator('h2')).toHaveText('Prestart · The basics');await expect(sheet.locator('#homeworkQuickForm')).toHaveCount(0);await sheet.locator('[data-homework-close]').click();
 await tab(page,'completed').click();await expect(anchor(page,30)).toBeVisible();await expect(anchor(page,30).locator('.homework-feedback-copy small')).toHaveCount(1);await expect(anchor(page,30)).not.toContainText('Invalid Date');await row(page,20).click();await expect(sheet).toContainText('Archived real feedback');await expect(sheet.locator('#homeworkQuickForm')).toHaveCount(0);
 await sheet.locator('[data-homework-close]').click();f.dashboard={enrollments:[],lessonAccess:[],archived_lessons:[],progress:[],orders:[],mentorships:[]};f.reviews=[];await page.reload();await expect(hw.locator('.homework-tabs')).toHaveCount(0);await expect(hw).toContainText('Homework review is available with eligible Guru courses.');await expect(hw.locator('.homework-feedback-card,.homework-row')).toHaveCount(0);expect(f.submissions).toEqual([]);
});
