import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Technique program',price:16000,guru_price:36000};
const lesson=(id,title,price,duration,kind='Element')=>({id,course_id:1,title,price,duration,kind,category:'Legwork',level:'Beginner',equipment:'Pole',teacher:'Svitlana Yurchak',tags:'#legwave',focus:'Feet',free:0,playback_ready:true,sort_order:id});
const lessons=[lesson(1,'Leg Wave Flow',1599,20),lesson(2,'Ankle Preparation',900,10,'Preparation'),lesson(3,'Floor Leg Wave',1299,16)];
const bundles=[{id:10,title:'Technique Bundle',description:'Two technique classes',direction:'Legwork',price:2000,original_price:2499,lesson_ids:[1,2]}];
async function setup(page){
 await page.addInitScript(()=>{window.YT={Player:class{constructor(_frame,{events}){queueMicrotask(()=>events.onReady({target:this}))}getAvailablePlaybackRates(){return [1]}getCurrentTime(){return 0}getDuration(){return 120}getPlayerState(){return 2}getVolume(){return 100}isMuted(){return false}getPlaybackRate(){return 1}setPlaybackRate(){}destroy(){}}}});
 for(const [path,data] of Object.entries({'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles},'/api/media':{assets:{}},'/api/content':{pages:{},documents:{}},'/api/email/config':{enabled:true,registration_open:true,verification_required:false},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}})){
  await page.route('**'+path,r=>r.fulfill({json:data}));
 }
}
test('Catalog sorts actual prices, matches multiple words, and shows accurate empty states',async({page})=>{
 await setup(page);
 await page.goto('/#/shop');
 await page.locator('#shopSort').selectOption('price_low');
 await expect(page).toHaveURL(/sort=price_low/);
 await expect(page.locator('.shop-results-grid .public-catalog-card h3').first()).toHaveText('Ankle Preparation');
 await expect(page.locator('.shop-results-grid .public-catalog-card').filter({hasText:'Technique Bundle'})).toBeVisible();
 await page.locator('#shopSearch').fill('flow leg');
 await expect(page.locator('.shop-results-grid .public-catalog-card h3')).toHaveCount(1);
 await expect(page.locator('.shop-results-grid .public-catalog-card h3')).toHaveText('Leg Wave Flow');
 await page.locator('#shopSearch').fill('not a real class');
 await expect(page.locator('.shop-empty')).toContainText('No matching classes');
});
test('Bundle detail shows its true contents and savings; bag prevents duplicate classes',async({page})=>{
 await setup(page);
 await page.goto('/#/lesson/1');
 await page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:1"]').click();
 await page.locator('.student-purchase-sheet [data-purchase-bag]').click();
 await page.locator('.student-purchase-sheet [data-purchase-bag]').click();
 await page.locator('#closeCart').click();
 await page.goto('/#/bundle/10');
 await expect(page.locator('.bundle-detail-lesson')).toHaveCount(2);
 await expect(page.locator('.bundle-detail-price')).toContainText('$4.99');
 await expect(page.locator('.lesson-detail-meta')).toContainText('30 min');
 await page.locator('.lesson-detail-purchase [data-catalog-purchase="bundle:10"]').click();
 await page.locator('.student-purchase-sheet [data-purchase-bag]').click();
 await page.locator('.student-purchase-sheet [data-purchase-bag]').click();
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
 // WebKit may report a descendant stable while the compositor is still
 // sliding the drawer on screen. Wait for the actual open transform before
 // clicking, rather than disabling animation or retrying the action.
 await expect.poll(()=>page.locator('#cartDrawer').evaluate(drawer=>{
  const transform=getComputedStyle(drawer).transform;
  return drawer.classList.contains('open')&&(transform==='none'||new DOMMatrixReadOnly(transform).isIdentity)&&
   drawer.getAnimations().every(animation=>!animation.pending&&animation.playState!=='running');
 })).toBe(true);
 await page.locator('#cartRemoveUnavailable').click();
 await expect(page.locator('.cart-unavailable')).toHaveCount(0);
 await expect(page.locator('#requestCart')).toBeEnabled();
 await expect(page.locator('.cart-item-price')).toHaveText('$15.99');
});

test('The locked lesson leads to a reviewable guest checkout without ordering or loading video',async({page})=>{
 await setup(page);
 const publicUrl='https://media.example.org/approved-teaser.mp4',unexpected=[];
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,public_preview_url:publicUrl}:l)}}));
 await page.route('**/api/content',r=>r.fulfill({json:{pages:{},documents:{terms:{en:'Local fixture purchase terms'}}}}));
 await page.route('**/api/auth/login',r=>r.fulfill({json:{user:{id:99,name:'Test student',email:'test@example.org',role:'student'}}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]}}));
 await page.route('**/api/payments/config',r=>r.fulfill({json:{enabled:false}}));
 await page.route('**/api/account/email-status',r=>r.fulfill({json:{verified:true,verification_required:false,delivery_enabled:false}}));
 await page.route(/\/api\/(?:orders(?:\/batch)?|payments\/checkout|learning\/.*)$/,r=>{
  const path=new URL(r.request().url()).pathname;
  if(r.request().method()==='POST'||path.startsWith('/api/learning/'))unexpected.push(path);
  return r.fulfill({status:500,json:{error:'Unexpected protected or purchase request'}});
 });
 await page.route(publicUrl,r=>{unexpected.push(r.request().url());return r.abort();});
 await page.goto('/#/lesson/1');
 await page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:1"]').click();
 const dialog=page.getByRole('dialog',{name:'Leg Wave Flow'});
 await expect(dialog).toBeVisible();
 await expect(dialog.locator('iframe,a[href^="https:"]')).toHaveCount(0);
 await expect(dialog.locator('video')).toHaveAttribute('src',publicUrl);
 await expect(dialog.locator('video')).toHaveAttribute('preload','none');
 await dialog.locator('[data-purchase-bag]').click();
 await dialog.locator('[data-purchase-bag]').click();
 await expect(page.locator('#cartDrawer .cart-item')).toHaveCount(1);
 await page.locator('#requestCart').click();
 await expect(page).toHaveURL(/#\/login/);
 await page.locator('#authForm [name="email"]').fill('test@example.org');
 await page.locator('#authForm [name="password"]').fill('fixture-password');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/checkout$/);
 await expect(page.locator('#checkoutPage .checkout-product')).toContainText('Leg Wave Flow');
 await expect(page.locator('#checkoutTotal')).toHaveText('$15.99');
 await page.locator('#checkoutTerms').uncheck();
 await expect(page.locator('#continueCheckout')).toBeDisabled();
 expect(unexpected).toEqual([]);
});

