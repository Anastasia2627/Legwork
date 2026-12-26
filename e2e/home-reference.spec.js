import {test,expect} from '@playwright/test';
const course={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Full program',price:16000,guru_price:36000};
const demo={id:24,course_id:1,slug:'legwork-lab',title:'Lesson 8 · Leg Throw Over the Pole (Free Demo)',free:true,price:0,playback_ready:true,duration:12};
test.beforeEach(async({page})=>{for(const [p,json] of Object.entries({'/api/courses':{courses:[course]},'/api/lessons':{lessons:[demo]},'/api/bundles':{bundles:[]},'/api/me':{user:null},'/api/email/config':{registration_open:true,enabled:true,verification_required:false}}))await page.route('**'+p,r=>r.fulfill({json}));});
test('Acquisition homepage separates free entry from course purchase',async({page})=>{
 await page.goto('/#/');
 await expect(page.locator('.funnel-hero h1')).toBeVisible();
 await expect(page.locator('[data-funnel-entry=free]')).toHaveAttribute('href','#/lesson/24');
 await expect(page.locator('.funnel-course')).toHaveAttribute('href','#/course');
 await expect(page.locator('.home-story')).toHaveCount(0);
 await expect(page.locator('#bookSubscribeForm')).toHaveCount(0);
 await page.locator('[data-funnel-entry=free]').click();
 await expect(page.locator('.lesson-landing h1')).toBeVisible();
 await page.locator('.lesson-detail-purchase [data-landing-unlock="24"]').click();
 await expect(page.locator('#authForm input[name=name]')).toBeVisible();
 expect(await page.evaluate(()=>sessionStorage.getItem('legwork_login_return'))).toBe('#/study/24');
});
test('Mobile homepage stays in viewport at common phone widths',async({page})=>{
 await page.goto('/#/');
 await expect(page.locator('.funnel-hero h1')).toBeVisible();
 for(const width of [320,360,390,430,1280]){
  await page.setViewportSize({width,height:844});
  const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,view:innerWidth,button:document.querySelector('[data-funnel-entry=free]').getBoundingClientRect().height}));
  expect(size.scroll).toBeLessThanOrEqual(size.view+1);expect(size.button).toBeGreaterThanOrEqual(44);
 }
});
test('Original biography and awards remain on About',async({page})=>{
 await page.goto('/#/about');
 await expect(page.locator('.home-story .home-journey-item')).toHaveCount(5);
 await expect(page.locator('.home-awards-highlights li')).toHaveCount(4);
 const history=page.locator('.home-awards-history');
 await expect(history).not.toHaveAttribute('open','');
 await history.locator('summary').click();
 await expect(history.locator('.home-awards-category')).toHaveCount(3);
 await expect(page.locator('#bookSubscribeForm')).toBeVisible();
});

for(const poster of ['missing','available','broken'])test('Free lesson entrance with '+poster+' poster',async({page})=>{
 if(poster!=='missing'){
  await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:[{...demo,cover_url:'/assets/demo-poster.png'}]}}));
  await page.route('**/assets/demo-poster.png',r=>poster==='broken'?r.fulfill({status:404,body:''}):r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jlh8AAAAASUVORK5CYII=','base64')}));
 }
 await page.goto('/#/');
 const row=page.locator('.home-free-layout'),cover=row.locator('.funnel-demo-cover');
 await row.scrollIntoViewIfNeeded();
 if(poster==='available'){await expect(cover).toBeVisible();await expect.poll(()=>cover.locator('img').evaluate(el=>el.naturalWidth)).toBeGreaterThan(0)}
 else{await expect(cover).toBeHidden();await expect(row).toHaveCSS('display','block')}
 await expect(row.getByRole('heading',{level:3})).toContainText('Leg Throw Over the Pole');
 const entry=row.locator('.funnel-free-button');await expect(entry).toHaveAttribute('href','#/lesson/24');await entry.click();
 await expect(page.locator('.lesson-landing h1')).toBeVisible();
});

for(const [lang,heading,accent,question] of [
 ['en','Master legwork.','Move your own way.','Can I try a class before buying?'],
 ['es','Domina el legwork.','Muévete a tu manera.','¿Puedo probar una clase antes de comprar?'],
 ['uk','Опануй legwork.','Рухайся по-своєму.','Чи можна спробувати урок до покупки?']
])test('Guest hierarchy, source photos and readable copy at six widths in '+lang,async({page})=>{
 await page.addInitScript(language=>localStorage.setItem('legwork_lang',language),lang);
 await page.route('**/api/content',r=>r.fulfill({json:{pages:{},documents:{}}}));
 await page.route('**/api/media',r=>r.fulfill({json:{assets:{}}}));
 await page.goto('/#/');
 const home=page.locator('.guest-school');
 await expect(home.locator('h1')).toHaveText(heading+' '+accent);
 await expect(home.locator('.funnel-faq summary').nth(1)).toHaveText(question);
 await expect(home.locator('.funnel-hero-photo img')).toHaveAttribute('fetchpriority','high');
 await expect(home.locator('.funnel-teacher-photo img')).toHaveAttribute('loading','lazy');
 await expect(home.locator('.guest-offers > section').first()).toHaveClass(/guest-program/);
 await expect(home.locator('.guest-offers > section').last()).toHaveClass(/guest-trial/);
 for(const width of [320,360,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  for(const selector of ['.funnel-hero h1','.funnel-intro','.funnel-trust span','.guest-trial p','.guest-format p','.funnel-faq summary','.funnel-hero .guest-try']){
   await expect(home.locator(selector).first()).toHaveCSS('color','rgb(25, 25, 27)');
  }
  await expect(home.locator('h1 span')).toHaveCSS('color','rgb(207, 0, 60)');
  const photo=await home.locator('.funnel-hero-photo img').boundingBox(),copy=await home.locator('.funnel-hero-copy').boundingBox();
  if(width<=760)expect(photo.y+photo.height).toBeLessThanOrEqual(copy.y);
  else expect(copy.x+copy.width).toBeLessThanOrEqual(photo.x);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
});

test('Guest FAQ opens and closes from keyboard; only a real numbered demo title supplies its localized number',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 await page.goto('/#/');
 const detail=page.locator('.guest-school .funnel-faq details').first(),summary=detail.locator('summary');
 await summary.focus();await summary.press('Enter');await expect(detail).toHaveAttribute('open','');
 await summary.press('Space');await expect(detail).not.toHaveAttribute('open','');
 expect((await summary.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await expect(page.locator('.guest-demo-info h3')).toHaveText('Leg Throw Over the Pole');
 await expect(page.locator('.guest-demo-info .lesson-catalog-meta')).toContainText('Урок 8');
});
