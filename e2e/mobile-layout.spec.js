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
}
async function fits(page){
 const info=()=>page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('#app *')].filter(el=>{const r=el.getBoundingClientRect();return r.right>innerWidth+2&&r.width>0&&!el.closest('[class*="rail"],.home-gallery-grid,.home-approved-reviews,.course-review-track')}).slice(0,8).map(el=>el.tagName+'.'+el.className)}));
 await expect.poll(async()=>{const d=await info();return d.scroll-d.width},{message:'Horizontal overflow on '+page.url()+' '+JSON.stringify(await info())}).toBeLessThanOrEqual(1);
}
for(const [width,height] of [[320,568],[360,640],[375,667],[390,844],[430,932],[480,800],[768,1024],[820,1180],[1024,768],[1440,900]]){
 test('Public pages fit '+width+'px viewport',async({page})=>{
  await page.setViewportSize({width,height});
  await setup(page);
  for(const route of ['','courses','course','shop','lesson/2','mentorship','login','forgot-password','reset-password/'+ 'a'.repeat(64)]){
   await page.goto('/#/'+route);
   await expect(page.locator('#app .loading')).toHaveCount(0);
   await expect(page.locator('#app')).not.toContainText('Unable to load');
   await fits(page);
  }
 });
}
test('Mobile cart and filters isolate focus and release background on close and resize',async({page})=>{
 await page.setViewportSize({width:390,height:820});
 await setup(page);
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
 await expect(panel).not.toHaveClass(/is-open/);
 await expect(page.locator('.shop-catalog')).not.toHaveAttribute('inert','');
});

test('Cart removal retains promo text and focus instead of jumping to the drawer header',async({page})=>{
 await setup(page);
 await page.goto('/#/shop');
 await expect(page.locator('#app .loading')).toHaveCount(0);
 await page.evaluate(()=>localStorage.setItem('legwork_cart','[2,3]'));
 await page.reload();
 await page.locator('#cartBtn').click();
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
