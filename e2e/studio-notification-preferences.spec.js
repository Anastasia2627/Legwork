import {test,expect} from '@playwright/test';

test('Owner notifications persist and filter the Studio bell without silencing operational alerts',async({page},info)=>{
 let preferences={orders:true,homework:true,mentorship:true},writes=0,failSave=false;
 const user={id:90,role:'admin',name:'Svitlana Yurchak'};
 const codes={orders_pending:2,homework_pending:3,homework_reviewed:0,mentorship_new:1,mentorship_paid:0,payment_review:0,payment_cases:0,privacy_requests:0,mail_failed:1};
 const groups={orders_pending:'orders',homework_pending:'homework',homework_reviewed:'homework',mentorship_new:'mentorship',mentorship_paid:'mentorship'};
 await page.route('**/api/**',async route=>{
  const r=route.request(),key=new URL(r.url()).pathname;
  if(key==='/api/admin/attention/preferences'){
   if(r.method()==='PUT'){
    if(failSave)return route.fulfill({status:500,json:{error:'Try again'}});
    writes++;preferences=r.postDataJSON();
   }
   return route.fulfill({json:{preferences}});
  }
  const data={
   '/api/me':{user,features:{}},'/api/admin/overview':{counts:{users:0,pending_orders:0,paid_mentorships:0},users:[],orders:[],mentorships:[],courses:[],lessons:[]},
   '/api/admin/attention':{checked_at:new Date().toISOString(),items:Object.entries(codes).map(([code,count])=>({code,count,enabled:preferences[groups[code]]!==false}))},
   '/api/payments/config':{enabled:false},'/api/admin/email-outbox':{enabled:true,registration_open:true,stats:[]},
   '/api/admin/deletion-requests':{requests:[]},'/api/admin/mfa/status':{enabled:false},
   '/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}}
  };
  return Object.hasOwn(data,key)?route.fulfill({json:data[key]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/admin/system');
 const shell=page.locator('#studio-system .studio-settings-shell');
 await expect(shell.locator('.studio-owner-hero')).toContainText(user.name);
 const opts=shell.locator('#studioAttentionPreferences');
 const orders=opts.getByRole('switch',{name:'Purchase requests'}),submit=opts.getByRole('button',{name:'Save notifications'});
 await expect(orders).toBeChecked();
 await expect(submit).toBeDisabled();
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  const positions=await shell.evaluate(el=>{
   const profile=el.querySelector('.studio-owner-profile').getBoundingClientRect(),notifications=el.querySelector('.studio-owner-notifications').getBoundingClientRect(),security=el.querySelector('.studio-owner-security').getBoundingClientRect();
   return {overflow:el.scrollWidth>el.clientWidth+1,right:security.x>=notifications.right&&notifications.y>=profile.bottom,below:security.y>=notifications.bottom&&notifications.y>=profile.bottom};
  });
  expect(positions.overflow).toBe(false);
  expect(width>760?positions.right:positions.below).toBe(true);
  if(width===390||width===1440)await shell.screenshot({path:info.outputPath('owner-settings-'+width+'.png'),animations:'disabled'});
 }
 await page.setViewportSize({width:info.project.name.startsWith("mobile")?390:1440,height:900});
 await orders.focus();
 await page.keyboard.press("Space");
 await expect(orders).not.toBeChecked();
 failSave=true;await submit.click();
 await expect(opts.locator('[data-preference-status]')).toContainText('Could not save');
 await expect(orders).not.toBeChecked();
 failSave=false;await submit.click();
 await expect(opts.locator('[data-preference-status]')).toHaveText('Notifications saved.');
 expect(writes).toBe(1);
 await expect(page.locator('.studio-attention-count')).toHaveText('3');
 await page.reload();
 await expect(orders).toBeEnabled();await expect(orders).not.toBeChecked();
 const bell=page.locator('.studio-attention-toggle'),route=page.url();
 await expect(page.locator('#studio-overview #studioAttention')).toHaveCount(0);
 await page.setViewportSize({width:320,height:640});
 await bell.click();
 const popup=page.getByRole('dialog',{name:'Notifications'});
 await expect(popup).toBeVisible();
 await expect(page).toHaveURL(route);
 await expect(bell).toHaveAttribute('aria-expanded','true');
 await expect(popup.getByRole('button',{name:'Close'})).toBeFocused();
 await expect(popup.locator('[data-attention-code=homework_pending]')).toBeVisible();
 await expect(popup.locator('[data-attention-code=mentorship_new]')).toBeVisible();
 await expect(popup.locator('[data-attention-code=mail_failed]')).toBeVisible();
 await expect(popup.locator('[data-attention-code=orders_pending]')).toHaveCount(0);
 const box=await popup.boundingBox();
 expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(320);
 expect(box.y).toBeGreaterThanOrEqual(0);expect(box.y+box.height).toBeLessThanOrEqual(640);
 await page.keyboard.press('Escape');
 await expect(popup).toBeHidden();
 await expect(bell).toHaveAttribute('aria-expanded','false');
 await expect(bell).toBeFocused();
 await bell.click();
 await popup.getByRole('button',{name:'Close'}).click();
 await expect(popup).toBeHidden();
 await expect(page).toHaveURL(route);
 await expect(shell.locator('#studioAttentionPreferences')).toBeVisible();
});