test('Guest course purchase returns to the selected plan after login without creating an order',async({page})=>{
 await setup(page);
 let orders=0;
 await page.route('**/api/auth/login',r=>r.fulfill({json:{user:{id:99,name:'Test student',email:'test@example.org',role:'student'}}}));
 // This synthetic account is newly signed in and has no course enrollment.
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]}}));
 await page.route(/\/api\/(?:orders(?:\/batch)?|payments\/checkout)$/,r=>{
  if(r.request().method()==='POST')orders++;
  return r.fulfill({status:500,json:{error:'Unexpected commerce request'}});
 });
 await page.goto('/#/course');
 await expect(page).toHaveURL(/#\/course(?:#prices)?$/);
 const plan=page.locator('#prices .price-card [data-order="course"][data-plan="guru"]');
 await expect(plan).toBeVisible();
 await plan.click();
 await expect(page).toHaveURL(/#\/login/);
 await page.locator('#authForm [name="email"]').fill('test@example.org');
 await page.locator('#authForm [name="password"]').fill('fixture-password');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/course(?:#prices)?$/);
 const resumed=page.locator('#prices .price-card.is-resumed-plan [data-plan="guru"]');
 await expect(resumed).toBeVisible();
 await expect(resumed).toBeFocused();
 expect(orders).toBe(0);
});
test('Guest free lesson opens entitled classroom after login',async({page})=>{
 await setup(page);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,free:1}:l)}}));
 await page.route('**/api/auth/login',r=>r.fulfill({json:{user:{id:99,name:'Test student',role:'student'}}}));
 await page.route('**/api/learning/1',r=>r.fulfill({json:{lesson:{...lessons[0],free:true,completed:false,homework_url:'',content:{}},course:{...course,tier:'none'},syllabus:[{...lessons[0],accessible:true,completed:false}]}}));
 await page.route('**/api/learning/1/materials',r=>r.fulfill({json:{materials:[]}}));
 await page.route('**/api/account/activity',r=>r.fulfill({json:{ok:true}}));
 await page.goto('/#/lesson/1');
 await page.locator('.lesson-detail-purchase [data-landing-sign-in="1"]').click();
 await page.locator('#authForm [name="email"]').fill('test@example.org');
 await page.locator('#authForm [name="password"]').fill('fixture-password');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/study\/1/);
 await expect(page.locator('.study-title')).toHaveText('Leg Wave Flow');
});

test('Changed cart price needs a second confirmation and owned classes can be removed',async({page})=>{
 await setup(page);
 let price=1599,owned=[],orders=0,confirmedPrices=[];
 await page.route('**/api/content',r=>r.fulfill({json:{pages:{},documents:{terms:{en:'Local fixture purchase terms'}}}}));
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:99,name:'Student',role:'student'}}}));
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,price}:l)}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:owned,progress:[],mentorships:[],orders:[]}}));
 await page.route('**/api/payments/config',r=>r.fulfill({json:{enabled:false}}));
 await page.route('**/api/account/email-status',r=>r.fulfill({json:{verified:true,verification_required:false,delivery_enabled:false}}));
 await page.route('**/api/orders/batch',r=>{orders++;confirmedPrices=r.request().postDataJSON().expected_prices;return r.fulfill({json:{message:'Request saved',orders:[{id:91}]}})});
 await page.goto('/#/shop');
 await page.locator('.shop-results-grid .public-catalog-card [data-cart="1"]').click();
 await expect(page.locator('#cartDrawer')).not.toHaveClass(/open/);await page.locator('#cartBtn').click();await expect(page.locator('#cartDrawer')).toHaveClass(/open/);
 await expect(page.locator('.cart-item-price')).toHaveText('$15.99');
 price=1999;
 await page.locator('#requestCart').click();
 await expect(page).toHaveURL(/#\/checkout/);
 await page.locator('#checkoutTerms').uncheck();
 await expect(page.locator('#continueCheckout')).toBeDisabled();
 await page.locator('#checkoutTerms').check();
 await expect(page.locator('#continueCheckout')).toBeEnabled();
 await page.locator('#continueCheckout').click();
 await expect(page.locator('#checkoutTotal')).toHaveText('$19.99');
 expect(orders).toBe(0);
 owned=[1];
 await page.locator('#checkoutTerms').check();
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
 await page.locator('.shop-results-grid .public-catalog-card [data-cart="3"]').click();
 await expect(page.locator('#cartDrawer')).not.toHaveClass(/open/);await page.locator('#cartBtn').click();await expect(page.locator('#cartDrawer')).toHaveClass(/open/);
 await page.locator('#requestCart').click();
 await page.locator('#checkoutTerms').uncheck();
 await expect(page.locator('#continueCheckout')).toBeDisabled();
 await page.locator('#checkoutTerms').check();
 await expect(page.locator('#continueCheckout')).toBeEnabled();
 await page.locator('#continueCheckout').click();
 await expect.poll(()=>orders).toBe(1);
 expect(confirmedPrices).toEqual([{kind:'lesson',id:3,amount:1299}]);
});

