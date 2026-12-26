import {test,expect} from '@playwright/test';
const serial='12345678-1234-4234-8234-1234567890ab';
const record={serial,student_name:'Synthetic Student',course_title:'Synthetic Course',issued_at:'2026-12-25T14:30:45.123Z',tier:'guru',valid:true};
const texts={en:['Verified certificate','Certificate revoked','Verification unavailable','Certificate not found'],es:['Certificado verificado','Certificado revocado','Verificación no disponible','Certificado no encontrado'],uk:['Сертифікат підтверджено','Сертифікат відкликано','Перевірка недоступна','Сертифікат не знайдено']};
for(const lang of ['en','es','uk']){
 test('public certificate verdict depends on the complete matching record / '+lang,async({page})=>{
  const requests=[];let next,status=200;
  await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
  await page.route('**/api/**',r=>{
   const path=new URL(r.request().url()).pathname;
   if(path.startsWith('/api/certificates/')){
    requests.push([r.request().method(),path]);return r.fulfill({status,json:next});
   }
   const data={'/api/me':{user:null},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
   return r.fulfill(Object.hasOwn(data,path)?{json:data[path]}:{status:503,json:{error:'Outside isolated fixture'}});
  });
  const samples=[[{},2],[{...record,valid:'false'},2],[{...record,serial:'22345678-1234-4234-8234-1234567890ab'},2],[{...record,student_name:'  '},2],[{...record,course_title:null},2],[{...record,issued_at:'2027-02-29'},2],[{...record,issued_at:'not a date'},2],[{...record},0],[{...record,valid:false},1],[{error:'Not found'},3,404],[{error:'Down'},2,503]];
  for(const [body,index,http=200] of samples){
   next=body;status=http;const before=requests.length;
   if(!before)await page.goto('/#/verify-certificate/'+serial);else await page.reload();
   const view=page.locator('.certificate-verification-page');
   await expect(view.locator('h1')).toHaveText(texts[lang][index],{timeout:3500});
   expect(requests.length).toBe(before+1);
   if(index===0||index===1){await expect(view.locator('dl')).toContainText('Synthetic Student');await expect(view.locator('dl')).toContainText('2026-12-25')}
   else{await expect(view.locator('dl,.certificate-state')).toHaveCount(0);await expect(view).not.toContainText('Synthetic Student')}
  }
  expect(requests.every(([method,path])=>method==='GET'&&path==='/api/certificates/verify/'+serial)).toBe(true);
 });
}
