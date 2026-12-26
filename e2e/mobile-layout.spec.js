import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Learn legwork.',price:16000,guru_price:36000};
const lessons=[{id:3,course_id:1,title:'Another class',free:0,price:1200,category:'Legwork',kind:'Element',level:'Beginner',duration:10,sort_order:3},{id:1,course_id:1,title:'Free introduction',free:1,price:0,category:'Warm-up',kind:'Warm-up',level:'Beginner',duration:12,sort_order:1},{id:2,course_id:1,title:'Practice a long lesson title with multiple techniques',free:0,price:1599,category:'Legwork',kind:'Element',level:'Intermediate',duration:14,sort_order:2}];
async function setup(page){
 await page.route('**/api/courses',r=>r.fulfill({json:{courses:[course]}}));
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons}}));
 await page.route('**/api/bundles',r=>r.fulfill({json:{bundles:[]}}));
 await page.route('**/api/me',r=>r.fulfill({json:{user:null}}));
 await page.route('**/api/media',r=>r.fulfill({json:{assets:{}}}));
 await page.route('**/api/mentorship/offers',r=>r.fulfill({json:{offers:[]}}));
 await page.route('**/api/content',r=>r.fulfill({json:{pages:{},documents:{}}}));
 await page.route('**/api/email/config',r=>r.fulfill({json:{registration_open:true,enabled:true,verification_required:false}}));
}
async function fits(page){
 const info=()=>page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('#app *')].filter(el=>{const r=el.getBoundingClientRect();return r.right>innerWidth+2&&r.width>0&&!el.closest('[class*="rail"],.home-gallery-grid,.home-approved-reviews,.course-review-track')}).slice(0,8).map(el=>el.tagName+'.'+el.className)}));
 await expect.poll(async()=>{const d=await info();return d.scroll-d.width},{message:'Horizontal overflow on '+page.url()+' '+JSON.stringify(await info())}).toBeLessThanOrEqual(1);
}
for(const [width,height] of [[320,568],[360,640],[375,667],[375,812],[390,844],[393,852],[412,915],[430,932],[480,800],[768,1024],[820,1180],[1024,768],[1280,800],[1440,900],[1920,1080]]){
 test('Public pages fit '+width+'×'+height+' viewport',async({page},info)=>{
  test.setTimeout(90000);
  await page.setViewportSize({width,height});
  await setup(page);
  for(const route of ['','courses','course','shop','lesson/2','mentorship','login','forgot-password','reset-password/'+ 'a'.repeat(64)]){
   await page.goto('/#/'+route);
   await expect(page.locator('#app .loading')).toHaveCount(0);
   await expect(page.locator('#app')).not.toContainText('Unable to load');
   await fits(page);
   if([390,1440,1920].includes(width))await page.screenshot({path:info.outputPath('student-visual-public-'+(route||'home').replace(/[^a-z0-9-]+/gi,'-')+'-'+width+'.png'),fullPage:true,animations:'disabled',timeout:15000});
  }
 });
}
test('Mobile cart and filters isolate focus and release background on close and resize',async({page})=>{
 await page.setViewportSize({width:390,height:820});
 await setup(page);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>({...l,playback_ready:true}))}}));
 await page.goto('/#/shop');
 await expect(page.locator('#shopFiltersToggle')).toBeVisible();
 await page.locator('#shopFiltersToggle').click();
 const panel=page.locator('#shopFilterPanel');
 await expect(panel).toHaveAttribute('aria-modal','true');
 await expect(page.locator('.shop-catalog')).toHaveAttribute('inert','');
 await expect(page.locator('#shopFiltersClose')).toBeFocused();
 await page.keyboard.press('Shift+Tab');
 expect(await page.evaluate(()=>document.querySelector('#shopFilterPanel').contains(document.activeElement))).toBe(true);
 await page.keyboard.press('Escape');
 await expect(page.locator('#shopFiltersToggle')).toBeFocused();
 await expect(page.locator('.shop-catalog')).not.toHaveAttribute('inert','');
 await page.locator('#cartBtn').click();
 await expect(page.locator('#cartDrawer')).toHaveClass(/open/);
 await expect(page.locator('#app')).toHaveAttribute('inert','');
 await page.keyboard.press('Escape');
 await expect(page.locator('#cartBtn')).toBeFocused();
 await expect(page.locator('#app')).not.toHaveAttribute('inert','');
 await page.locator('#shopFiltersToggle').click();
 await page.setViewportSize({width:1200,height:820});
 await expect(panel).toHaveClass(/is-open/);
 await expect(page.locator('.shop-catalog')).toHaveAttribute('inert','');
 await page.keyboard.press('Escape');await expect(panel).toBeHidden();await expect(page.locator('#shopFiltersToggle')).toBeFocused();
 await expect(page.locator('.shop-catalog')).not.toHaveAttribute('inert','');
});

