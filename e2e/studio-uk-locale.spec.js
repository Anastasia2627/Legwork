import {expect,test} from '@playwright/test';

async function owner(page){
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 await page.setViewportSize({width:320,height:740});
 await page.goto('/#/login');
 const form=page.locator('#authForm');
 await form.locator('[name="email"]').fill('Admin');
 await form.locator('[name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await form.locator('button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview$/);
 await expect(page.locator('html')).toHaveAttribute('lang','en');
}

test('Legacy Ukrainian preferences fall back to English Studio and preserve navigation, directory filters and real empty states',async({page})=>{
 // The test account uses the real local server; this isolated empty directory
 // response keeps the UI checks stable when other browser tests create learners.
 await page.route('**/api/admin/students?**',route=>route.fulfill({json:{students:[],total:0,metrics:{total_students:0,active_students:0,average_progress:null}}}));
 await page.route('**/api/admin/certificates',route=>route.fulfill({json:{courses:[],issued:[],metrics:{issued:0,ready:0,revoked:0}}}));
 await owner(page);
 await page.goto('/#/admin/students');
 const students=page.locator('#studio-students');
 await expect(students.getByRole('group',{name:'Student status'})).toBeVisible();
 await expect(students.getByText('No students yet')).toBeVisible();
 await students.locator('[data-status="active"]').click();
 await expect(students.getByText('No matching students')).toBeVisible();
 await students.getByRole('button',{name:'Reset filters'}).click();
 await expect(students.getByText('No students yet')).toBeVisible();
 await students.getByRole('button',{name:'Certificates',exact:true}).click();
 const certificates=page.locator('#studio-certificates');
 await expect(certificates.getByRole('heading',{name:'Certificates'})).toBeVisible();
 await expect(certificates.getByText('No students or issued certificates yet.')).toBeVisible();
 await page.goto('/#/admin/system');
 const settings=page.locator('#studio-system');
 await expect(settings.getByRole('heading',{name:'Notifications'})).toBeVisible();
 await expect(settings.getByRole('heading',{name:'Account security'})).toBeVisible();
 await expect(settings.locator('select[name="language"]')).toHaveValue('en');
 await expect(settings.locator('select[name="language"] option')).toHaveCount(2);
 expect(await settings.locator('select[name="language"] option').evaluateAll(options=>options.map(option=>option.value))).toEqual(['en','es']);
 const form=settings.locator('#studioGeneralForm');
 await form.locator('select[name="language"]').selectOption('es');
 await form.locator('button[type="submit"]').click();
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await expect(settings.locator('select[name="language"]')).toHaveValue('es');
 await form.locator('select[name="language"]').selectOption('en');
 await form.locator('button[type="submit"]').click();
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(settings.locator('select[name="language"]')).toHaveValue('en');

});

test('A failed certificate panel explains recovery in English after legacy Ukrainian fallback without hiding Studio',async({page})=>{
 await page.route('**/api/admin/certificates',route=>route.fulfill({status:503,json:{error:'Service temporarily unavailable'}}));
 await page.route('**/api/admin/sales/orders?**',route=>route.fulfill({json:{rows:[],total:0,has_more:false,metrics:{total:0,paid:0,pending:0,cancelled:0}}}));
 await owner(page);
 await page.goto('/#/admin/certificates');
 const notice=page.locator('#studio-certificates .admin-section-unavailable');
 await expect(notice).toContainText('Certificates temporarily unavailable');
 await expect(notice).toContainText('Reload the page to retry this section.');
 await page.goto('/#/admin/business');
 const orders=page.locator('#studio-business');
 await expect(orders.getByText('No orders in this period')).toBeVisible();
});
