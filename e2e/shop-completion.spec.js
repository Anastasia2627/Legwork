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
 await expect(player).toHaveAttribute('preload','metadata');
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
 await page.route('**/api/payments/config',r=>r.fulfill({json:{enabled:false}}));
 await page.route('**/api/account/email-status',r=>r.fulfill({json:{verified:true,verification_required:false,delivery_enabled:false}}));
 await page.route('**/api/orders/batch',r=>{orders++;confirmedPrices=r.request().postDataJSON().expected_prices;return r.fulfill({json:{message:'Request saved'}})});
 await page.goto('/#/shop');
 await page.locator('[data-cart="1"]').first().click();
 await page.locator('#cartBtn').click();
 await expect(page.locator('.cart-item-price')).toHaveText('$15.99');
 price=1999;
 await page.locator('#requestCart').click();
 await expect(page).toHaveURL(/#\/checkout/);
 await expect(page.locator('#continueCheckout')).toBeEnabled();
 await page.locator('#continueCheckout').click();
 await expect(page.locator('#checkoutTotal')).toHaveText('$19.99');
 expect(orders).toBe(0);
 owned=[1];
 await page.locator('#continueCheckout').click();
 await expect(page.locator('#continueCheckout')).toBeDisabled();
 await page.locator('#editCheckoutBag').click();
 await expect(page.locator('#cartRemoveOwned')).toBeVisible();
 await expect(page.locator('#requestCart')).toBeDisabled();
 expect(orders).toBe(0);
 await page.locator('#cartRemoveOwned').click();
 await expect(page.locator('.cart-empty')).toBeVisible();
 await page.locator('#closeCart').click();
 await page.goto('/#/shop');
 await page.locator('[data-cart="3"]').first().click();
 await page.locator('#cartBtn').click();
 await page.locator('#requestCart').click();
 await expect(page.locator('#continueCheckout')).toBeEnabled();
 await page.locator('#continueCheckout').click();
 await expect.poll(()=>orders).toBe(1);
 expect(confirmedPrices).toEqual([{kind:'lesson',id:3,amount:1299}]);
});

test('A free lesson has no purchase requirement and related sections do not repeat warm-ups',async({page})=>{
 await setup(page);
 const warmup=lesson(4,'Warm-up for the test',0,8,'Warm-up');
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,free:1,price:0}:l).concat(warmup)}}));
 await page.route('**/api/bundles',r=>r.fulfill({json:{bundles:[]}}));
 await page.goto('/#/lesson/1');
 const purchase=page.locator('.lesson-detail-purchase');
 await expect(purchase.getByRole('button',{name:/Watch free lesson/})).toBeVisible();
 await expect(purchase).toContainText('No purchase required.');
 await expect(page.locator('.lesson-detail-media')).toContainText('Sign in to watch this free lesson.');
 await expect(purchase.locator('[data-cart]')).toHaveCount(0);
 await expect(page.locator('.lesson-card h3').filter({hasText:'Warm-up for the test'})).toHaveCount(1);
 await expect(page.locator('.lesson-card h3').filter({hasText:'Floor Leg Wave'})).toHaveCount(1);
 await page.goto('/#/lesson/3');
 await expect(purchase.getByRole('button',{name:/Already purchased\? Sign in/})).toBeVisible();
 await expect(purchase.locator('[data-cart="3"]')).toBeVisible();
 await expect(purchase).toContainText('After purchase confirmation');
});

