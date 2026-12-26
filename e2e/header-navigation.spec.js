import {test,expect} from '@playwright/test';

test('public header follows visual tab order and restores focus on Escape',async({page})=>{
 // Exercise the actual responsive header, independent of project names.
 const mobile=(page.viewportSize()?.width??Infinity)<=1080;
 if(mobile)await page.setViewportSize({width:320,height:650});
 await page.goto('/#/');
 const nav=page.locator('#nav'),menu=page.locator('#menuBtn'),home=nav.getByRole('link',{name:'Home'});
 await expect(page.locator('#app h1')).toBeVisible();
 if(!mobile){
  await expect(menu).toBeHidden();
  await expect(home).toBeVisible();
  await page.locator('.shared-header .logo').focus();
  await page.keyboard.press('Tab');
  await expect(home).toBeFocused();
  return;
 }
 await expect(menu).toBeVisible();
 await expect(nav).toBeHidden();
 await menu.focus();
 await page.keyboard.press('Enter');
 await expect(menu).toHaveAttribute('aria-expanded','true');
 await page.keyboard.press('Tab');
 await expect(home).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(nav).toBeHidden();
 await expect(menu).toBeFocused();
 await page.keyboard.press('Enter');
 await nav.getByRole('link',{name:'Video lessons'}).focus();
 await page.keyboard.press('Enter');
 await expect(page).toHaveURL(/#\/shop/);
 await expect(nav).toBeHidden();
 await expect(page.locator('#app')).toBeFocused();
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
});

test('public header hides on downward scrolling and returns upward without moving page content',async({page},info)=>{
 await page.setViewportSize({width:info.project.name.includes('desktop')?1280:390,height:780});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/#/');
 await expect(page.locator('#app h1')).toBeVisible();
 const header=page.locator('body > .header');
 const scroll=async y=>page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y);
 await scroll(0);
 await expect(header).not.toHaveClass(/is-scroll-hidden/);
 const yBefore=await page.locator('#app').evaluate(el=>el.offsetTop);
 expect(await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight)).toBeGreaterThan(500);
 await scroll(420);
 await expect(header).toHaveClass(/is-scroll-hidden/);
 await expect.poll(()=>header.evaluate(el=>el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(1);
 expect(await page.locator('#app').evaluate(el=>el.offsetTop)).toBe(yBefore);
 await scroll(380);
 await expect(header).not.toHaveClass(/is-scroll-hidden/);
 await expect.poll(()=>header.evaluate(el=>el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(-1);
 if(!info.project.name.includes('desktop')){
  const menu=page.locator('#menuBtn');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded','true');
  await scroll(480);
  await expect(header).not.toHaveClass(/is-scroll-hidden/);
  await page.keyboard.press('Escape');
 }
 await scroll(0);
 await expect(header).not.toHaveClass(/is-scroll-hidden/);
 await page.locator('.header .logo').focus();
 await expect(header).not.toHaveClass(/is-scroll-hidden/);
});
