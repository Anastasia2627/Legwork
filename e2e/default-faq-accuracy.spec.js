import {test,expect} from '@playwright/test';
for(const [ready,custom] of [[true,false],[false,false],[false,true]])test('Home FAQ reflects current ready demo and never overwrites owner FAQ: '+ready+'/'+custom,async({page})=>{
 const demo={id:24,course_id:1,title:'Fixture free class',free:true,price:0,duration:12,playback_ready:ready};
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const data={'/api/me':{user:null},'/api/courses':{courses:[{id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000}]},'/api/lessons':{lessons:[demo]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:custom?{'faq-home':{en:[['Can I try a class before buying?','Owner-edited fixture answer.']]}}:{}},'/api/media':{assets:{}}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/');
 const faq=page.locator('.funnel-faq'),free=faq.locator('details').filter({hasText:'Can I try a class before buying?'});
 await free.locator('summary').click();
 if(custom){await expect(free.locator('p')).toHaveText('Owner-edited fixture answer.');await expect(faq.locator('details')).toHaveCount(1)}
 else{
  await expect(free.locator('p')).toContainText(ready?'selected free class is available':'not currently listed as available');
  const cert=faq.locator('details').filter({hasText:'Will I receive a certificate?'});await cert.locator('summary').click();
  await expect(cert.locator('p')).toContainText('published lessons in your enrolled course');await expect(cert.locator('p')).toContainText('submitted, reviewed and approved');await expect(cert.locator('p')).toContainText('does not automatically qualify');
 }
});