test('Free lesson copy is Spanish and long class names fit at 320 pixels',async({page})=>{
 await page.setViewportSize({width:320,height:780});
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','es'));
 await setup(page);
 const title='MovimientoSinEspacios'.repeat(7);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,title,free:1,price:0}:l)}}));
 await page.goto('/#/lesson/1');
 await expect(page.locator('.lesson-detail-purchase h1')).toHaveText(title);
 await expect(page.getByRole('button',{name:/Ver clase gratuita/})).toBeVisible();
 await expect(page.locator('.lesson-detail-media')).toContainText('Inicia sesión para ver esta clase gratuita.');
 await expect(page.locator('.lesson-detail-purchase')).toContainText('No necesitas comprarla.');
 await expect(page.locator('.lesson-detail-meta')).toContainText('Principiante');
 await expect(page.locator('.lesson-detail-meta')).toContainText('Barra');
 await expect(page.locator('.lesson-details-list')).toContainText('20 minutos');
 await expect(page.locator('.lesson-details-list')).toContainText('EQUIPAMIENTO');
 const width=await page.evaluate(()=>({page:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
 expect(width.scroll).toBeLessThanOrEqual(width.page+1);
 await expect(page.locator('.lesson-detail-purchase [data-cart]')).toHaveCount(0);
});


test('Bag labels follow direct and bundled items across pages and preserve focus',async({page})=>{
 await setup(page);
 await page.goto('/#/shop');
 const button=page.locator('[data-cart="1"]').first();
 await button.click();
 await expect(button).toHaveText('In bag · View bag');
 await expect(button).toBeFocused();
 await button.click();
 await expect(page.locator('.cart-item')).toHaveCount(1);
 await page.locator('[data-remove="1"]').click();
 await expect(page.locator('.cart-empty')).toBeVisible();
 await page.locator('#closeCart').click();
 await expect(button).toHaveText('Add to bag');
 await page.goto('/#/bundle/10');
 await page.locator('.lesson-detail-purchase [data-cart-bundle="10"]').click();
 await expect(page.locator('.lesson-detail-purchase [data-cart-bundle="10"]')).toHaveText('In bag · View bag');
 await page.goto('/#/lesson/1');
 await expect(page.locator('.lesson-detail-purchase [data-cart="1"]')).toHaveText('In bundle · View bag');
 await page.reload();
 await page.locator('.lesson-detail-purchase [data-cart="1"]').click();
 await expect(page.locator('.cart-item')).toHaveCount(1);
 await expect(page.locator('.cart-item-price')).toHaveText('$20');
});


test('Filtered catalog restores exact search, sort and scroll after lesson, reload and breadcrumb return',async({page})=>{
 await setup(page);
 await page.setViewportSize({width:390,height:844});
 const many=Array.from({length:24},(_,i)=>lesson(i+20,'Flow practice '+(i+1),1000+i*100,15));
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:many}}));
 await page.goto('/#/shop?q=Flow&sort=price_low');
 const target=page.locator('.shop-results-grid .lesson-card h3 a').nth(8);
 await target.scrollIntoViewIfNeeded();
 const y=await page.evaluate(()=>scrollY);
 expect(y).toBeGreaterThan(400);
 await target.click();
 await expect(page).toHaveURL(/#\/lesson\/28$/);
 await page.goBack();
 await expect(page.locator('#shopSearch')).toHaveValue('Flow');
 await expect(page.locator('#shopSort')).toHaveValue('price_low');
 await expect.poll(async()=>Math.abs((await page.evaluate(()=>scrollY))-y)).toBeLessThan(100);
 await page.reload();
 await expect(page.locator('#shopSort')).toHaveValue('price_low');
 await expect.poll(async()=>Math.abs((await page.evaluate(()=>scrollY))-y)).toBeLessThan(100);
 await target.click();
 const back=page.locator('.lesson-breadcrumbs [data-catalog-return]');
 await expect(back).toHaveAttribute('href','#/shop?q=Flow&sort=price_low');
 await back.click();
 await expect(page.locator('#shopSearch')).toHaveValue('Flow');
 await expect.poll(async()=>Math.abs((await page.evaluate(()=>scrollY))-y)).toBeLessThan(100);
});


test('Undo the last removal restores the original item and promo without ordering',async({page})=>{
 await setup(page);
 let requests=0;
 await page.route('**/api/orders/batch',r=>{requests++;return r.fulfill({json:{ok:true}})});
 await page.goto('/#/lesson/1');
 await page.locator('.lesson-detail-purchase [data-cart="1"]').click();
 await page.locator('#cartBtn').click();
 await page.locator('#bagPromoCode').fill('TEST-CODE');
 await page.locator('[data-remove="1"]').click();
 await expect(page.locator('.cart-empty')).toBeVisible();
 await expect(page.locator('#cartUndo')).toBeFocused();
 await page.locator('#cartUndo').click();
 await expect(page.locator('.cart-item')).toHaveCount(1);
 await expect(page.locator('[data-remove="1"]')).toBeFocused();
 await expect(page.locator('#bagPromoCode')).toHaveValue('TEST-CODE');
 await expect(page.locator('#cartUndo')).toHaveCount(0);
 await page.locator('[data-remove="1"]').click();
 await page.locator('#closeCart').click();
 await page.locator('#cartBtn').click();
 await expect(page.locator('#cartUndo')).toHaveCount(0);
 expect(requests).toBe(0);
});

test('Undo restores a bundle as one item in the Spanish mobile bag',async({page})=>{
 await setup(page);
 await page.setViewportSize({width:360,height:780});
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','es'));
 await page.goto('/#/bundle/10');
 await page.locator('.lesson-detail-purchase [data-cart-bundle="10"]').click();
 await page.locator('#cartBtn').click();
 await page.locator('[data-remove-bundle="10"]').click();
 await expect(page.locator('#cartUndo')).toHaveText('Deshacer eliminación');
 await page.locator('#cartUndo').click();
 await expect(page.locator('.cart-item')).toHaveCount(1);
 await expect(page.locator('.cart-item-price')).toHaveText('$20');
 await expect(page.locator('[data-remove-bundle="10"]')).toBeFocused();
});


