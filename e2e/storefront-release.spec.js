import {test,expect} from '@playwright/test';

test('Public pages fit narrow and wide displays and remain usable after reconnect',async({page,context})=>{
 test.setTimeout(60000);
 const errors=[];
 page.on('pageerror',error=>errors.push(error.name));
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 await page.goto('/#/');
 for(const route of ['/', '/shop','/course','/mentorship','/about','/login']){
  await page.goto('/#'+route);
  await expect(page.locator('#app h1').first()).toBeVisible();
  for(const width of [320,390,768,1280,1920]){
   await page.setViewportSize({width,height:870});
   await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),
    {message:route+' at '+width+' px'}).toBeLessThanOrEqual(1);
  }
 }
 const email=page.locator('#authForm [name=email]');
 await email.fill('offline@example.test');
 try{
  await context.setOffline(true);
  await expect(page.locator('#connectionStatus')).toBeVisible();
 }finally{
  await context.setOffline(false);
 }
 await expect(page.locator('#connectionStatus')).toBeHidden();
 await expect(email).toHaveValue('offline@example.test');
 expect(errors).toEqual([]);
});
