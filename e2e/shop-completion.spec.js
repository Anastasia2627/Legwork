import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Technique program',price:16000,guru_price:36000};
const lesson=(id,title,price,duration,kind='Element')=>({id,course_id:1,title,price,duration,kind,category:'Legwork',level:'Beginner',equipment:'Pole',teacher:'Svitlana Yurchak',tags:'#legwave',focus:'Feet',free:0,sort_order:id});
const lessons=[lesson(1,'Leg Wave Flow',1599,20),lesson(2,'Ankle Preparation',900,10,'Preparation'),lesson(3,'Floor Leg Wave',1299,16)];
const bundles=[{id:10,title:'Technique Bundle',description:'Two technique classes',direction:'Legwork',price:2000,original_price:2499,lesson_ids:[1,2]}];
async function setup(page){
 for(const [path,data] of Object.entries({'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles},'/api/media':{assets:{}}})){
  await page.route('**'+path,r=>r.fulfill({json:data}));
 }
}
test('Catalog sorts actual prices, matches multiple words, and shows accurate empty states',async({page})=>{
 await setup(page);
 await page.goto('/#/shop');
 await page.locator('#shopSort').selectOption('price_low');
 await expect(page).toHaveURL(/sort=price_low/);
 await expect(page.locator('.shop-results-grid .lesson-card h3').first()).toHaveText('Ankle Preparation');
 await expect(page.locator('.shop-results-grid .bundle-card')).toBeVisible();
 await page.locator('#shopSearch').fill('flow leg');
 await page.locator('#shopSearchApply').click();
 await expect(page.locator('.shop-results-grid .lesson-card h3')).toHaveText('Leg Wave Flow');
 await page.locator('#shopSearch').fill('not a real class');
 await page.locator('#shopSearchApply').click();
 await expect(page.locator('.shop-empty')).toContainText('No matching classes');
});
test('Bundle detail shows its true contents and savings; bag prevents duplicate classes',async({page})=>{
 await setup(page);
 await page.goto('/#/lesson/1');
 await page.locator('.lesson-detail-purchase [data-cart="1"]').click();
 await page.goto('/#/bundle/10');
 await expect(page.locator('.bundle-detail-lesson')).toHaveCount(2);
 await expect(page.locator('.bundle-detail-price')).toContainText('$4.99');
 await expect(page.locator('.lesson-detail-meta')).toContainText('30 min');
 await page.locator('.lesson-detail-purchase [data-cart-bundle="10"]').click();
 await page.locator('#cartBtn').click();
 await expect(page.locator('.cart-item')).toHaveCount(1);
 await expect(page.locator('.cart-item-price')).toHaveText('$20');
 await expect(page.locator('.cart-subtotal')).toContainText('$20');
 await page.locator('[data-remove-bundle="10"]').click();
 await expect(page.locator('.cart-empty')).toBeVisible();
});
test('Unavailable bag items are explicit and can be removed without a purchase request',async({page})=>{
 await setup(page);
 await page.addInitScript(()=>localStorage.setItem('legwork_cart',JSON.stringify([1,99999])));
 await page.goto('/#/shop');
 await page.locator('#cartBtn').click();
 await expect(page.locator('.cart-unavailable')).toBeVisible();
 await expect(page.locator('#requestCart')).toBeDisabled();
 await page.locator('#cartRemoveUnavailable').click();
 await expect(page.locator('.cart-unavailable')).toHaveCount(0);
 await expect(page.locator('#requestCart')).toBeEnabled();
 await expect(page.locator('.cart-item-price')).toHaveText('$15.99');
});

test('Approved public clip is visible on the class page without loading paid video',async({page})=>{
 await setup(page);
 const publicUrl='https://media.example.org/approved-teaser.mp4';
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,public_preview_url:publicUrl}:l)}}));
 await page.route('https://media.example.org/**',r=>r.abort());
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/#/shop');
 const badge=page.locator('.lesson-cover [data-public-clip]').first();
 await expect(badge).toHaveAttribute('data-public-clip',publicUrl);
 expect(await page.locator('.public-preview-hover').count()).toBe(0);
 await page.goto('/#/lesson/1');
 const player=page.locator('.lesson-teaser-player video');
 await expect(player).toHaveAttribute('src',publicUrl);
 await expect(player).toHaveAttribute('preload','none');
 await expect(page.locator('.lesson-detail-purchase [data-watch="1"]')).toBeVisible();
 await page.goto('/#/lesson/2');
 await expect(page.locator('.lesson-teaser-player')).toHaveCount(0);
 await expect(page.locator('.lesson-detail-no-media')).toBeVisible();
});