test('Catalog shows only server-confirmed lesson ownership, including direct and course access',async({page})=>{
 await setup(page);
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:99,name:'Student',role:'student'}}}));
 const items=lessons.map(l=>l.id===2?{...l,course_id:2}:l);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:items}}));
 let available=true;
 await page.route('**/api/dashboard',r=>available?r.fulfill({json:{enrollments:[{id:2}],lessonAccess:[1],progress:[],orders:[]}}):r.fulfill({status:503,json:{error:'Unavailable'}}));
 await page.goto('/#/shop?sort=title');
 await expect(page.locator('.shop-results-grid [data-catalog-owned]')).toHaveCount(2);
 await expect(page.locator('.shop-results-grid [data-cart="1"]')).toHaveCount(0);
 await expect(page.locator('.shop-results-grid [data-cart="2"]')).toHaveCount(0);
 await expect(page.locator('.shop-results-grid [data-cart="3"]')).toBeVisible();
 await page.goto('/#/lesson/1');
 await expect(page.locator('.lesson-detail-purchase [data-catalog-owned]')).toBeVisible();
 await expect(page.locator('.lesson-detail-purchase [data-cart]')).toHaveCount(0);
 await expect(page.locator('.lesson-detail-purchase [data-watch="1"]')).toHaveText(/Study now/);
 available=false;
 await page.reload();
 await expect(page.locator('.lesson-detail-purchase [data-cart="1"]')).toBeVisible();
 await expect(page.locator('.lesson-detail-purchase [data-catalog-owned]')).toHaveCount(0);
});


test('Related bundle shows current savings and excludes overlap or confirmed ownership',async({page})=>{
 await setup(page);
 await page.route('**/api/bundles',r=>r.fulfill({json:{bundles:[{...bundles[0],original_price:99999}]}}));
 await page.goto('/#/lesson/1');
 const offer=page.locator('[data-bundle-recommendation]');
 await expect(offer).toContainText('Save $4.99');
 await expect(offer).not.toContainText('$999');
 await expect(page.locator('#cartCount')).toHaveText('0');
 await page.goto('/#/bundle/10');
 await expect(page.locator('.bundle-detail-price')).toContainText('$24.99');
 await expect(page.locator('.bundle-detail-price')).not.toContainText('$999');
 await page.locator('.lesson-detail-purchase [data-cart-bundle="10"]').click();
 await page.goto('/#/lesson/1');
 await expect(offer).toHaveCount(0);
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:99,name:'Student',role:'student'}}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[2]}}));
 await page.evaluate(()=>localStorage.removeItem('legwork_bundle_cart'));
 await page.reload();
 await expect(offer).toHaveCount(0);
});


test('Mobile quick preview is explicit, public-only, closable and leaves catalog filters intact',async({page})=>{
 await setup(page);
 await page.setViewportSize({width:360,height:780});
 await page.emulateMedia({reducedMotion:'reduce'});
 const publicUrl='https://media.example.org/approved-teaser.mp4';
 const secondUrl='https://media.example.org/another-teaser.webm';
 let paidRequests=0;
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>({...l,public_preview_url:l.id===1?publicUrl:l.id===2?secondUrl:'https://media.example.org/private-youtube',video_url:'https://media.example.org/private.mp4'}))}}));
 await page.route('https://media.example.org/**',r=>{if(r.request().url().includes('private'))paidRequests++;return r.abort()});
 await page.goto('/#/shop?sort=title');
 const first=page.locator('[data-quick-preview="1"]'),second=page.locator('[data-quick-preview="2"]');
 await expect(first).toBeVisible();
 await expect(page.locator('[data-quick-preview="3"]')).toHaveCount(0);
 await expect(page.locator('.quick-preview-panel')).toHaveCount(0);
 await first.focus();await page.keyboard.press('Enter');
 const panel=page.locator('.quick-preview-panel');
 await expect(panel.locator('video')).toHaveAttribute('src',publicUrl);
 await expect(panel.locator('video')).toHaveAttribute('preload','none');
 expect(await panel.locator('video').evaluate(v=>v.paused)).toBe(true);
 await expect(first).toHaveAttribute('aria-expanded','true');
 await second.click();
 await expect(panel).toHaveCount(1);
 await expect(panel.locator('video')).toHaveAttribute('src',secondUrl);
 await expect(first).toHaveAttribute('aria-expanded','false');
 await panel.getByRole('button',{name:'Close preview'}).click();
 await expect(second).toBeFocused();
 await expect(panel).toHaveCount(0);
 await expect(page.locator('#shopSort')).toHaveValue('title');
 await first.click();await page.locator('#cartBtn').click();
 await expect(panel).toHaveCount(0);
 expect(paidRequests).toBe(0);
});