test('Cart removal retains promo text and focus instead of jumping to the drawer header',async({page})=>{
 await setup(page);
 await page.goto('/#/shop');
 await expect(page.locator('#app .loading')).toHaveCount(0);
 await page.evaluate(()=>localStorage.setItem('legwork_cart','[2,3]'));
 await page.reload();
 await page.locator('#cartBtn').click();
 await page.locator('#bagPromoToggle').click();
 await page.locator('#bagPromoCode').fill('KEEP-ME');
 await page.locator('[data-remove="2"]').click();
 await expect(page.locator('#bagPromoCode')).toHaveValue('KEEP-ME');
 await expect(page.locator('[data-remove="3"]')).toBeFocused();
 await page.locator('[data-remove="3"]').click();
 await expect(page.locator('#cartExplore')).toBeVisible();
 await expect(page.locator('#cartUndo')).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(page.locator('#cartBtn')).toBeFocused();
});
test('A pending shop search cannot rebuild the page after the cart opens',async({page})=>{
 await setup(page);
 await page.goto('/#/shop');
 await expect(page.locator('#shopSearch')).toBeVisible();
 await page.locator('#shopSearch').fill('Practice');
 await page.locator('#cartBtn').click();
 await page.waitForTimeout(450);
 await expect(page.locator('#cartDrawer')).toHaveClass(/open/);
 await expect(page.locator('#closeCart')).toBeFocused();
 await expect(page.locator('#app')).toHaveAttribute('inert','');
 await page.keyboard.press('Escape');
 await expect(page.locator('#app')).not.toHaveAttribute('inert','');
});

test('Compact mobile login and cart retain visible actions on short screens',async({page})=>{
 await page.setViewportSize({width:320,height:568});await setup(page);
 await page.goto('/#/login');
 await expect(page.locator('#authForm')).toBeVisible();
 const otp=page.locator('.auth-otp-disclosure');
 await expect(otp).not.toHaveAttribute('open','');
 await otp.locator('summary').click();
 await expect(otp.locator('input[name=otp]')).toBeVisible();
 await expect(page.locator('#authForm button[type=submit]')).toBeVisible();
 await fits(page);
 await page.goto('/#/shop');
 await page.locator('#cartBtn').click();
 await expect(page.locator('#cartDrawer')).toHaveClass(/open/);
 const dimensions=await page.locator('#cartDrawer').evaluate(el=>({width:el.getBoundingClientRect().width,viewport:document.documentElement.clientWidth}));
 expect(Math.abs(dimensions.width-dimensions.viewport)).toBeLessThanOrEqual(1);
 await page.locator('#closeCart').click();
 await expect(page.locator('#cartBtn')).toBeFocused();
 await page.setViewportSize({width:667,height:375});await fits(page);
});

