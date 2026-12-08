import {test,expect} from '@playwright/test';

const legwork={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Original flagship course.',price:16000,guru_price:36000};
const wave={id:99001,slug:'wave-lab',title:'Wave Lab',description:'Wave training.',price:12500,guru_price:25000};
const split={id:99002,slug:'split-lab',title:'Split Lab',description:'Split training.',price:9900,guru_price:19900};

test('Course navigation follows public catalog without a duplicate dropdown',async({page})=>{
 let catalog=[legwork];
 await page.route('**/api/courses',route=>route.fulfill({json:{courses:catalog}}));
 await page.route('**/api/lessons',route=>route.fulfill({json:{lessons:[]}}));
 await page.route('**/api/bundles',route=>route.fulfill({json:{bundles:[]}}));
 const link=page.locator('#nav [data-i18n="courses"]'),cards=page.locator('.home-courses .home-program-grid a');
 await page.goto('/#/');
 await expect(cards).toHaveCount(1);
 await expect(link).toHaveAttribute('href','#/course');
 await expect(page.locator('#courseMenuToggle')).toHaveCount(0);
 await page.goto('/#/courses');await expect(page).toHaveURL(/#\/course$/);
 await expect(page.locator('.course-identity')).toBeVisible();
 catalog=[split,legwork,wave];await page.goto('/#/');await page.reload();
 await expect(cards).toHaveCount(3);await expect(link).toHaveAttribute('href','#/courses');
 await link.click();await expect(page).toHaveURL(/#\/courses$/);
 await page.locator('#app h3 a[href="#/course/wave-lab"]').click();
 await expect(page.locator('#app h1')).toHaveText('Wave Lab');
 catalog=[wave];await page.goto('/#/');await page.reload();
 await expect(cards).toHaveCount(1);await expect(link).toHaveAttribute('href','#/course/wave-lab');
 await page.goto('/#/courses');await expect(page).toHaveURL(/#\/course\/wave-lab$/);
 catalog=[];await page.goto('/#/');await page.reload();await expect(cards).toHaveCount(0);
 await expect(page.locator('.home-courses')).toContainText('No courses are on sale');await expect(link).toHaveAttribute('href','#/courses');
});

test('Mobile Spanish course menu is usable with multiple courses',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','es'));
 await page.route('**/api/courses',route=>route.fulfill({json:{courses:[legwork,wave,split]}}));
 await page.route('**/api/lessons',route=>route.fulfill({json:{lessons:[]}}));
 await page.goto('/#/');
 await expect(page.locator('.home-courses .home-program-grid a')).toHaveCount(3);
 await page.locator('#menuBtn').click();
 await page.locator('#nav [data-i18n="courses"]').click();
 await expect(page).toHaveURL(/#\/courses$/);
 await page.locator('#app h3 a[href="#/course/split-lab"]').click();
 await expect(page.locator('#app h1')).toHaveText('Split Lab');
 await expect(page.locator('#menuBtn')).toHaveAttribute('aria-expanded','false');
 await expect(page.locator('#coursesPopup')).toHaveCount(0);
});
