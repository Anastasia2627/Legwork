import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Improve your legwork without exhausting stretching.',price:16000,guru_price:36000};
const demo={id:24,slug:'legwork-lab',course_id:1,title:'Lesson 8 · Leg Throw Over the Pole (Free Demo)',free:true,price:0,playback_ready:true,duration:11,curriculum_group:'tutorial',kind:'Element',level:'Beginner',equipment:'Pole',sort_order:2};
const prep={...demo,id:1,title:'Prestart · The basics',playback_ready:false,duration:10,curriculum_group:'prestart',sort_order:1};
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#e5e5e8"/></svg>';

async function fixture(page,{offer=course,lessons=[prep,demo],media={},pages={},student=false,lang='en'}={}){
 let writes=[];
 await page.addInitScript(value=>localStorage.setItem('legwork_lang',value),lang);
 await page.route('**/test-course-asset.svg',r=>r.fulfill({contentType:'image/svg+xml',body:svg}));
 await page.route('**/api/**',r=>{
  const path=new URL(r.request().url()).pathname;
  if(r.request().method()!=='GET')writes.push(path);
  const data={'/api/me':{user:student?{id:99,role:'student',name:'Demo student'}:null},'/api/courses':{courses:[offer]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages,documents:{}},'/api/media':{assets:media},'/api/payments/config':{enabled:false,currency:'USD'},'/api/email/config':{enabled:true,registration_open:true,verification_required:false},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],orders:[],mentorships:[]},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}};
  return Object.hasOwn(data,path)?r.fulfill({json:data[path]}):r.fulfill({status:503,json:{error:'Isolated fixture; no external request'}});
 });
 return ()=>writes;
}

