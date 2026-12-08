// Exercise the actual visible Studio disclosure rather than clicking hidden controls.
import {expect} from '@playwright/test';
export async function openStudioNav(page){
 const toggle=page.locator('.studio-mobile-nav-toggle');
 await page.locator('#studioMobileNavigation').waitFor({state:'attached'});
 if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
}
export async function selectStudioNav(page,selector){
 await openStudioNav(page);
 const control=page.locator(selector);
 await expect(control).toHaveCount(1);
 const family=control.locator('xpath=ancestor::details[contains(@class,"studio-nav-family")][1]');
 if(await family.count()&&await family.getAttribute('open')===null&&await control.evaluate(el=>el.tagName!=='SUMMARY'))await family.locator('summary').click();
 await control.click();
}
