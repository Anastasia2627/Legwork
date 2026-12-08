import {test,expect} from '@playwright/test';

test('Settings follows the reference and saves only supported account preferences',async({page},info)=>{
 let savedName='Owner',writes=0;
 await page.route('**/api/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/profile'&&request.method()==='PATCH'){
   writes++;savedName=request.postDataJSON().name;
   return route.fulfill({json:{ok:true,profile:{name:savedName,instagram:''}}});
  }
  const data={
   '/api/me':{user:{id:900,role:'admin',name:savedName},features:{}},
   '/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},
   '/api/content':{},'/api/media':{assets:{}},
   '/api/admin/overview':{counts:{users:0,pending_orders:0,paid_mentorships:0},users:[],orders:[],mentorships:[],courses:[],lessons:[]},
   '/api/payments/config':{enabled:false,currency:'UAH'},
   '/api/admin/payments/readiness':{checks:{}}
  };
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Unavailable in isolated UI fixture'}});
 });
 await page.goto('/#/admin/system');
 const chooseSettings=async key=>{
  const toggle=page.locator('.studio-mobile-nav-toggle');
  if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  const family=page.locator('.studio-settings-family');
  if(!await family.getAttribute('open')&&await family.getAttribute('open')!== '')await family.locator('summary').click();
  await page.locator('[data-settings-tab='+key+']').click();
 };
 const shell=page.locator('.studio-settings-shell'),form=shell.locator('#studioGeneralForm');
 await expect(shell).toBeVisible();
 await expect(page.locator('.studio-settings-family [data-settings-tab]')).toHaveCount(6);
 await expect(page.locator('.studio-settings-family [data-settings-tab] svg')).toHaveCount(6);
 await expect(form).toBeVisible();
 const save=form.locator('[type=submit]');
 await expect(save).toBeDisabled();
 await form.locator('[name=name]').fill('Updated owner');
 await expect(save).toBeEnabled();
 await save.click();
 await expect.poll(()=>writes).toBe(1);
 await expect(form.locator('[name=name]')).toHaveValue('Updated owner');
 await expect(save).toBeDisabled();
 await expect(page.locator('.studio-owner strong')).toHaveText('Updated owner');
 await form.locator('[name=name]').fill('Discard me');
 await chooseSettings('security');
 await expect(page.locator('.ui-confirm-dialog')).toBeVisible();
 await page.locator('.ui-confirm-dialog button[value=cancel]').click();
 await expect(form).toBeVisible();
 await expect(form.locator('[name=name]')).toHaveValue('Discard me');
 await chooseSettings('security');
 await page.locator('.ui-confirm-dialog button[value=confirm]').click();
 await expect(shell.locator('[data-settings-panel=security]')).toBeVisible();
 await chooseSettings('general');
 await expect(form.locator('[name=name]')).toHaveValue('Updated owner');
 expect(writes).toBe(1);
 await chooseSettings('payments');
 await expect(shell.locator('[data-settings-panel=payments]')).toContainText('USD');
 await expect(shell.locator('[data-settings-panel=payments]')).not.toContainText('UAH');
 await expect(shell.locator('[data-settings-panel=general]')).toBeHidden();
 await chooseSettings('general');
 for(const width of [320,375,390,430,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  const dimensions=await shell.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
  expect(dimensions.scroll,'Settings at '+width).toBeLessThanOrEqual(dimensions.width+2);
 }
 await page.screenshot({path:info.outputPath('student-visual-settings-desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:info.outputPath('student-visual-settings-mobile.png'),fullPage:true});
});

test('Mobile Studio menu is a disclosure and closes on successful navigation',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  const data={'/api/me':{user:{id:900,role:'admin',name:'Owner'},features:{}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}},'/api/admin/overview':{counts:{users:0,pending_orders:0,paid_mentorships:0},users:[],orders:[],mentorships:[],courses:[],lessons:[]},'/api/payments/config':{enabled:false,currency:'USD'}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/admin/system');
 const toggle=page.locator('.studio-mobile-nav-toggle'),nav=page.locator('#studioMobileNavigation');
 await expect(toggle).toBeVisible();await expect(nav).toBeHidden();
 const before=await page.locator('#studio-system').boundingBox();
 await toggle.click();await expect(toggle).toHaveAttribute('aria-expanded','true');await expect(nav).toBeVisible();
 await expect(nav).toHaveAttribute('aria-modal','true');await expect(page.locator('.studio-nav-backdrop')).toBeVisible();
 const after=await page.locator('#studio-system').boundingBox();expect(Math.abs(after.y-before.y)).toBeLessThanOrEqual(1);
 expect(await nav.evaluate(el=>getComputedStyle(el).position)).toBe('fixed');
 await page.goBack();await expect(nav).toBeHidden();
 await toggle.click();await expect(nav).toBeVisible();
 await page.keyboard.press('Escape');await expect(nav).toBeHidden();await expect(toggle).toBeFocused();
 await toggle.click();await page.locator('[data-studio-tab=overview]').click();await expect(nav).toBeHidden();
 await expect(page.locator('#studio-overview')).toBeVisible();
 await expect(page.locator('.studio-breadcrumb')).toBeHidden();await expect(page.locator('.studio-profile-menu')).toBeVisible();
});
