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
 await expect(page.locator('html')).toHaveAttribute('lang','uk');
}

test('Ukrainian Studio translates navigation, directory filters and real empty states',async({page})=>{
 // The test account uses the real local server; this isolated empty directory
 // response keeps the UI checks stable when other browser tests create learners.
 await page.route('**/api/admin/students?**',route=>route.fulfill({json:{students:[],total:0,metrics:{total_students:0,active_students:0,average_progress:null}}}));
 await page.route('**/api/admin/certificates',route=>route.fulfill({json:{courses:[],issued:[],metrics:{issued:0,ready:0,revoked:0}}}));
 await owner(page);
 await page.goto('/#/admin/students');
 const students=page.locator('#studio-students');
 await expect(students.getByRole('group',{name:'Статус учениці'})).toBeVisible();
 await expect(students.getByText('Учениць поки немає')).toBeVisible();
 await students.locator('[data-status="active"]').click();
 await expect(students.getByText('Учениць не знайдено')).toBeVisible();
 await students.getByRole('button',{name:'Скинути фільтри'}).click();
 await expect(students.getByText('Учениць поки немає')).toBeVisible();
 await students.getByRole('button',{name:'Сертифікати',exact:true}).click();
 const certificates=page.locator('#studio-certificates');
 await expect(certificates.getByRole('heading',{name:'Сертифікати'})).toBeVisible();
 await expect(certificates.getByText('Поки немає учениць або виданих сертифікатів.')).toBeVisible();
 await page.goto('/#/admin/system');
 const settings=page.locator('#studio-system');
 await expect(settings.getByRole('heading',{name:'Сповіщення'})).toBeVisible();
 await expect(settings.getByRole('heading',{name:'Безпека акаунта'})).toBeVisible();
 await expect(settings.locator('select[name="language"]')).toHaveValue('uk');
});

test('A failed certificate panel explains recovery in Ukrainian without hiding Studio',async({page})=>{
 await page.route('**/api/admin/certificates',route=>route.fulfill({status:503,json:{error:'Service temporarily unavailable'}}));
 await page.route('**/api/admin/sales/orders?**',route=>route.fulfill({json:{rows:[],total:0,has_more:false,metrics:{total:0,paid:0,pending:0,cancelled:0}}}));
 await owner(page);
 await page.goto('/#/admin/certificates');
 const notice=page.locator('#studio-certificates .admin-section-unavailable');
 await expect(notice).toContainText('Сертифікати тимчасово недоступні');
 await expect(notice).toContainText('Перезавантажте сторінку, щоб спробувати ще раз.');
 await page.goto('/#/admin/business');
 const orders=page.locator('#studio-business');
 await expect(orders.getByText('За цей період замовлень немає')).toBeVisible();
});