test('A mobile keyboard-sized viewport does not move fixed navigation into document flow',async({page})=>{
 await page.setViewportSize({width:390,height:844});await setup(page);await page.goto('/#/login');
 const email=page.locator('#authForm input[name=email]');await expect(email).toBeVisible();
 await email.focus();
 await page.setViewportSize({width:390,height:520});
 await expect(page.locator('html')).toHaveClass(/is-mobile-keyboard-open/);
 await email.blur();await page.setViewportSize({width:390,height:844});
 await expect(page.locator('html')).not.toHaveClass(/is-mobile-keyboard-open/);
});
test('Long mobile bag preserves its scrolling container and promo after a removal',async({page})=>{
 await page.setViewportSize({width:390,height:640});await setup(page);
 const many=Array.from({length:14},(_,i)=>({...lessons[2],id:100+i,title:'Long practice class '+(i+1)}));
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:many}}));
 await page.addInitScript(ids=>localStorage.setItem('legwork_cart',JSON.stringify(ids)),many.map(l=>l.id));
 await page.goto('/#/shop');await page.locator('#cartBtn').click();
 const body=page.locator('#cartBody');await expect(page.locator('[data-remove="113"]')).toBeAttached();
 await page.locator('#bagPromoToggle').click();
 await page.locator('#bagPromoCode').fill('KEEP-MOBILE');
 await page.locator('[data-remove="110"]').scrollIntoViewIfNeeded();
 const before=await body.evaluate(el=>el.scrollTop);expect(before).toBeGreaterThan(0);
 await page.locator('[data-remove="110"]').click();
 await expect(page.locator('#bagPromoCode')).toHaveValue('KEEP-MOBILE');
 await expect(page.locator('[data-remove="111"]')).toBeFocused();
 expect(await body.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
 await page.locator('#closeCart').click();await expect(page.locator('#app')).not.toHaveAttribute('inert','');
});

test('Unavailable products and policies use readable recovery layouts and localized controls',async({page})=>{
 await page.setViewportSize({width:320,height:640});await setup(page);
 await page.addInitScript(()=>{if(!localStorage.getItem('legwork_lang'))localStorage.setItem('legwork_lang','es')});
 await page.route('**/api/content',r=>r.fulfill({json:{pages:{},documents:{privacy:{en:'Privacy document.\\n\\nSecond paragraph.'}}}}));
 await page.goto('/#/lesson/999999');
 await expect(page.locator('.public-state h1')).toHaveText('Clase no encontrada');
 await expect(page.locator('.public-state-actions a')).toHaveAttribute('href','#/shop');
 await fits(page);
 await page.goto('/#/policy/privacy');
 await expect(page.locator('.public-policy h1')).toBeVisible();
 await expect(page.locator('.policy-language-note')).toContainText('Este documento no está disponible en el idioma actual.');
 await expect(page.locator('.policy-document')).toHaveCount(0);
 await fits(page);
 await page.evaluate(()=>localStorage.setItem('legwork_lang','en'));
 await page.reload();
 await expect(page.locator('.policy-document')).toHaveAttribute('lang','en');
 await expect(page.locator('.policy-language-note')).toHaveCount(0);
 await expect(page.locator('.policy-document')).toContainText('Privacy document.');
 await fits(page);
});