test('Practice finder uses published metadata, free entry and a mobile purchase jump',async({page})=>{
 await setup(page);
 await page.setViewportSize({width:360,height:780});
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,free:1,price:0}:l.id===3?{...l,duration:0}:l)}}));
 await page.goto('/#/shop');
 await page.locator('.catalog-free-start a').click();
 await expect(page).toHaveURL(/free=1/);
 await expect(page.locator('.shop-results-grid .lesson-card')).toHaveCount(1);
 await expect(page.locator('.shop-results-grid .bundle-card')).toHaveCount(0);
 await page.goto('/#/shop');
 await page.locator('#shopFiltersToggle').click();
 await page.locator('[data-shop-filter="focus"][data-shop-value="Feet"]').click();
 await page.locator('[data-shop-filter="duration"][data-shop-value="15"]').click();
 await expect(page).toHaveURL(/duration=15/);
 await expect(page.locator('.shop-results-grid .lesson-card h3')).toHaveText('Ankle Preparation');
 await page.reload();
 await expect(page.locator('.shop-active-chip[data-shop-filter="duration"][data-shop-value="15"]')).toBeVisible();
 await expect(page.locator('.catalog-finder')).toHaveCount(0);
 await page.goto('/#/lesson/2');
 await page.locator('[data-jump-class-action]').click();
 await expect(page.locator('.lesson-detail-purchase [data-cart="2"]')).toBeFocused();
});


test('Catalog waits for lesson data instead of showing an empty library',async({page})=>{
 await setup(page);
 let release;
 const gate=new Promise(resolve=>{release=resolve});
 await page.route('**/api/lessons',async r=>{await gate;await r.fulfill({json:{lessons}})});
 try{
  await page.goto('/#/shop',{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('status',{name:'Loading classes'})).toBeVisible();
  await expect(page.locator('.shop-empty')).toHaveCount(0);
 }finally{release()}
 await expect(page.locator('.lesson-card h3').first()).toBeVisible();
});

test('Missing lesson duration is not rendered as zero or guessed',async({page})=>{
 await setup(page);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,duration:0}:l)}}));
 await page.goto('/#/lesson/1');
 await expect(page.locator('.lesson-detail-meta')).toContainText('Duration not listed');
 await expect(page.locator('.lesson-details-list')).toContainText('Duration not listed');
 await page.goto('/#/shop');
 await expect(page.locator('.lesson-card').filter({hasText:'Leg Wave Flow'}).first()).toContainText('Duration not listed');
});

test('Server denial of a classroom has a clear route back and does not request playback',async({page})=>{
 await setup(page);
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:99,name:'Test student',role:'student'}}}));
 await page.route('**/api/learning/1',r=>r.fulfill({status:403,json:{error:'Purchase required'}}));
 await page.route('**/api/learning/1/materials',r=>r.fulfill({status:403,json:{error:'Purchase required'}}));
 let playbackRequests=0;
 await page.route('**/api/learning/1/playback',r=>{playbackRequests++;return r.abort()});
 await page.goto('/#/study/1');
 await expect(page.getByRole('heading',{name:'This lesson is not included in your access'})).toBeVisible();
 await expect(page.getByRole('link',{name:'Back to class'})).toHaveAttribute('href','#/lesson/1');
 expect(playbackRequests).toBe(0);
});

test('Failed public preview exposes a retry without requesting protected media',async({page})=>{
 await setup(page);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,public_preview_url:'https://media.example.org/approved-teaser.mp4'}:l)}}));
 await page.route('https://media.example.org/**',r=>r.abort());
 let playbackRequests=0;
 await page.route('**/api/learning/**',r=>{playbackRequests++;return r.abort()});
 await page.goto('/#/lesson/1');
 const retry=page.getByRole('button',{name:'Retry preview'});
 await expect(retry).toBeVisible();
 await retry.click();
 await expect(retry).toBeVisible();
 expect(playbackRequests).toBe(0);
});


