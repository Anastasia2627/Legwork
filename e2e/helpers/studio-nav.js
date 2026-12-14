// Primary Studio navigation is always visible; website and settings are in the profile menu.
import {expect} from '@playwright/test';
export async function openStudioNav(page){
 await page.locator('#studioMobileNavigation').waitFor({state:'visible'});
}
export async function selectStudioNav(page,selector){
 await openStudioNav(page);
 const profileKey=/data-studio-tab\s*=\s*["']?(system|website)/.exec(selector)?.[1];
 if(profileKey){await page.locator('.studio-profile-menu summary').click();await page.locator(profileKey==='system'?'[data-studio-profile-settings]':'[data-studio-profile-website]').click();return}
 const control=page.locator(selector);await expect(control).toHaveCount(1);await control.click();
}
