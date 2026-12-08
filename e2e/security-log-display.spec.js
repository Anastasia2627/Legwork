import {selectStudioNav,openStudioNav} from './helpers/studio-nav.js';
import {test,expect} from '@playwright/test';

test('Security activity is visible to school administrators without displaying secrets',async({page})=>{
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/account/);
 await page.locator('.cabinet-nav [data-tab="admin"]').click();
 await selectStudioNav(page,'[data-studio-tab="system"]');
 await selectStudioNav(page,'[data-settings-tab="security"]');
 const section=page.locator('.admin-security-section');
 await expect(section).toBeAttached();
 const advanced=page.locator('[data-settings-panel=security] .studio-settings-advanced');
 if(!await advanced.evaluate(el=>el.open))await advanced.locator(':scope > summary').click();
 await expect(section).toBeVisible();
 await expect(section).toContainText('Security activity');
 await expect(section.locator('.studio-security-table tbody tr').first()).toBeVisible();
 await expect(section).toContainText('auth · login');
 await expect(section).not.toContainText('LegworkTestAdminPassword-2026-only');
});