test('A free lesson goes straight to sign-in without a purchase gate',async({page})=>{
  await setup(page);
  await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,free:1,price:0}:l)}}));
  await page.goto('/#/lesson/1');
  await page.locator('.lesson-detail-purchase [data-landing-unlock="1"]').click();
  await expect(page).toHaveURL(/#\/register$/);
  await expect(page.locator('.auth-continuation')).toContainText('No payment required');
  await expect(page.locator('.student-purchase-sheet')).toHaveCount(0);
 });

test('The Spanish purchase popup wraps long lesson names at 320 pixels',async({page})=>{
  await page.setViewportSize({width:320,height:620});
  await page.addInitScript(()=>localStorage.setItem('legwork_lang','es'));
  await setup(page);
  const title='MovimientoSinEspacios'.repeat(7);
  await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,title}:l)}}));
  await page.goto('/#/lesson/1');
  await page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:1"]').click();
  const dialog=page.getByRole('dialog',{name:title});
  await expect(dialog.locator('h2')).toHaveText(title);
  await expect(dialog.locator('[data-purchase-bag]')).toBeInViewport();
  expect(await dialog.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 });

test('Closing the bag restores focus and a bundled lesson is not added twice',async({page})=>{
 await setup(page);await page.goto('/#/shop');
 const trigger=page.locator('.shop-results-grid .public-catalog-card [data-cart="1"]');
 await trigger.click();await expect(page.locator('#cartDrawer')).not.toHaveClass(/open/);await trigger.click();await expect(page.locator('.cart-item')).toHaveCount(1);
 await page.locator('#closeCart').click();await expect(trigger).toBeFocused();
 await expect(trigger).toHaveAccessibleName('In bag · View bag: Leg Wave Flow');
 await page.goto('/#/bundle/10');
 await page.locator('.lesson-detail-purchase [data-catalog-purchase="bundle:10"]').click();
 await page.locator('.student-purchase-sheet [data-purchase-bag]').click();
 await page.locator('.student-purchase-sheet [data-purchase-bag]').click();
 await expect(page.locator('.cart-item')).toHaveCount(1);
 await expect(page.locator('.cart-item-price')).toHaveText('$20');
 await page.locator('#closeCart').click();await page.goto('/#/shop');
 await expect(trigger).toHaveAccessibleName('In bag · View bag: Leg Wave Flow');
 await trigger.click();await expect(page.locator('.cart-item')).toHaveCount(1);
 await expect(page.locator('.cart-item-price')).toHaveText('$20');
});

test('Filtered catalog restores exact search, sort and scroll when returning from the lesson page',async({page})=>{
 await setup(page);
 await page.setViewportSize({width:390,height:844});
 const many=Array.from({length:24},(_,i)=>lesson(i+20,'Flow practice '+(i+1),1000+i*100,15));
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:many}}));
 await page.goto('/#/shop?q=Flow&sort=price_low');
 const target=page.locator('.shop-results-grid .public-catalog-card h3 a').nth(8);
 await target.scrollIntoViewIfNeeded();
 const y=await page.evaluate(()=>scrollY);
 expect(y).toBeGreaterThan(400);
 await target.click();
 await expect(page).toHaveURL(/#\/lesson\/28$/);
 await expect(page.locator('.lesson-detail-purchase h1')).toHaveText('Flow practice 9');
 await page.locator('.lesson-breadcrumbs a[data-catalog-return]').click();
 await expect(page).toHaveURL(/#\/shop\?q=Flow&sort=price_low$/);
 await expect(page.locator('#shopSearch')).toHaveValue('Flow');
 await expect(page.locator('#shopSort')).toHaveValue('price_low');
 await expect.poll(async()=>Math.abs((await page.evaluate(()=>scrollY))-y)).toBeLessThan(100);
});


