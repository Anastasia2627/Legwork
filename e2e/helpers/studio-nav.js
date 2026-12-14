// Primary Studio navigation is always visible; website and settings are in the profile menu.
import {expect} from '@playwright/test';
export async function openStudioNav(page){
 await page.locator('#studioMobileNavigation').waitFor({state:'visible'});
}
export async function selectStudioNav(page,selector){
 await openStudioNav(page);
 const profileKey=/data-studio-tab\s*=\s*["']?(system|website)/.exec(selector)?.[1];
 if(profileKey){await page.locator('.studio-profile-menu summary').click();await page.locator(profileKey==='system'?'[data-studio-profile-settings]':'[data-studio-profile-website]').click();return}
 const subKey=/data-studio-tab\s*=\s*["']?(courses|bundles|homework|mentorship|certificates|payments|analytics|marketing|waitlist)/.exec(selector)?.[1];
 if(subKey){
  const main={courses:'school',bundles:'school',homework:'students',mentorship:'students',certificates:'students',payments:'business',marketing:'business',analytics:'overview',waitlist:'website'}[subKey];
  if(main==='website'){await page.locator('.studio-profile-menu summary').click();await page.locator('[data-studio-profile-website]').click();}
  else await page.locator('.studio-nav-items [data-studio-tab="'+main+'"]').click();
  if(subKey==='analytics'){await page.locator('.studio-overview-analytics-link').click();return}
  await page.locator('#studio-'+main+' [data-studio-view="'+subKey+'"]').click();return;
 }
 const control=page.locator(selector);await expect(control).toHaveCount(1);await control.click();
}
