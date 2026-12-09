import {test,expect} from '@playwright/test';

test('Empty bag delivers focus to classes and keeps existing catalog filters',async({page})=>{
 await page.setViewportSize({width:320,height:820});
 await page.goto('/#/login');
 const cart=page.locator('#cartBtn'), drawer=page.locator('#cartDrawer');
 await cart.focus();await cart.press('Enter');
 const explore=drawer.locator('#cartExplore');
 await expect(drawer).toBeVisible();
 await expect(drawer.locator('h3')).toHaveText('Your bag is empty.');
 await page.keyboard.press('Tab');await expect(explore).toBeFocused();
 await page.keyboard.press('Enter');
 await expect(page).toHaveURL(/#\/shop$/);
 await expect(page.locator('.shop-heading h1')).toBeFocused();
 await expect(drawer).toHaveJSProperty('inert',true);
 await page.goto('/#/shop?q=ankles');
 await expect(page.locator('#shopSearch')).toHaveValue('ankles');
 await cart.focus();await cart.press('Enter');
 await expect(explore).toHaveAttribute('href','#/shop?q=ankles');
 await explore.press('Enter');
 await expect(cart).toBeFocused();
 await expect(page).toHaveURL(/#\/shop\?q=ankles$/);
 await expect(page.locator('#shopSearch')).toHaveValue('ankles');
});