test('Undo the last removal restores the original item and promo without ordering',async({page})=>{
 await setup(page);
 let requests=0;
 await page.route('**/api/orders/batch',r=>{requests++;return r.fulfill({json:{ok:true}})});
 await page.goto('/#/lesson/1');
 await page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:1"]').click();
 await page.locator('.student-purchase-sheet [data-purchase-bag]').click();
 await page.locator('.student-purchase-sheet [data-purchase-bag]').click();
 await page.locator('#bagPromoDetails summary').click();await page.locator('#bagPromoCode').fill('TEST-CODE');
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

test('Undo restores a bundle as one item in the Spanish mobile bag',async({page},info)=>{
 await setup(page);
 await page.setViewportSize({width:360,height:780});
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','es'));
 await page.goto('/#/bundle/10');
 await page.locator('.lesson-detail-purchase [data-catalog-purchase="bundle:10"]').click();
 // Preserve the real actionability check; capture geometry without scrolling or clicking.
 const purchaseGeometry=(targetSelector)=>page.evaluate(targetSelector=>{
  const identify=el=>el?{tag:el.tagName,id:el.id,classes:el.getAttribute('class')||''}:null;
  const describe=el=>{
   if(!el)return null;
   const r=el.getBoundingClientRect(),css=getComputedStyle(el);
   return {...identify(el),rect:{x:r.x,y:r.y,width:r.width,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom},
    position:css.position,zIndex:css.zIndex,display:css.display,overflowY:css.overflowY,pointerEvents:css.pointerEvents,flexShrink:css.flexShrink,
    scroll:{top:el.scrollTop,left:el.scrollLeft,height:el.scrollHeight,clientHeight:el.clientHeight}};
  };
  const button=document.querySelector(targetSelector),r=button?.getBoundingClientRect();
  const center=r?{x:r.left+r.width/2,y:r.top+r.height/2}:null;
  const visual=window.visualViewport,vLeft=visual?.offsetLeft||0,vTop=visual?.offsetTop||0;
  const left=r?Math.max(vLeft,r.left):0,right=r?Math.min(vLeft+(visual?.width||innerWidth),r.right):0;
  const top=r?Math.max(vTop,r.top):0,bottom=r?Math.min(vTop+(visual?.height||innerHeight),r.bottom):0;
  const visibleCenter=right>left&&bottom>top?{x:(left+right)/2,y:(top+bottom)/2}:null;
  const hit=point=>point?{point,element:identify(document.elementFromPoint(point.x,point.y)),
   stack:document.elementsFromPoint(point.x,point.y).slice(0,5).map(identify)}:null;
  const selectors=['.student-purchase-sheet','.student-purchase-head','.student-purchase-body','.student-purchase-body h2','.student-purchase-body .meta','.student-purchase-media','.student-purchase-footer','.student-purchase-actions','.student-purchase-sheet [data-purchase-bag]','.header','#cartDrawer','#cartBody','.cart-items','.cart-empty','#cartExplore','.cart-undo-row','#cartUndo'];
  return {viewport:{width:innerWidth,height:innerHeight,scrollX,scrollY,visualViewport:window.visualViewport?{width:window.visualViewport.width,height:window.visualViewport.height,offsetTop:window.visualViewport.offsetTop,offsetLeft:window.visualViewport.offsetLeft,scale:window.visualViewport.scale}:null},
   documentScroll:describe(document.scrollingElement)?.scroll,button:describe(button),centerHit:hit(center),visibleCenterHit:hit(visibleCenter),
   elements:Object.fromEntries(selectors.map(selector=>[selector,describe(document.querySelector(selector))]))};
 },targetSelector);
 const attachPurchaseGeometry=async(name,selector='.student-purchase-sheet [data-purchase-bag]')=>{
  try{await info.attach(name,{body:JSON.stringify(await purchaseGeometry(selector),null,2),contentType:'application/json'})}catch{/* Diagnostics must not change the original action/assertion outcome. */}
 };
 // Save both pre-click snapshots immediately; test-level timeout can interrupt catch.
 await attachPurchaseGeometry('spanish-mobile-purchase-bag-1-before-click');
 try{await page.locator('.student-purchase-sheet [data-purchase-bag]').click()}
 catch(error){await attachPurchaseGeometry('spanish-mobile-purchase-bag-1-click-error');throw error}
 await attachPurchaseGeometry('spanish-mobile-purchase-bag-2-before-click');
 try{await page.locator('.student-purchase-sheet [data-purchase-bag]').click()}
 catch(error){await attachPurchaseGeometry('spanish-mobile-purchase-bag-2-click-error');throw error}
 await page.locator('[data-remove-bundle="10"]').click();
 await expect(page.locator('#cartUndo')).toHaveText('Deshacer eliminación');
 await attachPurchaseGeometry('spanish-mobile-cart-undo-before-click','#cartUndo');
 try{await page.locator('#cartUndo').click()}
 catch(error){await attachPurchaseGeometry('spanish-mobile-cart-undo-click-error','#cartUndo');throw error}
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
 for(const title of ['Leg Wave Flow','Ankle Preparation'])await expect(page.locator('.shop-results-grid .public-catalog-card').filter({has:page.getByRole('heading',{name:title,exact:true})}).locator('.public-catalog-price')).toHaveText('In your library');
 await expect(page.locator('.shop-results-grid [data-cart="1"]')).toHaveCount(0);
 await expect(page.locator('.shop-results-grid [data-cart="2"]')).toHaveCount(0);
 await expect(page.locator('.shop-results-grid a[href="#/study/1"].public-catalog-action')).toBeVisible();
 await expect(page.locator('.shop-results-grid a[href="#/study/2"].public-catalog-action')).toBeVisible();
 await expect(page.locator('.shop-results-grid h3 a[href="#/lesson/3"]')).toBeVisible();
 available=false;
 await page.reload();
 await expect(page.locator('.shop-results-grid .public-catalog-price').filter({hasText:'In your library'})).toHaveCount(0);
 await expect(page.locator('.catalog-access-warning')).toBeVisible();
 await expect(page.locator('.shop-results-grid [data-cart],[data-cart-bundle]')).toHaveCount(0);
});


test('The bundle detail still calculates real savings from current lesson prices',async({page})=>{
  await setup(page);
  await page.route('**/api/bundles',r=>r.fulfill({json:{bundles:[{...bundles[0],original_price:99999}]}}));
  await page.goto('/#/bundle/10');
  await expect(page.locator('.bundle-detail-price')).toContainText('$24.99');
  await expect(page.locator('.bundle-detail-price')).not.toContainText('$999');
 });

test('Mobile public purchase sheet previews are explicit, public-only, closable and preserve catalog filters',async({page})=>{
 await setup(page);await page.setViewportSize({width:360,height:780});await page.emulateMedia({reducedMotion:'reduce'});
 const publicUrl='https://media.example.org/approved-teaser.mp4',secondUrl='https://media.example.org/another-teaser.webm';
 let privateRequests=0,publicRequests=0;
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>({...l,public_preview_url:l.id===1?publicUrl:l.id===2?secondUrl:'https://media.example.org/private-youtube',video_url:'https://media.example.org/private.mp4'}))}}));
 await page.route('https://media.example.org/**',r=>{if(r.request().url().includes('private'))privateRequests++;else publicRequests++;return r.abort()});
 await page.goto('/#/shop?sort=title');
 const first=page.locator('.shop-results-grid h3 a[href="#/lesson/1"]'),second=page.locator('.shop-results-grid h3 a[href="#/lesson/2"]'),third=page.locator('.shop-results-grid h3 a[href="#/lesson/3"]');
 const panel=page.locator('.lesson-detail-media'),video=panel.locator('video');
 await expect(page.locator('.shop-results-grid video,iframe')).toHaveCount(0);expect(publicRequests).toBe(0);
 await first.focus();await page.keyboard.press('Enter');
 await expect(video).toHaveAttribute('src',publicUrl);await expect(video).toHaveAttribute('preload','none');
 expect(await video.evaluate(v=>v.paused)).toBe(true);expect(publicRequests).toBe(0);
 await page.locator('.lesson-breadcrumbs a').click();await expect(page).toHaveURL(/#\/shop\?sort=title$/);
 await second.click();await expect(panel).toHaveCount(1);await expect(video).toHaveAttribute('src',secondUrl);
 await expect(video).toHaveAttribute('preload','none');expect(publicRequests).toBe(0);
 await page.locator('.lesson-breadcrumbs a').click();await expect(panel).toHaveCount(0);
 await third.click();await expect(video).toHaveCount(0);await page.locator('.lesson-breadcrumbs a').click();
 await expect(page.locator('#shopSort')).toHaveValue('title');expect(privateRequests).toBe(0);
});

