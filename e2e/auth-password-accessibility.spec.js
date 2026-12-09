import {test,expect} from '@playwright/test';
test('Sign-in separates the password field, visibility control and recovery action',async({page})=>{
 await page.setViewportSize({width:320,height:850});
 await page.goto('/#/login');
 const form=page.locator('#authForm');
 const input=form.getByLabel('Password',{exact:true});
 const toggle=form.getByRole('button',{name:'Show password',exact:true});
 await expect(input).toHaveAttribute('type','password');
 await expect(form.locator('.auth-password-field').getByRole('link',{name:'Forgot password?'})).toBeVisible();
 await form.getByLabel('Email',{exact:true}).focus();await page.keyboard.press('Tab');await expect(input).toBeFocused();
 await page.keyboard.press('Tab');await expect(toggle).toBeFocused();
 await page.keyboard.press('Space');await expect(input).toHaveAttribute('type','text');
 await expect(form.getByRole('button',{name:'Hide password',exact:true})).toBeFocused();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
 await form.getByRole('link',{name:'Forgot password?'}).click();
 await expect(page.locator('#forgotPasswordForm')).toBeVisible();
});
