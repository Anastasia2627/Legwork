import {test,expect} from '@playwright/test';

test('individual lesson is first and access dialog close stays reachable while comparing programs',async({page},testInfo)=>{
 if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:460});
 await page.goto('/#/lesson/2');
 const trigger=page.locator('[data-unlock-lesson]');
 await trigger.click();
 const dialog=page.getByRole('dialog',{name:'Choose your access'});
 const close=dialog.getByRole('button',{name:'Close',exact:true});
 await expect(dialog.locator('.lesson-access-plan h3').first()).toHaveText('Single lesson');
 await expect(dialog.getByRole('button',{name:'Add lesson to bag'})).toBeInViewport({ratio:0.95});
 await expect(close).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(dialog.getByRole('button',{name:'Add lesson to bag'})).toBeFocused();
 await dialog.getByRole('link',{name:'Already purchased? Sign in'}).scrollIntoViewIfNeeded();
 await expect(close).toBeInViewport({ratio:0.95});
 await expect(dialog.getByRole('button',{name:'Choose Guru'})).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
});