test('Mobile catalog keeps the free entry and opens a lesson with price and access on the first screen',async({page})=>{
 await setup(page);
 await page.setViewportSize({width:360,height:780});
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,free:1,price:0}:l)}}));
 await page.goto('/#/shop');
 await page.locator('.shop-category-links a[data-shop-category=free]').click();
 await expect(page).toHaveURL(/free=1/);
 await expect(page.locator('.shop-results-grid .public-catalog-card')).toHaveCount(1);
 await expect(page.locator('.shop-results-grid .public-catalog-card').filter({hasText:'Technique Bundle'})).toHaveCount(0);
 await page.goto('/#/lesson/2');
 await expect(page.locator('.lesson-detail-purchase .price')).toHaveText('$9');
 await expect(page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:2"]')).toBeInViewport({ratio:1});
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
 await expect(page.locator('.public-catalog-card h3').first()).toBeVisible();
});

test('Missing lesson duration is not rendered as zero or guessed',async({page})=>{
 await setup(page);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,duration:0}:l)}}));
 await page.goto('/#/shop');
 await expect(page.locator('.public-catalog-card').filter({hasText:'Leg Wave Flow'}).first()).not.toContainText('Duration not listed');
});

test('Server denial of a classroom has a clear route back and does not request playback',async({page})=>{
 await setup(page);
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:99,name:'Test student',role:'student'}}}));
 await page.route('**/api/learning/1',r=>r.fulfill({status:403,json:{error:'Purchase required'}}));
 await page.route('**/api/learning/1/materials',r=>r.fulfill({status:403,json:{error:'Purchase required'}}));
 let playbackRequests=0;
 await page.route('**/api/learning/1/playback',r=>{playbackRequests++;return r.abort()});
 await page.goto('/#/study/1');
 await expect(page.locator('.lesson-detail-purchase h1')).toHaveText('Leg Wave Flow');
 await expect(page).toHaveURL(/#\/lesson\/1$/);
 await expect(page.locator('.study-content,iframe')).toHaveCount(0);
 expect(playbackRequests).toBe(0);
});

test('Opening the purchase popup does not fetch the lesson or its public preview',async({page})=>{
  await setup(page);
  await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,public_preview_url:'https://media.example.org/approved-teaser.mp4'}:l)}}));
  let mediaRequests=0;
  await page.route('https://media.example.org/**',r=>{mediaRequests++;return r.abort()});
  await page.route('**/api/learning/**',r=>{mediaRequests++;return r.abort()});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/#/shop');
  await page.locator('.shop-results-grid h3 a[href="#/lesson/1"]').click();
  await page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:1"]').click();
  const dialog=page.getByRole('dialog',{name:'Leg Wave Flow'});
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('video')).toHaveAttribute('preload','none');
  expect(await dialog.locator('video').evaluate(v=>v.paused)).toBe(true);
  expect(mediaRequests).toBe(0);
 });

test('Password recovery blocks duplicate requests and keeps a visible neutral confirmation',async({page})=>{
 await setup(page);
 await page.route('**/api/email/config',r=>r.fulfill({json:{enabled:true,registration_open:true,verification_required:false}}));
 let count=0,release;
 const gate=new Promise(resolve=>{release=resolve});
 await page.route('**/api/auth/forgot-password',async r=>{count++;await gate;await r.fulfill({json:{ok:true,message:'If an account exists, check your email for a reset link.'}})});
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
 await expect(form.getByRole('alert')).toHaveText('This password reset link is no longer valid. Request a new one.');
 expect(count).toBe(1);
});


