import {test,expect} from '@playwright/test';

test('registration describes email confirmation and password rules on their fields',async({page},testInfo)=>{
 if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:660});
 await page.route('**/api/email/config',route=>route.fulfill({json:{registration_open:true,enabled:true,verification_required:true}}));
 await page.goto('/#/register');
 const form=page.locator('#authForm');
 await expect(form.getByLabel('Email',{exact:true})).toHaveAccessibleDescription('We’ll send a confirmation link to this address.');
 await expect(form.getByLabel('Password',{exact:true})).toHaveAccessibleDescription('Use at least 12 characters.');
 await expect(form.locator('#authPassword')).toHaveAttribute('minlength','12');
 await expect(page.locator('#authEmailHint')).toBeVisible();
 await expect(page.locator('#authPasswordHint')).toBeVisible();
 await form.getByRole('link',{name:'Log in',exact:true}).click();
 await expect(form.getByLabel('Email',{exact:true})).not.toHaveAttribute('aria-describedby');
 await expect(form.getByLabel('Password',{exact:true})).not.toHaveAttribute('aria-describedby');
});
