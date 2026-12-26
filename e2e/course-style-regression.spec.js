import {test,expect} from '@playwright/test';

const widths=[320,390,768,1440];

// The approved hierarchy is deliberately stronger on large screens. Check
// actual rendered text and actions, not one desktop-size cap on every viewport.
async function expectCourseHero(page,width){
 await page.setViewportSize({width,height:844});
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 const sizes=await page.evaluate(()=>{
  const title=document.querySelector('.lab-hero h1'),hero=getComputedStyle(title),bounds=title.getBoundingClientRect();
  const range=document.createRange();range.selectNodeContents(title);
  const textRects=[...range.getClientRects()];
  const cta=document.querySelector('.course-hero-actions > .btn').getBoundingClientRect();
  const fontSize=s=>parseFloat(getComputedStyle(document.querySelector(s)).fontSize);
  return {
   heroSize:parseFloat(hero.fontSize),font:hero.fontFamily,body:parseFloat(getComputedStyle(document.body).fontSize),
   programSize:fontSize('.lab-program h2'),aboutSize:fontSize('.lab-about h2'),
   textFits:textRects.length>0&&title.scrollWidth<=title.clientWidth+1&&textRects.every(r=>r.left>=bounds.left-1&&r.right<=bounds.right+1),
   lines:Math.round(bounds.height/parseFloat(hero.lineHeight)),
   ctaHeight:cta.height,ctaFits:cta.left>=-1&&cta.right<=innerWidth+1&&cta.top>=0&&cta.bottom<=innerHeight+1,
   overlap:cta.left<bounds.right&&cta.right>bounds.left&&cta.top<bounds.bottom&&cta.bottom>bounds.top,
   overflow:document.documentElement.scrollWidth>innerWidth+1
  };
 });
 expect(sizes.font).toContain('DM Sans');
 expect(sizes.heroSize).toBeGreaterThanOrEqual(32);
 expect(sizes.heroSize).toBeLessThanOrEqual(width<=760?36:60);
 expect(sizes.heroSize).toBeGreaterThan(sizes.programSize);
 expect(sizes.programSize).toBeGreaterThan(sizes.aboutSize);
 expect(sizes.body).toBeGreaterThanOrEqual(16);
 expect(sizes.textFits).toBe(true);
 expect(sizes.lines).toBeLessThanOrEqual(6);
 expect(sizes.ctaHeight).toBeGreaterThanOrEqual(48);
 expect(sizes.ctaFits).toBe(true);
 expect(sizes.overlap).toBe(false);
 expect(sizes.overflow).toBe(false);
}

test('course page shows a readable hierarchy, clear choices and loaded styles',async ({page})=>{
 const failedStyles=[];
 page.on('response',response=>{if(response.url().includes('/css/')&&response.status()>=400)failedStyles.push(response.status())});
 await page.goto('/#/course');
 await expect(page.locator('.lab-hero h1')).toBeVisible();
 expect(failedStyles).toEqual([]);
 await expect(page.locator('.lab-course-identity')).toHaveText('Legwork Lab');
 await expect(page.locator('.lab-hero h1')).toHaveText('Improve your legwork without exhausting stretching.');
 await expect(page.locator('.lab-outcomes .lab-skill')).toHaveCount(5);
 await expect(page.locator('.lab-outcomes .lab-skill').first()).toBeVisible();
 await expect(page.locator('.course-pricing-section .price-card')).toHaveCount(2);
 await expect(page.locator('.course-journey-grid')).toHaveCount(0);
 await expect(page.locator('#courseProgramAccordion')).toBeVisible();
 // Verify the responsive typography on the genuine seeded course at every
 // supported size while keeping the existing loaded styles and content checks.
 for(const width of widths)await expectCourseHero(page,width);
});

test('mobile course, classes and mentorship keep controls visible',async ({page})=>{
 await page.setViewportSize({width:390,height:844});
 for(const [route,required] of [
  ['/#/course','.course-pricing-section'],
  ['/#/shop','#shopSearch'],
  ['/#/mentorship','#request .mentor-public-plan']
 ]){
  await page.goto(route);
  await expect(page.locator(required).first()).toBeVisible();
  if(route.includes('mentorship')){
   await expect(page.locator('#request .mentor-public-plan [data-mentor-entry="Basic"]')).toBeVisible();
   await expect(page.locator('#request .mentor-public-plan [data-mentor-entry="Deep"]')).toBeVisible();
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+4)).toBe(true);
 }
});


test('long course titles wrap without clipping or pushing the primary action out of view',async ({page})=>{
 const {courses}=await (await page.request.get('/api/courses')).json();
 const {lessons}=await (await page.request.get('/api/lessons')).json();
 const original=courses.find(c=>c.slug==='legwork-lab');
 expect(original).toBeTruthy();
 // Synthetic content and a geometry-only cover, not a real editorial change.
 let title=original.title,withCover=false;
 await page.route('**/api/courses',r=>r.fulfill({json:{courses:[{...original,title}]}}));
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>({...l,cover_url:'',thumbnail_available:0}))}}));
 await page.route('**/api/content',r=>r.fulfill({json:{pages:{course:{en:{headline:title, intro:'Owner-custom intro'}}},documents:{}}}));
 await page.route('**/api/media',r=>r.fulfill({json:{assets:withCover?{course_hero:{type:'image',url:'/fixture-course-cover.svg',alt:'Synthetic cover geometry'}}:{}}}));
 await page.route('**/fixture-course-cover.svg',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#f5f5f7"/></svg>'}));
 const titles=['Advanced Legwork, Floorwork and Transitions Technique','Advanced FlexibilityWithoutExhaustingStretching'];
 for(const [index,value] of titles.entries()){
  title=value;
  for(const media of [false,true]){
   withCover=media;
   for(const width of widths){
    await page.setViewportSize({width,height:844});
    await page.goto('/?hero-fixture='+index+'-'+Number(media)+'-'+width+'#/course');
    await expect(page.locator('.lab-course-identity')).toHaveText(title);
    await expect(page.locator('.lab-hero h1')).toHaveText(title);
    await expect(page.locator('.lab-description')).toHaveText('Owner-custom intro');
    if(withCover){
     await expect(page.locator('.course-photo img')).toBeVisible();
     await page.locator('.course-photo img').evaluate(el=>el.decode());
    }else await expect(page.locator('.ux-course-placeholder')).toBeHidden();
    await expectCourseHero(page,width);
   }
  }
 }
});