test('Lab has a conversion journey, ready demo and no invented media or review',async({page})=>{
 const writes=await fixture(page);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/#/course');
 await expect(page.locator('.lab-course-identity')).toHaveText(course.title);
 await expect(page.locator('.lab-hero h1')).toHaveText(course.description);
 await expect(page.locator('.lab-hero .lab-description')).toContainText('creator of the Flexi Legs technique');
 const hero=page.locator('.lab-hero'),demoLink=hero.locator('.lab-demo-link');
 await expect(hero.locator('.lab-plan-jump')).toHaveText('Choose your plan');
 await expect(demoLink).toHaveAttribute('href','#/lesson/24');
 await expect(demoLink).toContainText('11 min');await expect(demoLink).toContainText('Leg Throw Over the Pole');
 await expect(demoLink).toContainText('Free account required. No payment required.');
 await expect(demoLink.locator('img,video')).toHaveCount(0);
 await expect(page.locator('.lab-about .lab-skill')).toHaveCount(5);
 await expect(page.locator('.lab-about .lab-skill').last()).toBeVisible();
 await expect(page.locator('.lab-audience-list li')).toHaveCount(4);
 await expect(page.locator('.lab-format-list li')).toHaveCount(3);
 await expect(page.locator('#courseProgramAccordion [data-accordion-group=prestart]')).toHaveCount(0);
 await expect(page.locator('.lab-landing')).not.toContainText('Prestart');
 await expect(page.locator('.lab-teacher')).toContainText('Svitlana Yurchak');
 await expect(page.locator('.lab-teacher img,.course-approved-reviews')).toHaveCount(0);
 const sequence=await page.locator('.lab-landing > section').evaluateAll(rows=>rows.map(row=>row.querySelector('h1,h2')?.textContent));
 expect(sequence).toEqual([course.description,'What you will learn','Who this program is for','How learning works','Meet your teacher','Program','Try a free class','Choose your plan','Frequently asked questions']);
 await expect(page.locator('.lab-free-section .lab-demo-link')).toHaveAttribute('href','#/lesson/24');
 await hero.locator('.lab-plan-jump').click();await expect(page).toHaveURL(/#\/course#prices$/);
 await expect(page.locator('#prices h2')).toBeFocused();
 await expect(page.locator('#prices [data-order=course]')).toHaveCount(2);
 expect(writes().filter(p=>/orders|payments|auth/.test(p))).toEqual([]);
 await page.locator('#prices [data-plan=self]').click();await expect(page).toHaveURL(/#\/login$/);
 await expect(page.locator('.auth-continuation')).toContainText('Legwork Lab · Independent');
 expect(writes().filter(p=>/orders|payments/.test(p))).toEqual([]);
 await page.goto('/#/course');await page.locator('.lab-hero .lab-demo-link').click();await expect(page).toHaveURL(/#\/lesson\/24$/);
 await page.locator('.lesson-detail-purchase [data-landing-unlock="24"]').click();await expect(page).toHaveURL(/#\/register$/);
 await expect(page.locator('.auth-continuation')).toContainText('No payment required');
 expect(writes().filter(p=>/orders|payments/.test(p))).toEqual([]);
});

test('Mobile sticky uses the lower actual plan, hides around pricing/overlays/desktop and never orders',async({page})=>{
 const writes=await fixture(page,{offer:{...course,price:27125,guru_price:19900}});
 await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await page.goto('/#/course');
 const bar=page.locator('.course-sticky'),plan=bar.locator('.lab-plan-jump');
 await expect(bar).toBeHidden();
 const afterHero=async()=>page.locator('.lab-format').evaluate(el=>window.scrollTo({top:el.getBoundingClientRect().top+window.scrollY-20,behavior:'instant'}));
 await afterHero();await expect(bar).toBeVisible();await expect(bar).toContainText('$199');
 expect((await plan.boundingBox()).height).toBeGreaterThanOrEqual(48);
 expect(await bar.evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1})).toBe(true);
 const header=page.locator('body>.header');
 const revealHeader=async()=>{
  // A visible purchase bar does not mean the header has processed the downward
  // scroll yet. Observe the hidden state before simulating a separate up gesture.
  await expect(header).toHaveClass(/is-scroll-hidden/);
  await page.evaluate(()=>window.scrollBy({top:-40,behavior:'instant'}));
  await expect(header).not.toHaveClass(/is-scroll-hidden/);
 };
 await revealHeader();
 await page.locator('#menuBtn').click();await expect(bar).toBeHidden();
 await page.locator('#menuBtn').click();await afterHero();await expect(bar).toBeVisible();
 await revealHeader();
 await page.locator('#cartBtn').click();await expect(bar).toBeHidden();await page.locator('#closeCart').click();await afterHero();await expect(bar).toBeVisible();
 await page.setViewportSize({width:1440,height:900});await expect(bar).toBeHidden();
 await page.setViewportSize({width:320,height:844});await afterHero();await expect(bar).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 // Keyboard traversal must not leave a newly focused in-page action behind
 // the bar. The first action after the hero demo is the teacher link.
 await page.locator('.lab-hero .lab-demo-link').focus();
 await page.keyboard.press('Tab');await expect(page.locator('.lab-teacher-link')).toBeFocused();
 expect(await page.evaluate(()=>{const a=document.activeElement.getBoundingClientRect(),b=document.querySelector('.course-sticky');return b.hidden||a.bottom<=b.getBoundingClientRect().top+1})).toBe(true);
 await afterHero();await expect(bar).toBeVisible();
 // The anchor is a real keyboard target; navigation focuses the destination.
 await plan.focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/#\/course#prices$/);
 await expect(page.locator('#prices h2')).toBeFocused();await expect(bar).toBeHidden();
 await expect(page.locator('#prices [data-plan=guru]')).toBeVisible();
 expect(writes().filter(p=>/orders|payments/.test(p))).toEqual([]);
 await page.goto('/#/shop');await expect(bar).toHaveCount(0);
});

test('Unknown prices and unready/unknown demos fail closed, a single valid plan is still clear',async({page})=>{
 await fixture(page,{offer:{...course,price:null,guru_price:-1},lessons:[prep,{...demo,playback_ready:undefined},{...demo,id:25,title:'Leg circles',free:false,price:1500}]});
 await page.setViewportSize({width:390,height:844});await page.goto('/#/course');
 await expect(page.locator('.lab-hero .lab-plan-jump')).toHaveText('View plan availability');
 await expect(page.locator('.course-sticky,.lab-demo-link,.lab-free-section,#prices [data-order]')).toHaveCount(0);
 await expect(page.locator('#prices .lab-price-unavailable')).toHaveCount(2);
 await page.route('**/api/courses',r=>r.fulfill({json:{courses:[{...course,price:null,guru_price:12345}]}}));
 await page.reload();await expect(page.locator('#prices [data-plan=guru]')).toBeVisible();
 await expect(page.locator('#prices [data-plan=self]')).toHaveCount(0);
 await page.locator('.lab-format').evaluate(el=>window.scrollTo({top:el.getBoundingClientRect().top+window.scrollY-20,behavior:'instant'}));
 await expect(page.locator('.course-sticky')).toBeVisible();await expect(page.locator('.course-sticky')).toContainText('$123.45');
});

test('Authorized image, teacher credit, reviews and Spanish copy appear without autoplay or unapproved claims',async({page})=>{
 const path='/test-course-asset.svg';
 await fixture(page,{lang:'es',student:true,lessons:[prep,{...demo,cover_url:path}],media:{mentorship_portrait:{type:'image',url:path,alt:'Retrato autorizado',credit:'Crédito de prueba'},course_review_1:{type:'image',url:path,alt:'Reseña autorizada'}}});
 await page.goto('/#/course');await expect(page.locator('html')).toHaveAttribute('lang','es');
 await expect(page.locator('.lab-hero h1')).toHaveText('Mejora tu legwork sin estiramientos agotadores.');
 await expect(page.locator('.lab-hero .lab-plan-jump')).toHaveText('Elige tu plan');
 await expect(page.locator('.lab-hero .lab-demo-link')).toHaveAttribute('href','#/study/24');
 await expect(page.locator('.lab-hero .lab-demo-link')).toContainText('Clase gratis · 11 min');
 await expect(page.locator('.lab-hero .lab-demo-link')).not.toContainText('Necesitas una cuenta');
 await expect(page.locator('.lab-hero .lab-demo-art img')).toBeVisible();
 await expect(page.locator('.lab-teacher .course-author-portrait img')).toHaveAttribute('alt','Retrato autorizado');
 await expect(page.locator('.lab-teacher figcaption')).toContainText('Crédito de prueba');
 await expect(page.locator('.course-approved-reviews img')).toHaveAttribute('alt','Reseña autorizada');
 const sections=await page.locator('.lab-landing > section').evaluateAll(rows=>rows.map(row=>row.querySelector('h1,h2')?.textContent));
 expect(sections.indexOf('Opiniones de alumnas')).toBeLessThan(sections.indexOf('Elige tu plan'));
 await expect(page.locator('video[autoplay],iframe')).toHaveCount(0);
});

test('Non-default owner editorial copy and description are retained literally',async({page})=>{
 await fixture(page,{offer:{...course,title:'Owner program title',description:'Owner description & details'},pages:{course:{en:{headline:'Owner outcome <literal>',intro:'Owner instructor statement & details',eyebrow:'Owner editorial line',cta:'Select a learning plan'}}}});
 await page.goto('/#/course');await expect(page.locator('.lab-course-identity')).toHaveText('Owner program title');
 await expect(page.locator('.lab-hero h1')).toHaveText('Owner outcome <literal>');
 await expect(page.locator('.lab-description')).toHaveText('Owner instructor statement & details');
 await expect(page.locator('.lab-owner-description')).toHaveText('Owner description & details');
 await expect(page.locator('.lab-editorial-kicker')).toHaveText('Owner editorial line');
 await expect(page.locator('.lab-hero .lab-plan-jump')).toHaveText('Select a learning plan');
 await expect(page.locator('.lab-hero .lab-plan-jump')).toHaveAttribute('href','#/course#prices');
 await expect(page.locator('.lab-hero h1 literal')).toHaveCount(0);
});


test('Broken approved photos retire cleanly without an empty hero, portrait or review',async({page})=>{
 const path='/test-course-asset.svg';
 await fixture(page,{media:{course_hero:{type:'image',url:path,alt:'Approved cover'},mentorship_portrait:{type:'image',url:path,alt:'Approved portrait'},course_review_1:{type:'image',url:path,alt:'Approved review'}}});
 await page.route('**/test-course-asset.svg',r=>r.fulfill({status:404,body:''}));
 await page.goto('/#/course');
 await expect(page.locator('.lab-hero .course-photo')).toBeHidden();
 await expect(page.locator('.lab-teacher .course-author-portrait')).toBeHidden();
 await expect(page.locator('.course-approved-reviews')).toBeHidden();
 await expect(page.locator('.lab-hero .lab-plan-jump')).toBeVisible();
 await expect(page.locator('.lab-hero .lab-demo-link')).toBeVisible();
});