test('Password recovery blocks duplicate requests and keeps a visible neutral confirmation',async({page})=>{
 await setup(page);
 await page.route('**/api/email/config',r=>r.fulfill({json:{enabled:true,registration_open:true}}));
 let count=0,release;
 const gate=new Promise(resolve=>{release=resolve});
 await page.route('**/api/auth/forgot-password',async r=>{count++;await gate;await r.fulfill({json:{message:'If an account exists, check your email for a reset link.'}})});
 await page.goto('/#/forgot-password');
 const form=page.locator('#forgotPasswordForm'),submit=form.locator('button[type=submit]');
 await form.locator('[name=email]').fill('student@example.org');
 try{
  await submit.click();
  await expect(submit).toBeDisabled();
  await form.evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 }finally{release()}
 await expect(form.locator('.auth-recovery-status')).toContainText('If an account exists');
 await expect(submit).toBeEnabled();
 expect(count).toBe(1);
});

test('Password reset validates matching passwords and keeps server errors inline',async({page})=>{
 await setup(page);
 let count=0;
 await page.route('**/api/auth/reset-password',r=>{count++;return r.fulfill({status:400,json:{error:'Reset link expired'}})});
 await page.goto('/#/reset-password/'+'a'.repeat(64));
 const form=page.locator('#resetPasswordForm');
 await form.locator('[name=password]').fill('new-password-123');
 await form.locator('[name=confirm_password]').fill('different-password-123');
 await form.locator('button[type=submit]').click();
 await expect(form.getByRole('alert')).toHaveText('Passwords do not match');
 expect(count).toBe(0);
 await form.locator('[name=confirm_password]').fill('new-password-123');
 await form.locator('button[type=submit]').click();
 await expect(form.getByRole('alert')).toHaveText('Reset link expired');
 expect(count).toBe(1);
});


test('Flagship title matches the published catalog on home and course pages',async({page})=>{
 await setup(page);
 await page.goto('/#/');
 await expect(page.locator('.home-program-primary').getByRole('img',{name:'Legwork Lab'})).toBeVisible();
 await page.locator('.home-program-primary').click();
 await expect(page.locator('.course-hero-copy').getByRole('img',{name:'Legwork Lab'})).toBeVisible();
 await expect(page.locator('.course-sticky-title')).toHaveText('Legwork Lab');
});

test('Mobile new student can register from a demo, confirm email, and return to its classroom',async({page})=>{
 await page.setViewportSize({width:360,height:780});
 await setup(page);
 const demo={...lessons[0],id:24,slug:'legwork-lab',title:'Lesson 8 · Leg Throw Over the Pole (Free Demo)',free:1,price:0};
 const student={id:99,name:'Demo student',role:'student'};
 let signedIn=false,confirmed=false,registrations=0,plays=0;
 await page.route('**/api/me',r=>r.fulfill({json:{user:signedIn?student:null}}));
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:[demo,...lessons]}}));
 await page.route('**/api/email/config',r=>r.fulfill({json:{enabled:true,registration_open:true}}));
 await page.route('**/api/auth/register',r=>{registrations++;signedIn=true;return r.fulfill({json:{user:student}})});
 await page.route('**/api/auth/verify-email',r=>{confirmed=true;return r.fulfill({json:{message:'Email confirmed'}})});
 await page.route('**/api/learning/24',r=>r.fulfill({json:{lesson:{...demo,completed:false,homework_url:'',content:{},video_available:true},course:{...course,tier:'self'},syllabus:[{...demo,accessible:true,completed:false}]}}));
 await page.route('**/api/learning/24/materials',r=>r.fulfill({json:{materials:[]}}));
 await page.route('**/api/account/activity',r=>r.fulfill({json:{ok:true}}));
 await page.route('**/api/learning/24/playback',r=>{plays++;return r.fulfill({json:{lease_id:'a'.repeat(32),watermark:'LGW-'+'A'.repeat(20),provider:'youtube',video_id:'abcdefghijk',ttl_ms:90000}})});
 await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'<html>Test player</html>'}));
 await page.goto('/course#/lesson/24');
 await page.locator('[data-watch="24"]').click();
 await page.locator('#authForm a[href="#/register"]').click();
 await page.locator('#authForm [name=name]').fill('Demo student');
 await page.locator('#authForm [name=email]').fill('demo@example.org');
 await page.locator('#authForm [name=password]').fill('fixture-password-123');
 await page.locator('#authForm button[type=submit]').click();
 await expect(page).toHaveURL(/#\/study\/24/);
 await expect(page.locator('.study-title')).toHaveText(demo.title);
 await page.goto('/#/verify-email/'+'a'.repeat(64));
 await page.getByRole('link',{name:'Continue to your free lesson'}).click();
 await expect(page).toHaveURL(/#\/study\/24$/);
 await expect(page.locator('.study-title')).toHaveText(demo.title);
 await page.locator('#studyVideoHost button').click();
 const frame=page.locator('#studyVideoHost iframe');
 await expect(frame).toHaveAttribute('src',/youtube-nocookie\.com\/embed\/abcdefghijk.*autoplay=1/);
 await expect(frame).toHaveAttribute('loading','eager');
 const geometry=await frame.evaluate(el=>{const r=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect();return {width:r.width,height:r.height,hostWidth:p.width,hostHeight:p.height}});
 expect(geometry.width).toBeGreaterThan(0);expect(geometry.height).toBeGreaterThanOrEqual(200);
 expect(Math.abs(geometry.width-geometry.hostWidth)).toBeLessThan(2);expect(Math.abs(geometry.height-geometry.hostHeight)).toBeLessThan(2);
 await page.setViewportSize({width:780,height:360});
 await expect(frame).toBeVisible();
 const landscape=await frame.evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height,viewport:document.documentElement.clientWidth,windowHeight:window.innerHeight}});
 expect(landscape.width).toBeLessThanOrEqual(landscape.viewport);expect(landscape.height).toBeLessThan(landscape.windowHeight);
 await page.setViewportSize({width:360,height:780});
 await page.route('**/api/learning/playback/stop',r=>r.fulfill({json:{ok:true}}));
 await page.getByRole('button',{name:'Reload video'}).click();
 await expect(frame).toBeVisible();
 await expect.poll(()=>plays).toBe(2);
 expect(registrations).toBe(1);
 expect(confirmed).toBe(true);
 expect(plays).toBe(2);
});


