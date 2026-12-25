import {test,expect} from '@playwright/test';

test('newsletter presents consent before the subscribe button',async({page},testInfo)=>{
 if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:660});
 await page.goto('/#/shop');
 const form=page.locator('#footerSubscribeForm'),email=form.getByRole('textbox',{name:'Email address'});
 const consent=form.getByRole('checkbox',{name:'I agree to receive school emails.'}),submit=form.getByRole('button',{name:'Subscribe'});
 await expect(form).toBeVisible();
 await email.focus();
 await page.keyboard.press('Tab');
 await expect(consent).toBeFocused();
 await expect(consent).not.toBeChecked();
 await page.keyboard.press('Tab');
 await expect(submit).toBeFocused();
 const boxes=await form.evaluate(el=>[el.querySelector('.footer-consent').getBoundingClientRect().top,el.querySelector('button').getBoundingClientRect().top]);
 expect(boxes[0]).toBeLessThanOrEqual(boxes[1]+1);
 if(testInfo.project.name.includes('mobile'))await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
});
