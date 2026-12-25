import {test,expect} from '@playwright/test';
async function login(page,email,password,owner=false){
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill(email);
 await page.locator('#authForm [name="password"]').fill(password);
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(owner?/#\/admin\/overview/:/#\/account/);
}
async function inspect(page,info,role){
 await page.locator('.cabinet-nav [data-tab="lessons"]').click();
 await expect(page.locator('#studentLibraryMount')).toBeVisible();
 await expect(page.locator('body > header.header')).toBeHidden();
 await expect(page.locator('.student-topbar')).toBeVisible();
 await expect(page.locator('.cabinet-primary-nav button')).toHaveCount(5);
 if((page.viewportSize()?.width||1440)<=850){expect(await page.locator('.cabinet-primary-nav').evaluate(el=>getComputedStyle(el).position)).toBe('fixed');const more=page.locator('.student-more-menu');await more.locator('summary').click();await expect(more.locator('[data-tab="achievements"]')).toBeVisible();await expect(more.locator('[data-tab="reviews"]')).toBeVisible();await more.locator('summary').click();}
 const heading=page.locator('#studentLibraryMount h2');
 const style=await heading.evaluate(el=>({family:getComputedStyle(el).fontFamily,size:parseFloat(getComputedStyle(el).fontSize),transform:getComputedStyle(el).textTransform}));
 expect(style.family).toContain('DM Sans');expect(style.size).toBeGreaterThanOrEqual((page.viewportSize()?.width||1440)<=760?24:28);expect(style.size).toBeLessThanOrEqual(32);expect(style.transform).toBe('none');
 await page.screenshot({path:info.outputPath('student-visual-'+role+'-library.png'),fullPage:true});
 const desktopAwards=page.locator('.cabinet-nav [data-tab="achievements"]');
 if(await desktopAwards.isVisible())await desktopAwards.click();
 else{await page.locator('.student-more-menu summary').click();await page.locator('.student-more-menu [data-tab="achievements"]').click()}
 const achievements=page.locator('.student-achievements');
 await expect(achievements.locator('.overview-metrics .overview-metric')).toHaveCount(2);
 await expect(achievements.locator('.overview-metrics')).toContainText('Current streak');
 await expect(achievements.locator('.overview-metrics')).toContainText('Completed lessons');
 await expect(achievements.locator('#awardCalendar')).toBeVisible();
 await expect(page.locator('.legwork-medal-item')).not.toHaveCount(0);
 await page.locator('.legwork-medal-item').first().click();
 await expect(page.locator('.student-award-dialog')).toBeVisible();
 await page.locator('.student-award-dialog [data-close-award]').first().click();
 await page.screenshot({path:info.outputPath('student-visual-'+role+'-achievements.png'),fullPage:true});
 await page.locator('.cabinet-nav [data-tab="profile"]').click();
 await expect(page.locator('.student-profile-surface')).toBeVisible();
 await expect(page.locator('[data-profile-dialog="studentPersonalDialog"]')).toHaveCount(1);
 await page.locator('[data-profile-dialog="studentPersonalDialog"]').click();
 await expect(page.locator('#studentPersonalDialog')).toBeVisible();
 await page.locator('#studentPersonalDialog [data-profile-close]').click();
 await page.locator('[data-profile-dialog="studentEmailDialog"]').click();
 await expect(page.locator('#studentEmailDialog')).toBeVisible();
 await page.locator('#studentEmailDialog [data-profile-close]').click();
 await expect(page.locator('.student-profile-surface [data-tab="orders"]')).toBeVisible();
 await page.screenshot({path:info.outputPath('student-visual-'+role+'-profile.png'),fullPage:true});
}
test('Real authenticated student and Guru learning surfaces, owner independently',async({page,browser},info)=>{
 test.setTimeout(90000);
 const email='visual-'+info.project.name+'-'+Date.now()+'@example.test',password='StudentVisualTestPassword-2026!';
 await page.goto('/#/register');
 await page.locator('#authForm [name="name"]').fill('Visual Test Student');
 await page.locator('#authForm [name="email"]').fill(email);
 await page.locator('#authForm [name="password"]').fill(password);
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/account/);
 const me=await (await page.request.get('/api/me')).json();
 expect(me.user.role).toBe('student');
 await inspect(page,info,'independent');
 const ownerContext=await browser.newContext({baseURL:'http://127.0.0.1:3000',viewport:page.viewportSize()||{width:1280,height:720}});
 try{
  const owner=await ownerContext.newPage();await login(owner,'Admin','LegworkTestAdminPassword-2026-only',true);
  await expect(owner.locator('.admin-workspace')).toBeVisible();
  await owner.screenshot({path:info.outputPath('student-visual-owner-overview.png'),fullPage:true});
  const grant=await owner.request.post('/api/admin/enroll',{data:{user_id:me.user.id,course_id:1,tier:'guru'}});
  expect(grant.ok()).toBeTruthy();
 }finally{await ownerContext.close()}
 await page.reload();
 const dashboard=await (await page.request.get('/api/dashboard')).json();
 expect(dashboard.enrollments.some(c=>c.tier==='guru')).toBeTruthy();
 await inspect(page,info,'guru');
});