test('Lesson navigation reuses playback identity even while previous stop is delayed',async({page})=>{
 await setup(page);
 const student={id:99,name:'Demo student',role:'student'};
 const syllabus=lessons.map(l=>({...l,accessible:true,completed:false}));
 const requests=[];
 let releaseStop;
 const stopGate=new Promise(resolve=>{releaseStop=resolve});
 await page.route('**/api/me',r=>r.fulfill({json:{user:student}}));
 await page.route(/\/api\/learning\/[12]$/,r=>{
  const id=Number(new URL(r.request().url()).pathname.split('/').pop());
  return r.fulfill({json:{lesson:{...lessons[id-1],video_available:true,content:{}},course:{...course,tier:'self'},syllabus}});
 });
 await page.route(/\/api\/learning\/[12]\/materials$/,r=>r.fulfill({json:{materials:[]}}));
 await page.route('**/api/account/activity',r=>r.fulfill({json:{ok:true}}));
 await page.route('**/api/learning/playback/stop',async r=>{await stopGate;await r.fulfill({json:{ok:true}})});
 await page.route(/\/api\/learning\/[12]\/playback$/,r=>{
  const body=r.request().postDataJSON();
  requests.push(body.client_id);
  if(requests.length>1&&requests[0]!==body.client_id)return r.fulfill({status:409,json:{error:'Another playback is active'}});
  return r.fulfill({json:{lease_id:String(requests.length).repeat(32),watermark:'LGW-'+'A'.repeat(20),provider:'youtube',video_id:'abcdefghijk',ttl_ms:90000}});
 });
 await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'<html>Test player</html>'}));
 try{
  await page.goto('/#/study/1');
  await page.locator('#studyVideoHost button').click();
  await expect(page.locator('#studyVideoHost iframe')).toBeVisible();
  await page.evaluate(()=>{location.hash='#/study/2'});
  await expect(page.locator('.study-title')).toHaveText(lessons[1].title);
  await page.locator('#studyVideoHost button').click();
  await expect(page.locator('#studyVideoHost iframe')).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[1]).toBe(requests[0]);
 }finally{releaseStop()}
});


test('A broken foreground promo offers retry without hiding the course page',async({page})=>{
 await setup(page);
 await page.route('**/api/media',r=>r.fulfill({json:{assets:{course_hero_video:{type:'video',url:'https://media.example.org/course.mp4',alt:'Course video'}}}}));
 await page.route('https://media.example.org/course.mp4',r=>r.abort());
 await page.goto('/#/course');
 const video=page.locator('.course-hero-layout .public-promo video');
 await expect(video).toBeVisible();
 await video.evaluate(el=>el.dispatchEvent(new Event('error')));
 const feedback=page.locator('.course-hero-layout .promo-video-recovery');
 await expect(feedback).toBeVisible();
 await expect(feedback.getByRole('button',{name:'Retry video'})).toBeEnabled();
 await expect(page.locator('.legwork-signature-hero h1')).toBeVisible();
});