test('Flagship title matches the published catalog on home and course pages',async({page})=>{
 await setup(page);
 await page.goto('/#/');
 await expect(page.locator('.home-program-primary')).toContainText('Legwork Lab');
 await page.locator('.home-program-primary').click();
 await expect(page.locator('.lab-course-identity')).toHaveText('Legwork Lab');
});

test('Mobile new student can register from a demo, confirm email, and return to its classroom',async({page})=>{
 await page.setViewportSize({width:360,height:780});
 await setup(page);
 const demo={...lessons[0],id:24,slug:'legwork-lab',title:'Lesson 8 · Leg Throw Over the Pole (Free Demo)',free:1,price:0};
 const student={id:99,name:'Demo student',role:'student'};
 let signedIn=false,confirmed=0,registrations=0,plays=0;
 await page.route('**/api/me',r=>r.fulfill({json:{user:signedIn?student:null}}));
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:[demo,...lessons]}}));
 await page.route('**/api/email/config',r=>r.fulfill({json:{enabled:true,registration_open:true,verification_required:true}}));
 await page.route('**/api/auth/register',r=>{registrations++;signedIn=true;return r.fulfill({json:{user:student}})});
 await page.route('**/api/auth/verify-email',r=>{confirmed++;return r.fulfill({json:{ok:true,message:'Email confirmed'}})});
 await page.route('**/api/learning/24',r=>r.fulfill({json:{lesson:{...demo,free:true,completed:false,homework_url:'',content:{},video_available:true},course:{...course,tier:'none'},syllabus:[{...demo,accessible:true,completed:false}]}}));
 await page.route('**/api/learning/24/materials',r=>r.fulfill({json:{materials:[]}}));
 await page.route('**/api/account/activity',r=>r.fulfill({json:{ok:true}}));
 await page.route('**/api/learning/24/playback',r=>{plays++;return r.fulfill({json:{lease_id:'a'.repeat(32),watermark:'LGW-'+'A'.repeat(20),provider:'youtube',video_id:'abcdefghijk',ttl_ms:90000}})});
 await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'<html>Test player</html>'}));
 await page.goto('/course#/lesson/24');
 await page.locator('.lesson-detail-purchase [data-landing-unlock="24"]').click();
 await expect(page).toHaveURL(/#\/register$/);
 await page.locator('#authForm [name=name]').fill('Demo student');
 await page.locator('#authForm [name=email]').fill('demo@example.org');
 await page.locator('#authForm [name=password]').fill('fixture-password-123');
 await page.locator('#authForm button[type=submit]').click();
 await expect(page).toHaveURL(/#\/study\/24/);
 await expect(page.locator('.study-title')).toHaveText('Lesson 8 · Leg Throw Over the Pole');
 await page.goto('/#/verify-email/'+'a'.repeat(64));
 await page.getByRole('link',{name:'Continue to your selected class'}).click();
 await expect(page).toHaveURL(/#\/study\/24$/);
 await expect(page.locator('.study-title')).toHaveText('Lesson 8 · Leg Throw Over the Pole');
 expect(plays).toBe(0);
 await page.locator('#studyVideoHost .study-play-button').click();
 const frame=page.locator('#studyVideoHost iframe');
 await expect(frame).toHaveAttribute('src',/youtube-nocookie\.com\/embed\/abcdefghijk.*autoplay=1/);
 await expect(frame).toHaveAttribute('loading','eager');
 const geometry=await frame.evaluate(el=>{const r=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect();return {width:r.width,height:r.height,hostWidth:p.width,hostHeight:p.height}});
 expect(geometry.width).toBeGreaterThan(0);expect(geometry.height).toBeGreaterThan(0);expect(geometry.height/geometry.width).toBeCloseTo(9/16,1);
 expect(Math.abs(geometry.width-geometry.hostWidth)).toBeLessThan(2);expect(Math.abs(geometry.height-geometry.hostHeight)).toBeLessThan(2);
 await page.setViewportSize({width:780,height:360});
 await expect(frame).toBeVisible();
 const landscape=await frame.evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height,viewport:document.documentElement.clientWidth,windowHeight:window.innerHeight}});
 expect(landscape.width).toBeLessThanOrEqual(landscape.viewport);expect(landscape.height).toBeLessThan(landscape.windowHeight);
 await page.setViewportSize({width:360,height:780});
 await page.route('**/api/learning/playback/stop',r=>r.fulfill({json:{ok:true}}));
 await page.evaluate(()=>location.hash='#/shop');
 await expect(page.locator('#studyVideoHost iframe')).toHaveCount(0);
 await page.goto('/#/study/24');
 await expect(frame).toHaveCount(0);
 expect(plays).toBe(1);
 await page.locator('#studyVideoHost .study-play-button').click();
 await expect(frame).toBeVisible();
 await expect.poll(()=>plays).toBe(2);
 expect(registrations).toBe(1);
 expect(confirmed).toBe(1);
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
 await page.route('**/api/account/email-status',r=>r.fulfill({json:{verified:true,verification_required:true}}));
 await page.route('**/api/payments/config',r=>r.fulfill({json:{enabled:true,provider:'WayForPay',currency:'UAH',rate_uah_per_usd:'42.00'}}));
 await page.route('**/api/payments/mine',r=>r.fulfill({status:503,json:{error:'Unavailable'}}));
 await page.goto('/#/account?tab=overview');
 await expect(page.locator('.account-partial-warning')).toBeVisible();
 await expect(page.locator('.overview-resume')).toContainText(lessons[0].title);
 await page.goto('/#/account?tab=orders');
 const row=page.locator('.purchase-row.is-pending');
 await expect(row).toContainText(lessons[2].title);await expect(row).toContainText('$12.99');
 await expect(page.getByRole('button',{name:'Retry checks',exact:true})).toBeVisible();
 await expect(page.locator('[data-cancel-order],[data-pay-single],[data-resume-payment],#beginPayment')).toHaveCount(0);
 await page.goto('/#/account?tab=lessons');
 await expect(page.locator('#studentLibraryMount')).toContainText(lessons[0].title);
});

