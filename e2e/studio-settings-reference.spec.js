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
 await page.locator('[data-settings-tab=security]').click();
 await expect(page.locator('.ui-confirm-dialog')).toBeVisible();
 await page.locator('.ui-confirm-dialog button[value=cancel]').click();
 await expect(form).toBeVisible();
 await expect(form.locator('[name=name]')).toHaveValue('Discard me');
 await page.locator('[data-settings-tab=security]').click();
 await page.locator('.ui-confirm-dialog button[value=confirm]').click();
 await expect(shell.locator('[data-settings-panel=security]')).toBeVisible();
 await page.locator('[data-settings-tab=general]').click();
 await expect(form.locator('[name=name]')).toHaveValue('Updated owner');
 expect(writes).toBe(1);
 await page.locator('[data-settings-tab=payments]').click();
 await expect(shell.locator('[data-settings-panel=payments]')).toContainText('USD');
 await expect(shell.locator('[data-settings-panel=payments]')).not.toContainText('UAH');
 await expect(shell.locator('[data-settings-panel=general]')).toBeHidden();
 await page.locator('[data-settings-tab=general]').click();
 for(const width of [320,375,390,430,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  const dimensions=await shell.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
  expect(dimensions.scroll,'Settings at '+width).toBeLessThanOrEqual(dimensions.width+2);
 }
 await page.screenshot({path:info.outputPath('student-visual-settings-desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:info.outputPath('student-visual-settings-mobile.png'),fullPage:true});
});
