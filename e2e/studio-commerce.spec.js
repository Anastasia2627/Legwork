import {test,expect} from '@playwright/test';
test('financial drawer preserves the directory context and exact order amounts',async({page})=>{
 await page.goto('/');
 await page.evaluate(async()=>{
  const {loadStudioStyles}=await import('/studio-styles.js');
  await loadStudioStyles();
  const {studioCommerce}=await import('/admin-commerce.js');
  const root=document.createElement('div');root.id='commerce-test';document.body.replaceChildren(root);
  const row={id:7,name:'Fixture buyer',email:'buyer@example.test',title:'Fixture course',kind:'course',item_id:1,amount:12000,original_amount:15000,discount:3000,status:'pending',created_at:'2026-12-08 10:00:00'};
  await studioCommerce({root,state:{lang:'en'},esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),t:en=>en,notice:()=>{},askConfirmation:()=>false,api:async(path)=>{
   if(path.includes('/orders?'))return {rows:[row],total:1,has_more:false,metrics:{total:1,paid:0,pending:1,cancelled:0}};
   return {order:row,payments:[],history:[{kind:'order_created',date:row.created_at}],can_approve:true};
  }}).orders();
 });
 const view=page.locator('#commerce-test');
 await view.getByRole('button',{name:'#7',exact:true}).click();
 const dialog=view.getByRole('dialog');
 await expect(dialog).toBeVisible();
 await expect(dialog.getByText('$120.00',{exact:true})).toBeVisible();
 await expect(dialog.getByText('$30.00',{exact:true})).toBeVisible();
 await dialog.locator('summary').filter({hasText:'Payment details'}).click();
 await expect(dialog.getByText('No online transaction recorded')).toBeVisible();
 await dialog.getByRole('button',{name:'History',exact:true}).click();
 await expect(dialog.getByText('Order created')).toBeVisible();
 await dialog.getByRole('button',{name:'Close'}).click();
 await expect(dialog).toBeHidden();
 await expect(view.getByRole('button',{name:'#7',exact:true})).toBeFocused();
});
test('promo creation keeps form values after failure and sends optional settings',async({page})=>{
 await page.goto('/');
 await page.evaluate(async()=>{
  const {loadStudioStyles}=await import('/studio-styles.js');
  await loadStudioStyles();
  const {studioCommerce}=await import('/admin-commerce.js');
  const root=document.createElement('div');root.id='promo-test';document.body.replaceChildren(root);
  let calls=0;
  await studioCommerce({root,state:{lang:'en',courses:[{id:1,title:'Fixture course'}],lessons:[],bundles:[]},esc:s=>String(s??''),t:en=>en,notice:()=>{},askConfirmation:()=>true,api:async(path,method,data)=>{
   if(method==='POST'){root.dataset.submitted=JSON.stringify(data);if(++calls===1)throw Error('Fixture duplicate');return {id:1}}
   return {promos:[],total:0,has_more:false,metrics:{total:0,active:0,redemptions:0,generated_sales:0}};
  }}).promos();
 });
 const view=page.locator('#promo-test');
 await view.getByRole('button',{name:'Create code',exact:true}).click();
 const dialog=view.getByRole('dialog');
 await dialog.locator('[name=code]').fill('FIXTURE10');
 await dialog.getByText('Additional settings',{exact:true}).click();
 await dialog.locator('[name=limited]').uncheck();
 await dialog.locator('[name=has_expiry]').uncheck();
 await dialog.getByRole('button',{name:'Create draft'}).click();
 await expect(dialog.getByText('Fixture duplicate')).toBeVisible();
 await expect(dialog.locator('[name=code]')).toHaveValue('FIXTURE10');
 await dialog.getByRole('button',{name:'Create draft'}).click();
 await expect(dialog).toHaveCount(0);
 const submitted=JSON.parse(await view.getAttribute('data-submitted'));
 expect(submitted).toMatchObject({code:'FIXTURE10',max_uses:0,expires_at:0,per_user:1});
});
