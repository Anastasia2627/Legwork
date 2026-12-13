import {test,expect} from '@playwright/test';
test('Keyboard activation of primary homepage entry opens free lesson landing',async({page})=>{
 await page.route('**/api/lessons',r=>r.fulfill({json:{lessons:[{id:24,free:true,title:'Free demo',price:0,playback_ready:true}]}}));
 await page.goto('/#/');
 await page.locator('[data-funnel-entry=free]').press('Enter');
 await expect(page).toHaveURL(/#\/lesson\/24$/);
 await expect(page.locator('.lesson-landing h1')).toBeVisible();
});