test('Guest course purchase returns to the selected plan after login without creating an order',async({page})=>{
 await setup(page);
 let orders=0;
 await page.route('**/api/auth/login',r=>r.fulfill({json:{user:{id:99,name:'Test student',email:'test@example.org',role:'student'}}}));
 await page.route('**/api/orders',r=>{orders++;return r.fulfill({json:{message:'Request saved'}})});
 await page.goto('/#/course');
 await page.locator('[data-order="course"][data-plan="guru"]').click();
 await expect(page).toHaveURL(/#\/login/);
 await page.locator('#authForm [name="email"]').fill('test@example.org');
 await page.locator('#authForm [name="password"]').fill('fixture-password');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/course#prices/);
 await expect(page.locator('.price-card.is-resumed-plan [data-plan="guru"]')).toBeVisible();
 expect(orders).toBe(0);
});
test('Guest free lesson opens entitled classroom after login',async({page})=>{
 await setup(page);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,free:1}:l)}}));
 await page.route('**/api/auth/login',r=>r.fulfill({json:{user:{id:99,name:'Test student',role:'student'}}}));
 await page.route('**/api/learning/1',r=>r.fulfill({json:{lesson:{...lessons[0],completed:false,homework_url:'',content:{}},course:{...course,tier:'self'},syllabus:[{...lessons[0],accessible:true,completed:false}]}}));
 await page.route('**/api/learning/1/materials',r=>r.fulfill({json:{materials:[]}}));
 await page.route('**/api/account/activity',r=>r.fulfill({json:{ok:true}}));
 await page.goto('/#/lesson/1');
 await page.locator('[data-watch="1"]').click();
 await page.locator('#authForm [name="email"]').fill('test@example.org');
 await page.locator('#authForm [name="password"]').fill('fixture-password');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/study\/1/);
 await expect(page.locator('.study-title')).toHaveText('Leg Wave Flow');
});

test('Changed cart price needs a second confirmation and owned classes can be removed',async({page})=>{
 await setup(page);
 let price=1599,owned=[],orders=0,confirmedPrices=[];
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:99,name:'Student',role:'student'}}}));
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,price}:l)}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:owned,progress:[],mentorships:[],orders:[]}}));
 await page.route('**/api/orders/batch',r=>{orders++;confirmedPrices=r.request().postDataJSON().expected_prices;return r.fulfill({json:{message:'Request saved'}})});
 await page.goto('/#/shop');
 await page.locator('[data-cart="1"]').first().click();
 await page.locator('#cartBtn').click();
 await expect(page.locator('.cart-item-price')).toHaveText('$15.99');
 price=1999;
 await page.locator('#requestCart').click();
 await expect(page.locator('.cart-item-price')).toHaveText('$19.99');
 expect(orders).toBe(0);
 owned=[1];
 await page.locator('#requestCart').click();
 await expect(page.locator('#cartRemoveOwned')).toBeVisible();
 await expect(page.locator('#requestCart')).toBeDisabled();
 expect(orders).toBe(0);
 await page.locator('#cartRemoveOwned').click();
 await expect(page.locator('.cart-empty')).toBeVisible();
 await page.locator('#closeCart').click();
 await page.locator('[data-cart="3"]').first().click();
 await page.locator('#cartBtn').click();
 await page.locator('#requestCart').click();
 await expect.poll(()=>orders).toBe(1);
 expect(confirmedPrices).toEqual([{kind:'lesson',id:3,amount:1299}]);
});
