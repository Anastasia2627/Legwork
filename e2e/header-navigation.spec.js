import {test,expect} from '@playwright/test';

test('public header follows visual tab order and restores focus on Escape',async({page},testInfo)=>{
 const mobile=testInfo.project.name.includes('mobile');
 if(mobile)await page.setViewportSize({width:320,height:650});
 await page.goto('/#/');
 const nav=page.locator('#nav'),menu=page.locator('#menuBtn'),home=nav.getByRole('link',{name:'Home'});
 await expect(page.locator('#app h1')).toBeVisible();
 if(!mobile){
  await page.locator('.shared-header .logo').focus();
  await page.keyboard.press('Tab');
  await expect(home).toBeFocused();
  return;
 }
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
