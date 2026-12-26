import {test,expect} from '@playwright/test';
import config from '../playwright.config.js';
import {randomUUID} from 'node:crypto';
const testAdminPassword=config.webServer.env.ADMIN_PASSWORD;

test('Owner publishes approved mentorship terms, student order keeps its exact snapshot after unpublishing',async({page,browser,baseURL})=>{
 test.setTimeout(90000);
 expect(baseURL).toBe('http://127.0.0.1:3000'); // isolated browser-test-server disables all payment/mail providers.
 await page.route('https://**',route=>route.abort());
 await page.goto('/#/login');
 await page.locator('#authForm [name=email]').fill('Admin');
 await page.locator('#authForm [name=password]').fill(testAdminPassword);
 await page.locator('#authForm [type=submit]').click();
 await expect(page).toHaveURL(/#\/admin\/overview$/);
 const readOwner=async()=>{
  const response=await page.request.get('/api/admin/mentorship/offers');expect(response.ok()).toBeTruthy();
  const offer=(await response.json()).offers.find(o=>o.package==='Basic');expect(offer).toBeTruthy();
  return {price_usd_cents:offer.price_usd_cents,turnaround_business_days:offer.turnaround_business_days,published:Boolean(offer.published)};
 };
 const original=await readOwner(),published={price_usd_cents:2500,turnaround_business_days:7,published:true},unpublished={...published,published:false};
 const publicBasic=async(context)=>{
  const response=await context.request.get('/api/mentorship/offers');expect(response.ok()).toBeTruthy();
  return (await response.json()).offers.find(o=>o.package==='Basic');
 };
 const settings=async()=>{
  await page.goto('/#/admin/mentorship');
  await page.locator('[data-mentor-settings]').click();
  const dialog=page.getByRole('dialog',{name:'Mentorship settings'});
  await expect(dialog).toBeVisible();await dialog.locator('[data-package-tab=Basic]').click();return dialog;
 };
 const save=async(dialog,expected)=>{
  const patch=page.waitForResponse(r=>r.url().endsWith('/api/admin/mentorship/offers/Basic')&&r.request().method()==='PATCH');
  page.once('dialog',d=>{expect(d.message()).toContain('Save these exact terms for future requests?');return d.accept()});
  await dialog.getByRole('button',{name:'Save changes'}).click();
  const response=await patch;expect(response.ok()).toBeTruthy();expect(response.request().postDataJSON()).toEqual(expected);
  await expect(dialog).toHaveCount(0);expect(await readOwner()).toEqual(expected);
 };
 const studentContext=await browser.newContext({baseURL,viewport:page.viewportSize()||{width:390,height:844}});
 const student=await studentContext.newPage();await student.route('https://**',route=>route.abort());
 let writes=0;page.on('request',r=>{if(r.url().endsWith('/api/admin/mentorship/offers/Basic')&&r.method()==='PATCH')writes++});
 let paymentWrites=0;student.on('request',r=>{if(/\/api\/payments\//.test(r.url())&&r.method()!=='GET')paymentWrites++});
 try{
  // Guarantee an actual transition even if a preceding disposable test had the same numbers.
  if(JSON.stringify(original)===JSON.stringify(published)){
   const reset=await page.request.patch('/api/admin/mentorship/offers/Basic',{data:unpublished});expect(reset.ok()).toBeTruthy();
  }
  const dialog=await settings(),offer=dialog.locator('[data-offer=Basic]');
  await offer.locator('[name=price]').fill('25');await offer.locator('[name=days]').fill('7');await offer.locator('[name=published]').check();
  page.once('dialog',d=>d.dismiss());await dialog.getByRole('button',{name:'Save changes'}).click();await expect(dialog).toBeVisible();expect(writes).toBe(0);
  await save(dialog,published);expect(writes).toBe(1);
  expect(await publicBasic(student)).toMatchObject(published);
  await student.goto('/#/mentorship');
  const basic=student.locator('.mentor-public-plan').filter({has:student.getByRole('heading',{name:'Basic',exact:true})});
  await expect(basic).toContainText('$25');await expect(basic).toContainText('7 business days after payment');
  await basic.locator('[data-mentor-entry=Basic]').click();await expect(student).toHaveURL(/#\/register$/);
  await student.locator('#authForm [name=name]').fill('Fixture Student');
  await student.locator('#authForm [name=email]').fill('mentor-'+randomUUID()+'@example.test');
  await student.locator('#authForm [name=password]').fill('FixturePassword!'+randomUUID());
  await student.locator('#authForm [type=submit]').click();await expect(student).toHaveURL(/#\/account\?tab=reviews&package=Basic$/);
  const form=student.locator('#studentMentorshipForm');
  await expect(form.locator('[name=package][value=Basic]')).toBeChecked();
  await expect(form.locator('.mentor-package-option').filter({has:student.locator('[name=package][value=Basic]')}).locator('.mentor-plan-price')).toHaveText('$25 USD · 7 business days after payment');
  await form.locator('[name=video_url]').fill('https://fixture.example.test/video');
  await form.locator('[name=goals]').fill('Fixture technique goals');
  const created=student.waitForResponse(r=>r.url().endsWith('/api/mentorships')&&r.request().method()==='POST');
  await form.locator('[type=submit]').click();
  const response=await created;expect(response.status()).toBe(201);const request=await response.json();
  expect(request.quote).toEqual({price_usd_cents:2500,turnaround_business_days:7});expect(Number.isSafeInteger(request.order_id)).toBe(true);expect(request.order_id).toBeGreaterThan(0);
  await expect(student).toHaveURL(/#\/account\?tab=orders$/);
  const row=student.locator('.purchase-row.is-pending').filter({has:student.locator('[data-purchase-open="'+request.order_id+'"]')});
  await expect(row).toContainText('Mentorship');await expect(row).toContainText('$25');await expect(row).toContainText('Awaiting payment');
  await expect(row.locator('[data-pay-single],[data-resume-payment]')).toHaveCount(0);
  const readSnapshot=async()=>{
   const res=await student.request.get('/api/dashboard');expect(res.ok()).toBeTruthy();const data=await res.json();
   expect(data.orders.find(o=>o.id===request.order_id)).toMatchObject({kind:'mentorship',item_id:request.id,status:'pending',amount:2500});
   expect(data.mentorships.find(m=>m.id===request.id)).toMatchObject({order_id:request.order_id,quoted_price_cents:2500,turnaround_business_days:7});
  };
  await readSnapshot();
  await student.goto('/#/account?tab=reviews');
  await expect(student.locator('.mentor-request-card .mentor-next-action')).toHaveText('$25 USD · 7 business days after payment confirmation');
  const again=await settings();await again.locator('[data-offer=Basic] [name=published]').uncheck();await save(again,unpublished);expect(writes).toBe(2);
  expect(await publicBasic(student)).toMatchObject({published:false,price_usd_cents:null,turnaround_business_days:null});
  await student.goto('/#/mentorship');await student.reload();
  await expect(basic).toContainText('On request');
  const sharedTerms=student.locator('#mentor-shared-terms');
  if(await sharedTerms.isVisible()){
   await expect(sharedTerms).toHaveText('Price and turnaround confirmed by the school');
   await expect(basic.locator('[data-mentor-entry=Basic]')).toHaveAttribute('aria-describedby','mentor-shared-terms');
  }else await expect(basic).toContainText('Price and turnaround confirmed by the school');
  await expect(basic).not.toContainText('$25');
  await readSnapshot();await student.goto('/#/account?tab=reviews');
  await expect(student.locator('.mentor-request-card .mentor-next-action')).toHaveText('$25 USD · 7 business days after payment confirmation');
  expect(paymentWrites).toBe(0);
  const ledger=await student.request.get('/api/payments/mine');expect(ledger.ok()).toBeTruthy();expect((await ledger.json()).payments).toEqual([]);
 }finally{
  try{const restored=await page.request.patch('/api/admin/mentorship/offers/Basic',{data:original});expect(restored.ok(),'Restore exact original test offer').toBeTruthy();expect(await readOwner()).toEqual(original)}
  finally{await studentContext.close()}
 }
});
