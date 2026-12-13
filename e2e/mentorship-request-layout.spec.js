import {test,expect} from '@playwright/test';

test('review request keeps its buttons and focused step in view without sideways scrolling',async({page},testInfo)=>{
 if(testInfo.project.name.includes('mobile'))await page.setViewportSize({width:320,height:620});
 await page.goto('/#/mentorship');
 const form=page.locator('#mentorshipForm');
 const next=form.locator('.mentor-wizard-nav .btn-red');
 const back=form.getByRole('button',{name:'Back'});
 const active=page.locator('.mentor-request-stages [aria-current=step]');
 const fits=()=>page.evaluate(()=>{
  const nav=document.querySelector('.mentor-wizard-nav').getBoundingClientRect();
  return nav.right<=document.documentElement.clientWidth+1&&document.documentElement.scrollWidth<=document.documentElement.clientWidth+1;
 });
 await next.click();
 await expect(active).toHaveText('2 Video');
 await expect.poll(fits).toBe(true);
 await expect(back).toBeInViewport();
 await expect(next).toBeInViewport();
 await form.locator('[name=video_url]').fill('https://example.org/video');
 await next.click();
 await expect(active).toHaveText('3 About you');
 await next.press('Enter');
 await expect(active).toHaveText('4 Review');
 const heading=form.locator('#mentor-step-heading-3');
 await expect(heading).toBeFocused();
 await expect(heading).toBeInViewport();
 await expect(form.getByRole('button',{name:'Log in to continue'})).toBeVisible();
 await back.click();
 await expect(form.locator('#mentor-step-heading-2')).toBeFocused();
 await expect.poll(fits).toBe(true);
});

test('Mentorship package selection shows current terms before requesting a review',async({page})=>{
 await page.setViewportSize({width:320,height:780});
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/mentorship/offers',r=>r.fulfill({json:{offers:[{package:'Basic',published:true,price_usd_cents:2500,turnaround_business_days:7},{package:'Deep',published:true,price_usd_cents:4000,turnaround_business_days:10}]}}));
 await page.goto('/#/mentorship');
 const form=page.locator('#mentorshipForm'),offer=form.locator('.mentor-selected-offer');
 await expect(offer).toContainText('$25.00 USD');
 await expect(offer).toContainText('7 business days');
 await form.locator('.mentor-plan-toggle [data-package=Deep]').click();
 await expect(offer).toContainText('$40.00 USD');
 await expect(offer).toContainText('10 business days');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});