test('Purchases show named products and exact amounts, and block payment actions for an active review',async({page})=>{
 await setup(page);const now=Math.floor(Date.now()/1000);
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:99,name:'Student',role:'student'}}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[
  {id:90,kind:'lesson',item_id:1,amount:1599,status:'pending'},
  {id:91,kind:'lesson',item_id:2,amount:900,status:'pending'},
  {id:92,kind:'lesson',item_id:3,amount:1299,status:'pending'}
 ]}}));
 await page.route('**/api/payments/config',r=>r.fulfill({json:{enabled:true,provider:'WayForPay',currency:'UAH',rate_uah_per_usd:'42.50'}}));
 await page.route('**/api/payments/mine',r=>r.fulfill({json:{payments:[{id:7,order_ids:[92],status:'review_required',provider:'wayforpay',currency:'UAH',usd_cents:1299,uah_kopecks:55208,order_epoch:now}]}}));
 let requests=0;
 await page.route('**/api/payments/checkout',r=>{requests++;expect(r.request().postDataJSON().order_ids).toEqual([90]);return r.fulfill({status:503,json:{error:'Payment service temporarily unavailable'}})});
 await page.goto('/#/account?tab=orders');
 const row=page.locator('.purchase-row.is-pending');
 await expect(row.filter({hasText:lessons[0].title})).toContainText('$15.99');
 await expect(row.filter({hasText:lessons[1].title})).toContainText('$9');
 await expect(row.filter({hasText:lessons[2].title})).toContainText('$12.99');
 await row.filter({hasText:lessons[2].title}).locator('[data-purchase-open="92"]').click();
 const sheet=page.locator('#purchaseDetailSheet');
 await expect(sheet).toContainText('Do not pay again');
 await expect(sheet.locator('[data-pay-single="92"],[data-cancel-order="92"],[data-resume-payment="7"]')).toHaveCount(0);
 await page.keyboard.press('Escape');
 await row.locator('[data-pay-single="90"]').click();
 await expect.poll(()=>requests).toBe(1);
 await expect(page.locator('[data-acknowledge-payment-review]')).toBeVisible();
 await expect(page.locator('[data-pay-single]')).toHaveCount(0);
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
 await expect(page).toHaveTitle('Clases y paquetes de pole dance en línea | Legwork');
 await expect(page.locator('link[rel=alternate][hreflang=es]')).toHaveAttribute('href',/\/es\/shop$/);
 await page.goto('/shop');
 await expect(page).toHaveURL(/\/shop$/);
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page).toHaveTitle('Online Pole Dance Classes & Bundles | Legwork');
 await page.goto('/es/courses');
 await expect(page.locator('.lab-course-identity')).toHaveText(course.title);
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',/\/es\/course$/);
 await expect(page.locator('link[rel=alternate][hreflang=en]')).toHaveAttribute('href',/\/course$/);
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
  if(r.request().url().endsWith('poster.webp'))return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#7890a0"/></svg>'});
  return r.fulfill({status:200,body:''});
 });
 await page.goto('/#/');
 await expect(page.locator('.funnel-hero-photo img, img.funnel-hero-photo')).toBeVisible();
 await expect(page.locator('.home-hero-video')).toHaveCount(0);
 expect(backgroundRequests).toBe(0);
 await page.goto('/#/course');
 await expect(page.locator('.course-hero-layout .public-promo video[controls]')).toBeVisible();
 await expect(page.locator('.course-hero-layout .public-promo video')).toHaveAttribute('preload','none');
});

test('Product cards retain purchase labels, direct title links and consistent covers',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await setup(page);
 await page.goto('/#/shop?sort=price_low');
 const card=page.locator('.shop-results-grid .public-catalog-card').filter({has:page.locator('button[data-cart]')}).first();
 await expect(card).toBeVisible();
 const productTitle=await card.locator('h3').innerText();
 const action=card.locator('[data-cart]');
 await expect(action.locator('svg')).toBeVisible();
 await expect(card.locator('.lesson-catalog-meta')).toContainText('Pole');
 await expect(action).toHaveAccessibleName('Add to bag: '+productTitle);
 const actionBox=await action.boundingBox();expect(actionBox.width).toBeGreaterThanOrEqual(44);expect(actionBox.height).toBeGreaterThanOrEqual(44);
 await expect(card.locator('h3 a')).toHaveAccessibleName(productTitle);
 await expect(page.locator('.shop-main.public-catalog [data-practice-save]')).toHaveCount(0);
 const ratio=await card.locator('.lesson-cover').evaluate(el=>{const r=el.getBoundingClientRect();return r.width/r.height});
 expect(ratio).toBeCloseTo(16/9,1);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>l.id===1?{...l,duration:0}:l)}}));
 await page.goto('/#/bundle/10');await page.reload();
 await expect(page.locator('.bundle-detail-lesson').first()).not.toContainText(/Duration not listed|0 min|·\s*$/);
});