test('Account keeps owned classes available when optional services fail and disables payment actions',async({page})=>{
 await setup(page);
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:99,name:'Student',role:'student'}}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[1],progress:[],mentorships:[],orders:[{id:90,kind:'lesson',item_id:3,amount:1299,status:'pending'}]}}));
 await page.route('**/api/account/achievements',r=>r.fulfill({status:503,json:{error:'Unavailable'}}));
 await page.route('**/api/account/homework-reviews',r=>r.fulfill({json:{reviews:[]}}));
 await page.route('**/api/account/certificates',r=>r.fulfill({json:{certificates:[]}}));
 await page.route('**/api/account/email-status',r=>r.fulfill({json:{verified:true,verification_required:true}}));
 await page.route('**/api/payments/config',r=>r.fulfill({json:{enabled:true,rate_uah_per_usd:'42.00'}}));
 await page.route('**/api/payments/mine',r=>r.fulfill({status:503,json:{error:'Unavailable'}}));
 await page.goto('/#/account');
 await expect(page.locator('.account-partial-warning')).toBeVisible();
 await expect(page.locator('.account-continue')).toContainText(lessons[0].title);
 await expect(page.locator('.account-order-row')).toContainText('Payment status temporarily unavailable');
 await expect(page.locator('[data-cancel-order]')).toHaveCount(0);
 await expect(page.locator('#beginPayment')).toHaveCount(0);
 await expect(page.getByText('Payment information is temporarily unavailable.',{exact:false})).toBeVisible();
 await page.locator('.cabinet-nav [data-tab=lessons]').click();
 await expect(page.locator('#studentLibraryMount')).toContainText(lessons[0].title);
});


test('Payment selection displays named products and exact indicative totals while blocking active orders',async({page})=>{
 await setup(page);
 const now=Math.floor(Date.now()/1000);
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:99,name:'Student',role:'student'}}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[
  {id:90,kind:'lesson',item_id:1,amount:1599,status:'pending'},
  {id:91,kind:'lesson',item_id:2,amount:900,status:'pending'},
  {id:92,kind:'lesson',item_id:3,amount:1299,status:'pending'}
 ]}}));
 await page.route('**/api/account/achievements',r=>r.fulfill({json:{streak:0,badges:[]}}));
 await page.route('**/api/account/homework-reviews',r=>r.fulfill({json:{reviews:[]}}));
 await page.route('**/api/account/certificates',r=>r.fulfill({json:{certificates:[]}}));
 await page.route('**/api/account/email-status',r=>r.fulfill({json:{verified:true,verification_required:true}}));
 await page.route('**/api/payments/config',r=>r.fulfill({json:{enabled:true,rate_uah_per_usd:'42.50'}}));
 await page.route('**/api/payments/mine',r=>r.fulfill({json:{payments:[{id:7,order_ids:[92],status:'review_required',uah_kopecks:55208,order_epoch:now}]}}));
 let requests=0;
 await page.route('**/api/payments/checkout',r=>{requests++;return r.fulfill({status:503,json:{error:'Payment service temporarily unavailable'}})});
 await page.goto('/#/account');
 const row=page.locator('.payment-order-list');
 await expect(row).toContainText(lessons[0].title);
 await expect(row).toContainText(lessons[1].title);
 await expect(row.locator('[value="92"]')).toBeDisabled();
 await expect(page.locator('[data-cancel-order="92"]')).toHaveCount(0);
 const pay=page.locator('#beginPayment');
 await expect(pay).toBeDisabled();
 await row.locator('[value="90"]').check();
 await expect(page.locator('#paymentSelectionTotal')).toContainText('15.99 USD · 679.58 UAH');
 await row.locator('[value="91"]').check();
 await expect(page.locator('#paymentSelectionTotal')).toContainText('24.99 USD · 1062.08 UAH');
 await expect(pay).toBeEnabled();
 await pay.click();
 await expect.poll(()=>requests).toBe(1);
 await expect(pay).toBeEnabled();
 await expect(row.locator('[value="90"]')).toBeChecked();
});


test('Incomplete sign-in response keeps the login form usable instead of creating a broken session',async({page})=>{
 await setup(page);
 await page.route('**/api/auth/login',r=>r.fulfill({json:{ok:true}}));
 await page.goto('/#/login');
 const form=page.locator('#authForm');
 await form.locator('[name=email]').fill('student@example.org');
 await form.locator('[name=password]').fill('fixture-password-123');
 await form.locator('button[type=submit]').click();
 await expect(form.getByRole('alert')).toContainText('sign-in response was incomplete');
 await expect(form.locator('button[type=submit]')).toBeEnabled();
 await expect(page).toHaveURL(/#\/login/);
});


test('Spanish public catalog retains its language across direct navigation and metadata',async({page})=>{
 await setup(page);
 await page.goto('/es/shop');
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',/\/es\/shop$/);
 await expect(page).toHaveTitle('Clases de baile en línea | Legwork');
 await expect(page.locator('link[rel=alternate][hreflang=es]')).toHaveAttribute('href',/\/es\/shop$/);
 await page.locator('#langBtn').selectOption('uk');
 await expect(page.locator('html')).toHaveAttribute('lang','uk');
 await page.locator('#langBtn').selectOption('en');
 await expect(page).toHaveURL(/\/shop$/);
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page).toHaveTitle('Online Dance Classes & Bundles | Legwork');
 await page.goto('/es/courses');
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',/\/es\/courses$/);
 await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','noindex,nofollow');
});