test('Phone catalog and student library retain readable text and full-size controls',async({page})=>{
 await page.setViewportSize({width:320,height:680});
 await setup(page);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>({...l,playback_ready:true}))}}));
 await page.goto('/#/shop');
 const card=page.locator('.shop-results-grid .public-catalog-card').filter({has:page.getByRole('heading',{name:lessons[2].title,exact:true})});
 await expect(card).toBeVisible();
 const font=locator=>locator.evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
 const height=locator=>locator.evaluate(el=>el.getBoundingClientRect().height);
 expect(await font(card.locator('h3'))).toBeGreaterThanOrEqual(14);
 expect(await font(card.locator('.lesson-catalog-meta'))).toBeGreaterThanOrEqual(12);
 await expect(card.locator('[data-practice-save]')).toHaveCount(0);
 for(const control of [card.locator('.public-catalog-action'),card.locator('h3 a')]){
  await control.scrollIntoViewIfNeeded();
  const target=await control.evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height,hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}});
  expect(target.width).toBeGreaterThanOrEqual(44);expect(target.height).toBeGreaterThanOrEqual(44);expect(target.hit).toBe(true);
 }
 await expect(card.locator('.public-catalog-action')).toHaveAccessibleName('Add to bag: '+lessons[2].title);
 await fits(page);
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:88,role:'student',name:'Mobile student'}}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[2,3],progress:[],orders:[],mentorships:[]}}));
 for(const [path,json] of Object.entries({'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}}))await page.route('**'+path,r=>r.fulfill({json}));
 await page.reload();await expect(page.locator('#accountLabel')).toHaveText('Student App');
 await page.goto('/#/account?tab=lessons');
 const library=page.locator('#studentLibraryMount'),student=library.locator('.library-lesson-row').filter({has:page.locator('a[href="#/study/2"]')});
 await expect(student).toBeVisible();
 expect(await font(student.locator('.library-row-copy strong'))).toBeGreaterThanOrEqual(15);
 expect(await font(student.locator('.library-row-copy small').first())).toBeGreaterThanOrEqual(13);
 expect(await height(student.locator('.student-save-icon'))).toBeGreaterThanOrEqual(44);
 expect(await height(library.locator('[data-library-category=all]'))).toBeGreaterThanOrEqual(44);
 await fits(page);
});

test('Phone home media uses posters while intentional mentorship video controls remain available',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await setup(page);
 const poster='/assets/mobile-promo-poster-fixture.png';
 const background='/assets/mobile-promo-background-fixture.mp4';
 const example='/assets/mobile-promo-example-fixture.mp4';
 const heroPreview='/assets/mobile-promo-mentor-hero-fixture.mp4';
 await page.route('**/api/media',r=>r.fulfill({json:{assets:{
  mentorship_hero_video:{type:'video',url:heroPreview},
  mentorship_hero_poster:{type:'image',url:poster,alt:'Mentorship poster'},
  mentorship_example_video:{type:'video',url:example},
  mentorship_example:{type:'image',url:poster,alt:'Example poster'},
  home_hero_video:{type:'video',url:background},
  home_hero_poster:{type:'image',url:poster,alt:'Home poster'},
  home_course_video:{type:'video',url:background},
  home_course_poster:{type:'image',url:poster,alt:'Course poster'}
 }}}));
 await page.route('**/assets/mobile-promo-*.mp4',r=>r.fulfill({status:404,body:''}));
 await page.route('**/assets/mobile-promo-poster-fixture.png',r=>r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jlh8AAAAASUVORK5CYII=','base64')}));
 const requested=[];
 page.on('request',r=>{if(r.url().endsWith(background))requested.push(r.url())});
 await page.goto('/#/mentorship');
 const hero=page.locator('.mentor-public-photo video[controls]'),exampleVideo=page.locator('.mentor-example-screen video[controls]');
 await expect(hero).toHaveAttribute('poster',poster);await expect(hero.locator('source')).toHaveAttribute('src',heroPreview);
 await expect(exampleVideo.locator('source')).toHaveAttribute('src',example);
 for(const preview of [hero,exampleVideo]){await expect(preview).toHaveAttribute('preload','none');await expect(preview).not.toHaveAttribute('autoplay','');expect(await preview.evaluate(v=>v.paused)).toBe(true);}
 await page.goto('/#/');
 await expect(page.locator('.funnel-hero-photo img.media-photo')).toHaveAttribute('src',poster);
 await expect(page.locator('.funnel-course .funnel-product-photo img.media-photo')).toHaveAttribute('src',poster);
 await expect(page.locator('.funnel-course video')).toHaveCount(0);
 expect(requested).toEqual([]);
});

test('Phone catalog keeps two-column widescreen covers and readable controls',async({page})=>{
 await setup(page);
 await page.setViewportSize({width:390,height:844});
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>({...l,playback_ready:true}))}}));
 await page.goto('/#/shop');
 const grid=page.locator('.shop-results-grid'),card=grid.locator('.public-catalog-card').filter({has:page.getByRole('heading',{name:lessons[2].title,exact:true})});
 await expect(card).toBeVisible();
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});await card.scrollIntoViewIfNeeded();
  const sizes=await card.evaluate(el=>{
   const cover=el.querySelector('.public-catalog-cover').getBoundingClientRect(),title=el.querySelector('h3'),body=el.querySelector('.public-catalog-copy').getBoundingClientRect(),button=el.querySelector('.public-catalog-action').getBoundingClientRect();
   return {columns:getComputedStyle(el.parentElement).gridTemplateColumns.split(' ').length,cover:cover.width,ratio:cover.height/cover.width,coverBottom:cover.bottom,bodyTop:body.top,title:parseFloat(getComputedStyle(title).fontSize),buttonHeight:button.height,buttonWidth:button.width};
  });
  expect(sizes.columns).toBe(2);expect(sizes.cover).toBeGreaterThan(90);expect(sizes.ratio).toBeCloseTo(9/16,1);expect(sizes.coverBottom).toBeLessThanOrEqual(sizes.bodyTop);expect(sizes.title).toBeGreaterThanOrEqual(14);expect(sizes.buttonHeight).toBeGreaterThanOrEqual(44);expect(sizes.buttonWidth).toBeGreaterThanOrEqual(44);await expect(card.locator('[data-practice-save]')).toHaveCount(0);
  await fits(page);
 }
});

