import {test,expect} from '@playwright/test';

test('keyboard activation of the homepage hero lands on the opened program',async({page},testInfo)=>{
 if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:620});
 await page.route('**/api/courses',route=>route.fulfill({json:{courses:[
  {id:1,slug:'legwork-lab',title:'Legwork Lab',description:'The full program',price:16000,guru_price:48000}
 ]}}));
 await page.goto('/#/');
 await page.locator('.home-hero .hero-actions a').press('Enter');
 await expect(page).toHaveURL(/#\/shop\?program=1/);
 const program=page.locator('#prices.single-program-offer');
 await expect(program).toHaveAttribute('open');
 await expect(program.locator('summary').first()).toBeFocused();
 await expect(program.locator('summary').first()).toBeInViewport();
 await page.keyboard.press('Tab');
 await expect(program.locator('a,button').first()).toBeFocused();
});
