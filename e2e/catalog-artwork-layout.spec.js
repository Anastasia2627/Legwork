import {test,expect} from '@playwright/test';
const fixture=(id,cover_url)=>({id,course_id:1,title:'Artwork fixture '+id,free:0,playback_ready:true,price:1500,kind:'Element',level:'Beginner',category:'Legwork',duration:11,sort_order:id,cover_url});
const box=locator=>locator.evaluate(el=>{const r=el.getBoundingClientRect();return {w:r.width,h:r.height,y:r.top-el.closest('article').getBoundingClientRect().top}});
for(const width of [320,360,390,430,768,1024,1440]){
 test('compact text cards and stable artwork at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:850});
  let release;const pending=new Promise(done=>release=done);
  const lessons=[fixture(1,''),fixture(2,'/assets/test-catalog-art-broken.png'),fixture(3,'/assets/test-catalog-art-ok.png')];
  await page.route('**/api/lessons',r=>r.fulfill({json:{lessons}}));
  await page.route('**/api/bundles',r=>r.fulfill({json:{bundles:[]}}));
  await page.route('**/assets/test-catalog-art-broken.png',async r=>{await pending;await r.fulfill({status:404,body:''})});
  await page.route('**/assets/test-catalog-art-ok.png',r=>r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jlh8AAAAASUVORK5CYII=','base64')}));
  try{
   await page.goto('/#/shop',{waitUntil:'domcontentloaded'});
   const cards=page.locator('.shop-results-grid .public-catalog-card');
   const noArt=cards.filter({hasText:'Artwork fixture 1'}).locator('.public-catalog-cover');
   const broken=cards.filter({hasText:'Artwork fixture 2'}),cover=broken.locator('.public-catalog-cover');
   const valid=cards.filter({hasText:'Artwork fixture 3'}).locator('.public-catalog-cover');
   await expect(noArt).toBeVisible();
   const emptyGeometry=await box(noArt);
   expect(emptyGeometry.w).toBeGreaterThan(0);
   expect(emptyGeometry.h/emptyGeometry.w).toBeCloseTo(9/16,2);
   await expect(noArt).not.toContainText('Artwork fixture 1');
   await expect(noArt.locator('.public-catalog-fallback')).toBeAttached();
   await expect(noArt).toHaveAttribute('href','#/lesson/1');
   await expect(valid.locator('img')).toBeVisible();
   await valid.scrollIntoViewIfNeeded();
   await expect.poll(()=>valid.locator('img').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
   await expect(valid).toHaveCSS('aspect-ratio','16 / 9');
   const validGeometry=await box(valid);
   expect(validGeometry.h).toBeCloseTo(emptyGeometry.h,1);
   expect(validGeometry.w).toBeCloseTo(emptyGeometry.w,1);
   await cover.scrollIntoViewIfNeeded();
   const photoBefore=await box(cover),titleBefore=await box(broken.locator('h3'));
   expect(photoBefore.w).toBeCloseTo(emptyGeometry.w,1);expect(photoBefore.h).toBeCloseTo(emptyGeometry.h,1);
   release();await expect(cover).toHaveClass(/artwork-unavailable/);
   await expect(cover.locator('img')).toBeHidden();
   expect((await box(cover)).h).toBeCloseTo(photoBefore.h,1);
   expect((await box(broken.locator('h3'))).y).toBeCloseTo(titleBefore.y,1);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  }finally{release()}
 });
}

for(const width of [320,390]){
 test('Long original lesson titles clamp to two lines without losing accessible names at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:850});
  const titles=['СкладнаПослідовністьРухівБезПробілів'.repeat(8),'VeryLongUnbrokenEnglishLessonTitle'.repeat(8)];
  const lessons=titles.map((title,i)=>({...fixture(i+1,''),title}));
  await page.route('**/api/lessons',r=>r.fulfill({json:{lessons}}));
  await page.route('**/api/bundles',r=>r.fulfill({json:{bundles:[]}}));
  await page.goto('/#/shop',{waitUntil:'domcontentloaded'});
  const cards=page.locator('.shop-results-grid .public-catalog-card');
  await expect(cards).toHaveCount(2);
  for(let i=0;i<2;i++){
   const title=cards.nth(i).locator('h3 a');
   await expect(title).toHaveAccessibleName(titles[i]);
   const visible=title.locator('.public-catalog-title');
   await expect(visible).toHaveCSS('-webkit-line-clamp','2');
   const geometry=await visible.evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.clientHeight,lineHeight:parseFloat(getComputedStyle(el).lineHeight),targetHeight:el.closest('a').getBoundingClientRect().height}));
   expect(geometry.height).toBeLessThanOrEqual(geometry.lineHeight*2+1);
   expect(geometry.targetHeight).toBeGreaterThanOrEqual(44);
   expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width+1);
  }
  const rows=await cards.locator('.public-catalog-price-row').evaluateAll(rows=>rows.map(row=>row.getBoundingClientRect().y));
  expect(Math.abs(rows[0]-rows[1])).toBeLessThanOrEqual(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 });
}
