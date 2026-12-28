import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:36000};
const paid={id:2,course_id:1,title:'A detailed pole technique for advanced students',price:1500,free:0,playback_ready:true,category:'Legwork',kind:'Element',duration:12,level:'Advanced',description:Array(12).fill('Practice the sequence at your own pace, with careful preparation and a complete breakdown of each movement.').join('\n')};
const free={...paid,id:24,title:'Free demonstration',price:0,free:1,description:'Try this lesson for free.'};
const bundle={id:5,title:'Technique collection',price:2700,lesson_ids:[2,24],description:paid.description};
async function fixture(page,user=null,lang='en'){
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 const data={'/api/me':{user},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[paid,free]},'/api/bundles':{bundles:[bundle]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/email/config':{enabled:true,registration_open:true,verification_required:false},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/account/email-status':{verified:true,verification_required:false},'/api/payments/config':{enabled:false},'/api/account/activity':{ok:true},'/api/learning/24':{lesson:{...free,free:true,content:{},video_available:true,completed:false,homework_url:''},course:{...course,tier:'none'},syllabus:[{...free,accessible:true}]}};
 let writes=0,logins=0;
 await page.route('**/api/**',r=>{
  const path=new URL(r.request().url()).pathname;
  if(path==='/api/auth/login'){logins++;data['/api/me']={user:{id:42,role:'student',name:'Fixture student'}};return r.fulfill({json:data['/api/me']})}
  if((path.startsWith('/api/orders')||path.startsWith('/api/payments'))&&r.request().method()!=='GET')writes++;
  return Object.hasOwn(data,path)?r.fulfill({json:data[path]}):r.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 return {writes:()=>writes,logins:()=>logins};
}
test('Purchase sheet keeps price, purchase and close controls reachable on small phones',async({page},info)=>{
 await fixture(page);await page.setViewportSize({width:320,height:480});await page.goto('/#/shop');
 await page.locator('.shop-results-grid .public-catalog-card').filter({hasText:paid.title}).locator('h3 a').click();
 await expect(page).toHaveURL(/#\/lesson\/2$/);
 const trigger=page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:2"]');await trigger.click();const dialog=page.locator('.student-purchase-sheet'),buy=dialog.getByRole('button',{name:'Buy now'}),close=dialog.getByRole('button',{name:'Close'});
 await expect(page.getByRole('dialog',{name:paid.title})).toBeVisible();await page.screenshot({path:info.outputPath('purchase-320.png'),animations:'disabled'});
 for(const [width,height] of [[320,480],[360,640],[390,844],[768,740],[1440,900]]){
  await page.setViewportSize({width,height});
  await expect(buy).toBeInViewport({ratio:.99});await expect(close).toBeInViewport({ratio:.99});await expect(dialog.locator('.student-purchase-price')).toBeInViewport({ratio:.99});
  const body=dialog.locator('.student-purchase-body');await body.evaluate(el=>el.scrollTop=el.scrollHeight);
  await expect(buy).toBeInViewport({ratio:.99});await expect(close).toBeInViewport({ratio:.99});
  expect(await dialog.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 }
 await page.setViewportSize({width:320,height:480});await buy.click();
 await expect(dialog.getByRole('heading',{name:'Welcome to LEGWORK'})).toBeVisible();
 await expect(dialog.getByRole('button',{name:'Create an account'})).toBeInViewport({ratio:.99});
 await expect(dialog.getByRole('button',{name:'Log in'})).toBeInViewport({ratio:.99});
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(trigger).toBeFocused();
});
test('Free and paid catalog opening preserves the selected item and purchase actions',async({page})=>{
 const f=await fixture(page);await page.setViewportSize({width:390,height:844});await page.goto('/#/shop');
 await page.locator('.shop-results-grid .public-catalog-card').filter({hasText:paid.title}).locator('h3 a').click();
 await page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:2"]').click();
 let sheet=page.locator('.student-purchase-sheet');await expect(sheet.locator('.student-purchase-price')).toHaveText('$15');
 await sheet.getByRole('button',{name:'Add to bag'}).click();await expect(sheet.getByRole('button',{name:'In bag'})).toHaveAttribute('aria-pressed','true');
 await sheet.getByRole('button',{name:'Close'}).click();
 await page.locator('.lesson-breadcrumbs a').click();
 await page.locator('.shop-results-grid .public-catalog-card').filter({hasText:free.title}).locator('h3 a').click();
 await expect(page.locator('.lesson-detail-purchase .lesson-landing-context')).toContainText('Free lesson');await expect(page.locator('.lesson-detail-purchase [data-cart]')).toHaveCount(0);
 await page.locator('.lesson-detail-purchase [data-landing-unlock="24"]').click();
 await expect(sheet).toHaveCount(0);await expect(page).toHaveURL(/#\/register$/);
 await expect(page.locator('#authForm input[name=name]')).toBeVisible();
 await expect(page.locator('.auth-continuation')).toContainText('Free demonstration');
 await expect(page.locator('.auth-continuation')).toContainText('No payment required');
 expect(await page.evaluate(()=>sessionStorage.getItem('legwork_login_return'))).toBe('#/study/24');
 await page.locator('.auth-panel a[href="#/login"]').click();await expect(page).toHaveURL(/#\/login$/);
 await expect(page.locator('#authForm [name=mode]')).toHaveValue('login');await expect(page.locator('#authForm [name=name]')).toHaveCount(0);
 await expect(page.locator('.auth-continuation')).toContainText('Free demonstration');
 await page.locator('#authForm [name=email]').fill('fixture@example.test');await page.locator('#authForm [name=password]').fill('FixturePassword!');
 await page.locator('#authForm [type=submit]').click();
 await expect(page).toHaveURL(/#\/study\/24$/);await expect(page.locator('.study-title')).toHaveText('Free demonstration');await expect(page.locator('.study-demo-label')).toBeVisible();
 await expect(page.locator('iframe')).toHaveCount(0);expect(f.logins()).toBe(1);expect(f.writes()).toBe(0);
});

test('Bundle purchase from the signed-in catalog uses the same sheet and reaches checkout without submitting an order',async({page})=>{
 const student={id:42,role:'student',name:'Fixture student',email:'fixture@example.invalid'};
 await fixture(page,student);let writes=0;
 page.on('request',r=>{if(r.url().includes('/api/orders')&&r.method()!=='GET')writes++});
 await page.setViewportSize({width:320,height:480});await page.goto('/#/account?tab=explore');
 const trigger=page.locator('[data-explore-purchase="bundle:5"]');
 await trigger.click();const sheet=page.locator('.student-purchase-sheet');
 await expect(sheet.getByRole('heading',{name:bundle.title})).toBeVisible();
 await expect(sheet.locator('.student-purchase-price')).toHaveText('$27');
 const buy=sheet.getByRole('button',{name:'Buy now'});await expect(buy).toBeInViewport({ratio:.99});
 await buy.click();await expect(page).toHaveURL(/#\/checkout\?buy=bundle:5$/);await expect(page.locator('#checkoutPage')).toBeVisible();
 expect(writes).toBe(0);
});

test('Localized free access stays reachable at 320px with legacy locale fallback',async({page})=>{
 await fixture(page,null,'uk');await page.setViewportSize({width:320,height:420});await page.goto('/#/shop');
 await page.locator('.public-catalog-card').filter({hasText:free.title}).locator('h3 a').click();
 const detail=page.locator('.lesson-detail-purchase'),action=detail.getByRole('button',{name:'Get free access'});
 await expect(action).toBeVisible();await action.scrollIntoViewIfNeeded();await expect(action).toBeInViewport({ratio:.99});
 expect(await detail.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 await expect(page.locator('.lesson-breadcrumbs a')).toBeAttached();
});

test('A shared tutorial is disclosed before purchase and the free lesson is reachable',async({page})=>{
 await fixture(page);
 await page.route('**/api/lessons',route=>route.fulfill({json:{lessons:[
  {...paid,duration:null,video_count:3,free_demo_id:24,additional_video_count:2},free
 ]}}));
 await page.setViewportSize({width:320,height:568});
 await page.goto('/#/lesson/2');
 await expect(page.locator('.lesson-detail-purchase .demo-comparison')).toContainText('2 more videos');
 await expect(page.locator('.lesson-detail-purchase .lesson-catalog-meta')).toContainText('3 videos');
 await page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:2"]').click();
 const sheet=page.locator('.student-purchase-sheet');
 await expect(sheet).not.toContainText('Duration not listed');
 await sheet.getByRole('link',{name:'View free lesson'}).click();
 await expect(sheet).toHaveCount(0);
 await expect(page).toHaveURL(/#\/lesson\/24$/);
});
