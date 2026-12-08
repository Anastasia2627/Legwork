import {test,expect} from '@playwright/test';
test('Owner overview uses actual reporting payload, period, preferences, order drawer and responsive layout',async({page})=>{
 let requested=[];
 await page.route('**/api/**',r=>{
  const url=new URL(r.request().url()),path=url.pathname;
  if(path==='/api/admin/studio-overview'){
   requested.push([url.searchParams.get('start'),url.searchParams.get('end')]);
   const start=url.searchParams.get('start'),end=url.searchParams.get('end');
   return r.fulfill({json:{currency:'UAH',range:{start,end},current:{revenue:42000,students:24,orders:18,completion:72,active:8,courses:4,average:6500,mentorship:2},previous:{revenue:21000,orders:9},series:[{day:start,amount:42000},{day:end,amount:0}],products:[{kind:'course',item_id:1,title:'Legwork Lab',amount:42000,sales:2}],recent:[{id:42,kind:'course',item_id:1,title:'Legwork Lab',customer:'Fixture student',email:'student@example.test',amount:6500,status:'approved',created_at:end+' 12:00:00'}]}});
  }
  const data={'/api/me':{user:{id:900,role:'admin',name:'Sveta'}},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{},'/api/media':{assets:{}},'/api/admin/overview':{counts:{users:25,students:24},users:[],orders:[],mentorships:[],courses:[],lessons:[]},'/api/admin/attention':{checked_at:new Date().toISOString(),items:['payment_review','orders_pending','homework_pending','homework_reviewed','mentorship_paid','payment_cases','privacy_requests','mail_failed'].map(code=>({code,count:code==='orders_pending'?2:0}))}};
  return Object.hasOwn(data,path)?r.fulfill({json:data[path]}):r.fulfill({status:503,json:{error:'Unavailable in isolated fixture'}});
 });
 await page.goto('/#/admin/overview');
 const dash=page.locator('.studio-dashboard');
 await expect(dash.locator('h1')).toHaveText('Overview');
 await expect(dash.locator('[data-metric="students"] strong')).toHaveText('24');
 await expect(dash.locator('[data-metric="completion"] strong')).toHaveText('72%');
 await expect(dash.locator('[data-metric="revenue"] strong')).toContainText('420');
 await expect(dash.locator('[data-products]')).toContainText('Legwork Lab');
 await expect(dash.locator('[data-chart-point]').first()).toBeVisible();
 await expect(dash.locator('.studio-attention-row')).toHaveCount(1);
 await dash.locator('.dashboard-period').selectOption('7');
 await expect.poll(()=>requested.length).toBe(2);
 expect((Date.parse(requested.at(-1)[1])-Date.parse(requested.at(-1)[0]))/86400000).toBe(6);
 await dash.locator('.dashboard-config summary').click();
 await dash.locator('[data-metric-choice="active"]').check();
 await expect(dash.locator('[data-metric="active"] strong')).toHaveText('8');
 await dash.locator('[data-metric-choice="orders"]').uncheck();
 await expect(dash.locator('[data-metric="orders"]')).toHaveCount(0);
 await dash.locator('[data-move="active:-1"]').click();
 await expect(dash.locator('[data-metric]').nth(2)).toHaveAttribute('data-metric','active');
 await page.reload();await expect(dash.locator('[data-metric="active"] strong')).toHaveText('8');
 await expect(dash.locator('[data-metric="orders"]')).toHaveCount(0);
 await dash.locator('[data-open-order="42"]').click();
 await expect(dash.locator('dialog[open]')).toContainText('student@example.test');
 await page.keyboard.press('Escape');await expect(dash.locator('dialog[open]')).toHaveCount(0);
 for(const width of [390,768,1280,1440]){
  await page.setViewportSize({width,height:900});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
 }
 await dash.locator('[data-all-orders]').click();
 await expect(page).toHaveURL(/#\/admin\/business$/);
 await expect(page.locator('#studio-business')).toBeVisible();
});
test('Reporting endpoint is protected when unauthenticated',async({request})=>{
 const res=await request.get('/api/admin/studio-overview?start=2026-01-01&end=2026-01-02');expect(res.status()).toBe(401);
});
