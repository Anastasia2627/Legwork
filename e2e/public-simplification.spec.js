import {test,expect} from '@playwright/test';
const course={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Technique and control',price:16000,guru_price:22000};
const lessons=[
 {id:1,title:'Prestart · The basics',curriculum_group:'prestart',duration:10},
 {id:2,title:'Leg Wave',curriculum_group:'unassigned',duration:12},
 {id:3,title:'Lesson 8 · Leg Throw Over the Pole (Free Demo)',curriculum_group:'tutorial',duration:14,free:1}
].map((l,i)=>({course_id:1,slug:'legwork-lab',sort_order:i,category:'Legwork',kind:'Element',level:'Beginner',equipment:'Pole',price:1500,free:0,playback_ready:true,...l}));
async function fixture(page,courses=[course],catalog=lessons){
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const data={'/api/me':{user:null,features:{}},'/api/courses':{courses},'/api/lessons':{lessons:catalog},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Unavailable in fixture'}});
 });
}
test('Single published program links resolve to the canonical course with both explicit plans',async({page},info)=>{
 await fixture(page);
 const routes=[['courses',/#\/course$/],['course',/#\/course$/],['course/legwork-lab',/#\/course\/legwork-lab$/],['course#prices',/#\/course#prices$/],['shop?program=1',/#\/course#prices$/]];
 for(const [route,hash] of routes){
  await page.goto('/#/'+route);await expect(page).toHaveURL(hash);
  await expect(page.locator('.lab-course-identity')).toHaveText(course.title);
  await expect(page.locator('#prices .price-card')).toHaveCount(2);
  await expect(page.locator('#prices [data-order="course"][data-id="1"]')).toHaveCount(2);
  await expect(page.locator('.lab-hero .lab-demo-link[href="#/lesson/3"]')).toBeVisible();
  await expect(page.locator('#courseMenuToggle')).toBeHidden();
  await expect(page.locator('#nav [data-i18n="courses"]')).toHaveAttribute('href','#/course');
  await expect(page.locator('#courseProgramAccordion .course-curriculum-lesson')).toHaveCount(3);
  await expect(page.locator('.shop-results-grid')).toHaveCount(0);
 }
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
  await page.screenshot({path:info.outputPath('single-program-course-'+width+'.png'),fullPage:true,animations:'disabled'});
 }
 await page.locator('#prices [data-plan="guru"]').click();await expect(page).toHaveURL(/#\/login$/);
 await expect(page.locator('.auth-continuation')).toContainText('Legwork Lab · Guru');
});
test('Multiple published courses keep the directory',async({page})=>{
 await fixture(page,[course,{...course,id:2,slug:'wave-lab',title:'Wave Like a Boss'}]);
 await page.goto('/#/courses');await expect(page.locator('#app h1').filter({hasText:'Online pole dance courses'})).toBeVisible();
 await expect(page).toHaveURL(/#\/courses$/);
 const mobileMenu=page.locator('#menuBtn');
 if(await mobileMenu.isVisible())await mobileMenu.click();
 const courseMenu=page.locator('.header-course-menu');
 await expect(courseMenu).toBeVisible();
 const toggle=courseMenu.getByRole('button',{name:'Show course list'});
 await toggle.click();
 await expect(courseMenu.locator('#coursesPopup')).toBeVisible();
 await expect(courseMenu.getByRole('link',{name:'Wave Like a Boss'})).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(courseMenu.locator('#coursesPopup')).toBeHidden();
 await expect(toggle).toBeFocused();
});

test('Video lessons use one grid and a single filter panel',async({page},info)=>{
 await fixture(page);await page.setViewportSize({width:390,height:844});
 await page.goto('/#/shop');
 await expect(page.locator('.shop-results-grid .public-catalog-card')).toHaveCount(3);
 await expect(page.locator('.shop-view-toggle,.catalog-finder,#shopSavedShelf,#quickAddLesson')).toHaveCount(0);
 await page.locator('#shopFiltersToggle').click();
 await expect(page.locator('#shopFilterPanel')).toBeVisible();
 await page.locator('#shopFiltersClose').click();
 await expect(page.locator('#shopFilterPanel')).toBeHidden();
 await page.goto('/#/shop?free=1');
 await expect(page.locator('.shop-results-grid .public-catalog-card')).toHaveCount(1);
 await page.screenshot({path:info.outputPath('simplified-shop-390.png'),fullPage:true,animations:'disabled'});
});

test('Secondary courses use the same minimal navigation and direct free lesson',async({page})=>{
 const second={...course,id:2,slug:'wave-lab',title:'Wave Like a Boss'};
 await fixture(page,[course,second],[...lessons,{...lessons[2],id:4,course_id:2,slug:'wave-lab',title:'Free Wave lesson'}]);
 await page.goto('/#/course/wave-lab');
 await expect(page.locator('.ref-course-hero h1')).toHaveText(second.title);
 await expect(page.locator('#courseSticky,.course-kicker,[data-program-mode]')).toHaveCount(0);
 await expect(page.locator('.course-hero-actions a[href="#/lesson/4"]')).toBeVisible();
 await expect(page.locator('#courseProgramGrid .course-program-card')).toHaveCount(1);
});
