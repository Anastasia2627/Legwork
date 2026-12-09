import {test,expect} from '@playwright/test';

test('clear search from zero results preserves filters and returns keyboard focus',async({page},testInfo)=>{
 if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:620});
 await page.route('**/api/lessons',route=>route.fulfill({json:{lessons:[
  {id:24,course_id:1,title:'Free Demo',category:'Legwork',kind:'Element',price:0,free:1,playback_ready:true},
  {id:25,course_id:1,title:'Paid Technique',category:'Legwork',kind:'Element',price:1500,free:0,playback_ready:true}
 ]}}));
 await page.goto('/#/shop?free=1&q=unmatched-legwork-example');
 const empty=page.locator('.shop-empty');
 await expect(empty.getByRole('heading')).toHaveText('No matching classes for this search');
 await empty.getByRole('button',{name:'Clear search',exact:true}).press('Enter');
 await expect(page).toHaveURL(/#\/shop\?free=1$/);
 await expect(page.locator('#shopSearch')).toHaveValue('');
 await expect(page.locator('#shopSearch')).toBeFocused();
 await expect(page.locator('.shop-results-grid h3')).toHaveText('Free Demo');
});