test('Published YouTube artwork uses a same-origin lesson route and a clean missing-image fallback',async({page})=>{
 await page.setViewportSize({width:390,height:844});await setup(page);
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:lessons.map(l=>({...l,thumbnail_available:1}))}}));
 await page.route('**/api/lessons/*/thumbnail',r=>r.request().url().endsWith('/1/thumbnail')?r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="black"/></svg>'}):r.fulfill({status:404,body:''}));
 await page.goto('/#/shop?sort=title');
 const first=page.locator('.shop-results-grid .public-catalog-card').filter({hasText:'Leg Wave Flow'});
 const image=first.locator('img[data-lesson-artwork]');
 await expect(image).toHaveAttribute('src','/api/lessons/1/thumbnail');
 await image.scrollIntoViewIfNeeded();
 await expect.poll(()=>image.evaluate(el=>el.naturalWidth)).toBe(320);
 const missing=page.locator('.shop-results-grid .public-catalog-card').filter({hasText:'Ankle Preparation'});
 await missing.scrollIntoViewIfNeeded();
 await expect(missing.locator('.lesson-cover')).toHaveClass(/artwork-unavailable/);
 await expect(missing.locator('img')).toBeHidden();
 await missing.locator('h3 a').click();
 await page.locator('.lesson-detail-purchase [data-catalog-purchase="lesson:2"]').click();
 await expect(page.getByRole('dialog',{name:'Ankle Preparation'}).locator('[data-purchase-bag]')).toBeVisible();
});

test('Phone checkout shows the order and total before the payment action',async({page})=>{
 await page.setViewportSize({width:320,height:680});await setup(page);
 await page.addInitScript(()=>localStorage.setItem('legwork_cart','[1]'));
 await page.route('**/api/me',r=>r.fulfill({json:{user:{id:99,name:'Test student',email:'test@example.org',role:'student'}}}));
 await page.route('**/api/content',r=>r.fulfill({json:{pages:{},documents:{terms:{en:'Purchase terms'}}}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]}}));
 await page.route('**/api/payments/config',r=>r.fulfill({json:{enabled:false}}));
 await page.route('**/api/account/email-status',r=>r.fulfill({json:{verified:true,verification_required:false}}));
 await page.goto('/#/checkout');
 const summary=page.locator('.checkout-summary'),footer=page.locator('.checkout-purchase-footer');
 await expect(page.locator('.checkout-product')).toContainText('Leg Wave Flow');
 await expect(summary.locator('#checkoutTotal')).toHaveText('$15.99');
 await expect(footer.locator('#continueCheckout')).toBeEnabled();
 await page.locator('#checkoutTerms').uncheck();await expect(footer.locator('#continueCheckout')).toBeDisabled();
 expect(await summary.evaluate(el=>el.nextElementSibling?.classList.contains('checkout-purchase-footer'))).toBe(true);
 expect((await page.locator('.checkout-product').boundingBox()).y).toBeLessThan((await summary.boundingBox()).y);
 expect((await summary.boundingBox()).y).toBeLessThan((await footer.boundingBox()).y);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});

test('Stripe checkout presents USD and hands off only to a verified hosted Stripe URL',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({json:{}}));
 await setup(page);
 const student={id:99,name:'Test student',email:'test@example.org',role:'student'};
 await page.route('**/api/me',r=>r.fulfill({json:{user:student}}));
 await page.route('**/api/content',r=>r.fulfill({json:{pages:{},documents:{terms:{en:'Local fixture purchase terms'}}}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]}}));
 await page.route('**/api/payments/config',r=>r.fulfill({json:{enabled:true,provider:'Stripe',currency:'USD',rate_uah_per_usd:null}}));
 await page.route('**/api/account/email-status',r=>r.fulfill({json:{verified:true,verification_required:false,delivery_enabled:false}}));
 await page.route('**/api/orders/batch',r=>r.fulfill({json:{message:'Request saved',orders:[{id:501}]}}));
 let checkoutCalls=0;
 await page.route('**/api/payments/checkout',r=>{checkoutCalls++;expect(r.request().postDataJSON().order_ids).toEqual([501]);return r.fulfill({json:{provider:'Stripe',attempt_id:141,url:'https://checkout.stripe.com/c/pay/cs_test_fixture',price:{usd_cents:1599,currency:'USD'}}})});
 await page.route('https://checkout.stripe.com/**',r=>r.fulfill({contentType:'text/html',body:'<h1>Intercepted test-only Stripe checkout</h1>'}));
 await page.addInitScript(()=>localStorage.setItem('legwork_cart','[1]'));
 await page.goto('/#/checkout');
 await expect(page).toHaveURL(/#\/checkout/);
 await expect(page.locator('.checkout-payment')).toContainText('Stripe');
 await expect(page.locator('.checkout-payment')).not.toContainText('UAH');
 await expect(page.locator('#checkoutTotal')).toHaveText('$15.99');
 await page.locator('#checkoutTerms').check();
 await page.locator('#continueCheckout').click();
 await expect(page.locator('.ui-confirm-dialog')).toContainText('15.99 USD');
 await page.locator('.ui-confirm-dialog [value="confirm"]').click();
 await expect(page).toHaveURL('https://checkout.stripe.com/c/pay/cs_test_fixture');
 await expect(page.getByRole('heading',{name:'Intercepted test-only Stripe checkout'})).toBeVisible();
 expect(checkoutCalls).toBe(1);
});
