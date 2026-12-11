import {test,expect} from '@playwright/test';

const student = {user_id:31,course_id:2,student_name:'Longfirstnamewithnospaces Learner',course_title:'Legwork Lab · Training and choreography',eligible:true,completed:5,submitted:5,approved:5,total:5};
const cert = {user_id:32,course_id:2,student_name:'Test graduate',course_title:student.course_title,issued_at:'2026-11-29',serial:'00112233-4455-6677-8899-aabbccddeeff'};
async function fixture(page,{empty=false}={}){
 await page.route('**/api/**', async route=>{
  const path=new URL(route.request().url()).pathname;
  const data={
   '/api/me':{user:{id:900,role:'admin',name:'Owner'},features:{}},
   '/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}},
   '/api/admin/overview':{counts:{users:0,pending_orders:0,paid_mentorships:0},users:[],orders:[],mentorships:[],courses:[],lessons:[]},
   '/api/admin/certificates':{courses:empty?[]:[student],issued:empty?[]:[cert],metrics:{issued:empty?0:1,ready:empty?0:1,revoked:0}},
   '/api/admin/certificates/requirements/31/2':{status:student,requirements:[{title:'Practice',completed:true,submitted:true,approved:true}]},
   '/api/email/config':{registration_open:true,enabled:true,verification_required:true},'/api/mentorship/offers':{offers:[]},
   '/api/payments/config':{enabled:false,currency:'USD'},
  };
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Unavailable in isolated fixture'}});
 });
}

test('Studio certificate records fit mobile widths and retain a desktop table', async ({page},info)=>{
 await fixture(page);
 await page.goto('/#/admin/certificates');
 const workspace=page.locator('#studioCertificates');
 await expect(workspace.getByRole('table')).toBeVisible();
 for(const width of [320,360,390,430,768,1024,1440]){
  await page.setViewportSize({width,height:850});
  const table=workspace.getByRole('table');
  const row=table.getByRole('row').filter({hasText:cert.student_name});
  await expect(row).toContainText('Issued');
  await expect(row).toContainText('2026-11-29');
  const fits=await row.evaluate(el=>{
   const wrap=el.closest('.certificate-table-wrap');
   const box=wrap.getBoundingClientRect();
   return wrap.scrollWidth<=wrap.clientWidth+1&&[...el.cells].every(cell=>{
    const r=cell.getBoundingClientRect();return r.left>=box.left-1&&r.right<=box.right+1;
   });
  });
  expect(fits,'all certificate fields inside the viewport at '+width).toBe(true);
  if(width===320){await expect(row.getByText('Issued on',{exact:true})).toBeVisible();await page.screenshot({path:info.outputPath('studio-certificates-320.png'),fullPage:true,animations:'disabled'});}
  if(width===1440){await expect(row.getByText('Issued on',{exact:true})).toBeHidden();await expect(table.getByRole('columnheader',{name:'Issued on'})).toBeVisible();}
 }
 await page.setViewportSize({width:320,height:740});
 await workspace.getByRole('button',{name:'Ready to issue',exact:true}).click();
 await expect(workspace.locator('tbody tr')).toHaveCount(1);
 await workspace.getByRole('button',{name:student.student_name}).click();
 const drawer=workspace.getByRole('dialog');
 await expect(drawer.getByRole('button',{name:'Issue certificate',exact:true})).toBeVisible();
 await drawer.getByRole('button',{name:'Close',exact:true}).click();
 await expect(drawer).toBeHidden();
});

test('Studio certificate list distinguishes no records from filters without a match', async ({page})=>{
 await fixture(page);
 await page.goto('/#/admin/certificates');
 const workspace=page.locator('#studioCertificates');
 await workspace.getByRole('searchbox',{name:'Search students'}).fill('does not exist');
 await expect(workspace.getByText('No certificates match these filters.')).toBeVisible();
 await expect(workspace.getByRole('table')).toBeHidden();
 await workspace.getByRole('searchbox',{name:'Search students'}).clear();
 await expect(workspace.getByRole('table')).toBeVisible();
});

test('Studio certificate empty state is not a horizontally scrollable table', async ({page})=>{
 await fixture(page,{empty:true});
 await page.setViewportSize({width:320,height:740});
 await page.goto('/#/admin/certificates');
 const workspace=page.locator('#studioCertificates');
 await expect(workspace.getByText('No Guru students or issued certificates yet.')).toBeVisible();
 await expect(workspace.getByRole('table')).toBeHidden();
});