test('Editorial classroom keeps primary actions before lesson resources on phone',async({page})=>{
 await setup(page);
 const user={id:11,role:'student',name:'Student'};
 const lesson={id:2,title:'Floor routine with a long technique title',kind:'Tutorial',level:'Beginner',duration:15,completed:false,homework_url:'',video_available:true,content:{}};
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/me',r=>r.fulfill({json:{user}}));
 await page.route('**/api/account/activity',r=>r.fulfill({json:{ok:true}}));
 for(const [path,json] of Object.entries({'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}}))await page.route('**'+path,r=>r.fulfill({json}));
 await page.route('**/api/learning/2/notes',r=>r.fulfill({json:{note:{body:'',revision:0}}}));
 await page.route('**/api/learning/2',r=>r.fulfill({json:{lesson,course:{id:1,title:'Legwork Lab',tier:'guru'},syllabus:[{id:1,title:'Previous',duration:12,kind:'Tutorial',accessible:true,completed:true},{id:2,title:lesson.title,duration:15,kind:'Tutorial',accessible:true,completed:false},{id:3,title:'Next',duration:8,kind:'Tutorial',accessible:true,completed:false}]}}));
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/study/2');
 await expect(page.locator('.study-title')).toHaveText(lesson.title);
 await expect(page.locator('.study-lesson-position')).toHaveText('2 / 3');
 await expect(page.locator('.study-content [role=progressbar]')).toHaveCount(0);
 await expect(page.locator('#studySidebar [role=progressbar]')).toHaveCount(1);
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});
  const geometry=await page.locator('.study-content').evaluate(el=>{
   const box=s=>el.querySelector(s).getBoundingClientRect();
   return {videoTop:box('.study-primary-video').top,videoBottom:box('.study-primary-video').bottom,title:box('.study-title').bottom,complete:box('#studyComplete').height,bookmark:box('#studyBookmark').height,actionsTop:box('.study-controls').top,actions:box('.study-controls').bottom,tabs:box('.study-tabs').top};
  });
  expect(geometry.title).toBeLessThanOrEqual(geometry.videoTop);
  expect(geometry.videoBottom).toBeLessThanOrEqual(geometry.actionsTop);
  expect(geometry.complete).toBeGreaterThanOrEqual(48);
  expect(geometry.bookmark).toBeGreaterThanOrEqual(48);
  expect(geometry.actions).toBeLessThanOrEqual(geometry.tabs);
  await fits(page);
 }
 await expect(page.locator('iframe')).toHaveCount(0);
 await page.getByRole('tab',{name:'Notes',exact:true}).click();
 await expect(page.locator('#study-tab-notes')).toBeVisible();await expect(page.locator('#studyPrivateNote')).toBeEnabled();
});