test('Data saver suppresses decorative video requests but preserves explicit video controls',async({page})=>{
 await setup(page);
 await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'4g'}}));
 await page.route('**/api/media',r=>r.fulfill({json:{assets:{
  home_hero_video:{type:'video',url:'https://media.example.org/background.mp4'},
  home_hero_poster:{type:'image',url:'https://media.example.org/poster.webp'},
  course_hero_video:{type:'video',url:'https://media.example.org/preview.mp4'}
 }}}));
 let backgroundRequests=0;
 await page.route('https://media.example.org/**',r=>{
  if(r.request().url().endsWith('background.mp4'))backgroundRequests++;
  return r.fulfill({status:200,body:''});
 });
 await page.goto('/#/');
 await expect(page.locator('.home-hero-photo img, img.home-hero-photo')).toBeVisible();
 await expect(page.locator('.home-hero-video')).toHaveCount(0);
 expect(backgroundRequests).toBe(0);
 await page.goto('/#/course');
 await expect(page.locator('.course-hero-layout .public-promo video[controls]')).toBeVisible();
 await expect(page.locator('.course-hero-layout .public-promo video')).toHaveAttribute('preload','none');
});

test('Product cards retain purchase labels, use accessible bookmarks and consistent covers',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await setup(page);
 await page.goto('/#/shop?sort=price_low');
 const card=page.locator('.shop-results-grid .lesson-card').filter({has:page.locator('button[data-cart]')}).first();
 await expect(card).toBeVisible();
 await expect(card.locator('[data-cart]')).toHaveText('Add to bag');
 await expect(card.locator('[data-cart]')).toHaveAttribute('data-action-icon-mode','label');
 await expect(card.locator('.meta')).not.toContainText('Pole');
 await expect(card.locator('.catalog-card-actions [data-cart]')).toHaveAccessibleName('Add to bag');
 const save=card.locator('[data-practice-save]');
 await expect(save.locator('svg')).toBeVisible();
 expect(await save.evaluate(el=>getComputedStyle(el).position)).toBe('static');
 await expect(save).toHaveAttribute('aria-pressed','false');
 await save.click();
 await expect(save).toHaveAttribute('aria-pressed','true');
 await expect(save).toHaveAccessibleName('Remove from saved');
 const ratio=await card.locator('.lesson-cover').evaluate(el=>{const r=el.getBoundingClientRect();return r.width/r.height});
 expect(ratio).toBeCloseTo(2.15,1);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,duration:0}:l)}}));
 await page.goto('/#/bundle/10');await page.reload();
 await expect(page.locator('.bundle-detail-lesson').first()).toContainText('Duration not listed');
});

test('Published YouTube artwork uses a same-origin lesson route and a clean missing-image fallback',async({page})=>{
 await page.setViewportSize({width:390,height:844});await setup(page);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>({...l,thumbnail_available:1}))}}));
 await page.route('**/api/lessons/*/thumbnail',r=>r.request().url().endsWith('/1/thumbnail')?r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="black"/></svg>'}):r.fulfill({status:404,body:''}));
 await page.goto('/#/shop?sort=title');
 const first=page.locator('.shop-results-grid .lesson-card').filter({hasText:'Leg Wave Flow'});
 const image=first.locator('img[data-lesson-artwork]');
 await expect(image).toHaveAttribute('src','/api/lessons/1/thumbnail');
 await image.scrollIntoViewIfNeeded();
 await expect.poll(()=>image.evaluate(el=>el.naturalWidth)).toBe(320);
 const missing=page.locator('.shop-results-grid .lesson-card').filter({hasText:'Ankle Preparation'});
 await missing.scrollIntoViewIfNeeded();
 await expect(missing.locator('.lesson-cover')).toHaveClass(/artwork-unavailable/);
 await expect(missing.locator('img')).toBeHidden();
 await expect(missing.locator('.catalog-card-actions [data-cart]')).toBeVisible();
});
