import {test,expect} from '@playwright/test';

test('Homepage restores the full story and teaching options in the premium design',async({page})=>{
 await page.goto('/#/');
 await expect(page.locator('.home-hero h1')).toContainText('SVITLANA');
 await expect(page.locator('.home-story .home-journey-item')).toHaveCount(5);
 await expect(page.locator('.home-method .home-method-item')).toHaveCount(4);
 await expect(page.locator('.home-courses .home-program-primary')).toHaveCount(1);
 await expect(page.locator('.home-courses .home-program-link.is-coming-soon')).toHaveCount(3);
 await expect(page.locator('.home-courses a.home-program-link')).toHaveCount(0);
 await expect(page.locator('.home-program-grid')).not.toHaveClass(/is-single/);
 await expect(page.locator('#bookSubscribeForm [name="consent"]')).not.toBeChecked();
 await expect(page.locator('#subscribeForm [name="consent"]')).not.toBeChecked();
 await expect(page.locator('.home-awards-highlights li')).toHaveCount(4);
 await expect(page.locator('.home-free-invite')).toBeVisible();
 await expect(page.locator('.home-program-primary')).toHaveAttribute('href','#/course');
 // Approved media may or may not exist depending on prior admin tests.
 // When sections appear, every card must contain a real admin-assigned image.
 const gallery=page.locator('.home-gallery .gallery-frame');
 const reviews=page.locator('.home-reviews-published .home-review-frame');
 expect(await gallery.count()).toBe(await page.locator('.home-gallery img[src]').count());
 expect(await reviews.count()).toBe(await page.locator('.home-reviews-published img[src]').count());
 const required=['home-hero','home-story','home-method','home-courses','home-recognition','home-free-invite'];
 const order=await page.locator('#app > section').evaluateAll(items=>items.map(el=>
  ['home-hero','home-story','home-method','home-courses','home-recognition','home-gallery','home-reviews-published','home-free-invite']
   .find(cls=>el.classList.contains(cls))));
 expect(order.filter(cls=>required.includes(cls))).toEqual(required);
});

test('Awards history is compact by default and retains all original entries',async({page})=>{
 await page.goto('/#/');
 const history=page.locator('.home-awards-history'),summary=history.locator('summary');
 await expect(summary).toBeVisible();
 await expect(history).not.toHaveAttribute('open','');
 await expect(history.locator('.home-awards-detail')).toBeHidden();
 await summary.click();
 await expect(history.locator('.home-awards-category')).toHaveCount(3);
 await expect(history.locator('.home-awards-detail')).toContainText('Stripper Style Exotic Pole Dance');
 await expect(history.locator('.home-awards-detail')).toContainText('ZHARA');
 await expect(history.locator('.home-awards-detail')).toContainText('International Pole Convention');
});

test('Homepage stays in viewport with the restored premium sections',async({page})=>{
 for(const width of [320,375,580,768,1280]){
  await page.setViewportSize({width,height:820});
  await page.goto('/#/');
  await expect(page.locator('.home-hero h1')).toBeVisible();
  const size=await page.evaluate(()=>({body:document.body.scrollWidth,html:document.documentElement.scrollWidth,view:window.innerWidth}));
  expect(size.body,'body at '+width).toBeLessThanOrEqual(size.view+2);
  expect(size.html,'document at '+width).toBeLessThanOrEqual(size.view+2);
 }
});

test('Awards disclosure works by keyboard without adding horizontal scroll',async({page})=>{
 await page.goto('/#/');
 const history=page.locator('.home-awards-history'),summary=history.locator('summary');
 for(const width of [320,390,430,1280]){
  await page.setViewportSize({width,height:844});
  await summary.focus();await summary.press('Enter');
  await expect(history.locator('.home-awards-detail')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  await summary.press('Space');
  await expect(history.locator('.home-awards-detail')).toBeHidden();
 }
});

test('Opening upcoming courses keeps their lettering and the page inside the mobile viewport',async({page})=>{
 await page.goto('/#/');
 const upcoming=page.locator('.home-upcoming');
 await expect(upcoming).toBeVisible();
 const summary=upcoming.locator('summary');
 if(!(await upcoming.evaluate(el=>el.open)))await summary.click();
 const marks=upcoming.locator('.home-upcoming-item .legwork-lockup');
 await expect(marks).toHaveCount(3);
 await page.evaluate(()=>document.fonts.ready);
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});
  const fit=await marks.evaluateAll(els=>els.every(el=>{
   const box=el.getBoundingClientRect();
   return [...el.children].every(line=>{
    const range=document.createRange();range.selectNodeContents(line);
    const ink=range.getBoundingClientRect();
    return ink.left>=box.left-1&&ink.right<=box.right+1;
   });
  }));
  expect(fit,'artwork at '+width+'px').toBe(true);
  const scroll=await page.evaluate(()=>{window.scrollTo({left:1000,top:scrollY,behavior:'instant'});return {x:scrollX,width:document.documentElement.scrollWidth}});
  expect(scroll.x).toBe(0);expect(scroll.width).toBeLessThanOrEqual(width+1);
 }
});
