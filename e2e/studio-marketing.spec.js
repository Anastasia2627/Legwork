import {test,expect} from '@playwright/test';
test('waitlist keeps consent management available without campaign actions',async({page})=>{
 await page.goto('/');
 await page.evaluate(async()=>{
  const {loadStudioStyles}=await import('/studio-styles.js');
  await loadStudioStyles();
  const {studioMarketing}=await import('/admin-marketing.js');
  const root=document.createElement('div');root.id='waitlist-fixture';document.body.replaceChildren(root);
  const rows=[{email:'book@example.test',name:null,purpose:'book',consent_at:'2026-12-08 10:00:00',status:'active',unsubscribed_at:null}];
  await studioMarketing({root,state:{lang:'en'},esc:s=>String(s??''),t:en=>en,notice:()=>{},askConfirmation:()=>true,api:async(path,method,data)=>{
   if(method==='POST'){rows[0].status='withdrawn';rows[0].unsubscribed_at='2026-12-08 11:00:00';return {ok:true}}
   return {rows,total:1,has_more:false,metrics:{total:1,active:rows[0].status==='active'?1:0,withdrawn:rows[0].status==='withdrawn'?1:0,suppressed:0,notified:null,converted:null}};
  }}).waitlist();
 });
 const view=page.locator('#waitlist-fixture');
 await expect(view.getByText('book@example.test')).toBeVisible();
 await expect(view.getByRole('button',{name:'Notify'})).toHaveCount(0);
 await view.locator('.studio-commerce-menu summary').click();
 await view.getByRole('button',{name:'Withdraw consent'}).click();
 await expect(view.getByRole('cell',{name:'Withdrawn Consent withdrawn',exact:true})).toBeVisible();
 await expect(view.getByRole('button',{name:'Withdraw consent'})).toHaveCount(0);
});
