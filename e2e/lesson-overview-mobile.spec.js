import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:36000};
const lesson={id:26,course_id:1,title:'Parterre Side Leg Waves',price:1500,free:0,playback_ready:true,category:'Legwork',kind:'Element',level:'All levels',equipment:'Any support',duration:0};
async function fixture(page,{user=null,owned=false,lessons=[lesson]}={}){
 const calls=[];
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;calls.push(path);
  const data={'/api/me':{user},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}},'/api/dashboard':{enrollments:[],lessonAccess:owned?[26]:[]},'/api/email/config':{enabled:true,registration_open:true}};
  if(path==='/api/lessons/26/thumbnail')return route.fulfill({status:404,body:''});
  if(path==='/api/learning/26')return route.fulfill({json:{lesson:{...lesson,video_available:true,content:{}},course,syllabus:[]}});
  return route.fulfill({json:data[path]||{}});
 });
 return calls;
}
test('Owned lesson starts on the first mobile screen with a single entry to the classroom',async({page},info)=>{
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 const calls=await fixture(page,{user:{id:11,role:'student',name:'Fixture'},owned:true});
 await page.setViewportSize({width:320,height:610});await page.goto('/#/lesson/26');
 const section=page.locator('.single-lesson-detail'),heading=section.getByRole('heading',{name:lesson.title}),start=section.getByRole('button',{name:'Почати урок'});
 await expect(heading).toBeInViewport({ratio:1});await expect(start).toBeInViewport({ratio:1});
 await expect(section.locator('.lesson-detail-media')).toHaveCount(0);await expect(section.locator('nav a')).toHaveCount(1);
 await expect(section.locator('.lesson-access-summary')).toContainText('У вашій бібліотеці');
 await expect(section.locator('.price')).toHaveText('$15');await expect(section).not.toContainText('Duration not listed');
 await expect(section.locator('[data-watch]')).toHaveCount(1);await expect(section.locator('[data-unlock-lesson]')).toHaveCount(0);
 await expect(section.locator('iframe,video')).toHaveCount(0);
 expect(calls.filter(path=>path.startsWith('/api/learning/'))).toEqual([]);
 for(const width of [320,390,1440]){
  await page.setViewportSize({width,height:610});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  if(width===390)await page.screenshot({path:info.outputPath('lesson-overview-390.png')});
 }
 await start.click();await expect(page).toHaveURL(/#\/study\/26$/);
 await expect(page.getByRole('button',{name:'Play '+lesson.title})).toBeVisible();
 await expect(page.locator('#studyVideoHost iframe')).toHaveCount(0);
});
test('Locked lesson shows the real price, intact plan picker and direct sign-in for existing purchases',async({page})=>{
 await fixture(page);await page.setViewportSize({width:320,height:610});await page.goto('/#/lesson/26');
 const section=page.locator('.single-lesson-detail'),trigger=section.getByRole('button',{name:'Choose access'});
 await expect(trigger).toBeInViewport({ratio:1});await expect(section.locator('.price')).toHaveText('$15');
 await trigger.click();const dialog=page.getByRole('dialog',{name:'Choose your access'});
 await expect(dialog.locator('.lesson-access-single')).toContainText('$15');
 await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
 await section.getByRole('button',{name:'Already purchased? Sign in'}).click();
 await expect(page.locator('#authForm')).toBeVisible();expect(await page.evaluate(()=>sessionStorage.getItem('legwork_login_return'))).toBe('#/study/26');
});
test('A broken cover collapses without hiding the lesson action',async({page})=>{
 await fixture(page,{lessons:[{...lesson,thumbnail_available:true}]});await page.goto('/#/lesson/26');
 await expect(page.locator('.lesson-detail-media')).toHaveClass(/artwork-unavailable/);
 await expect(page.locator('.lesson-detail-media')).toBeHidden();
 await expect(page.getByRole('button',{name:'Choose access'})).toBeVisible();
});
