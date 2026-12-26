import {test,expect} from '@playwright/test';

const requested=[{package:'Basic',published:false,price_usd_cents:null,turnaround_business_days:null},{package:'Deep',published:false,price_usd_cents:null,turnaround_business_days:null}];
const configured=[{package:'Basic',published:true,price_usd_cents:2535,turnaround_business_days:7},{package:'Deep',published:true,price_usd_cents:4800,turnaround_business_days:10}];
const strings={
 en:{onRequest:'On request',requestTerms:'Price and turnaround confirmed by the school',submit:'What to submit',receive:'What you will receive',basicSubmit:'One video link',deepSubmit:'One video link and expanded questionnaire',basicReceive:'Personal written feedback',deepReceive:'Detailed personal analysis',deepPriorities:'Priorities for your next practices',days:n=>n+' business days after payment'},
 es:{onRequest:'A consultar',requestTerms:'Precio y plazo por confirmar',submit:'Qué debes enviar',receive:'Qué recibirás',basicSubmit:'Un enlace de vídeo',deepSubmit:'Un enlace y cuestionario ampliado',basicReceive:'Comentarios escritos personales',deepReceive:'Análisis personal detallado',deepPriorities:'Prioridades para tus prácticas',days:n=>n+' días hábiles tras el pago'},
 uk:{onRequest:'За запитом',requestTerms:'Ціну й термін підтвердить школа',submit:'Що потрібно надіслати',receive:'Що ти отримаєш',basicSubmit:'Одне відеопосилання',deepSubmit:'Відеопосилання та розширена анкета',basicReceive:'Персональний письмовий відгук',deepReceive:'Детальний персональний аналіз',deepPriorities:'Пріоритети для наступних тренувань',days:n=>n+' робочих днів після оплати'}
};
async function fixture(page,lang='en',initial=requested){
 const f={offers:initial,writes:[],reads:0};
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('https://**',route=>route.abort());
 await page.route('**/api/**',route=>{
  const p=new URL(route.request().url()).pathname;if(route.request().method()!=='GET')f.writes.push(p);
  if(p==='/api/mentorship/offers'){f.reads++;return f.offers===null?route.fulfill({status:503,json:{error:'Fixture unavailable'}}):route.fulfill({json:{offers:f.offers}})}
  const data={'/api/me':{user:null},'/api/courses':{courses:[]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/email/config':{registration_open:true,enabled:true,verification_required:true}};
  return Object.hasOwn(data,p)?route.fulfill({json:data[p]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });return f;
}
const comparison=page=>page.locator('#request .mentor-public-plans');
const plan=(page,pack)=>comparison(page).locator('.mentor-public-plan').filter({has:page.getByRole('heading',{name:pack,exact:true})});
async function geometry(page,width){
 await page.setViewportSize({width,height:880});
 const result=await comparison(page).evaluate(root=>{
  const basic=root.querySelector('.mentor-public-plan:not(.is-featured)'),deep=root.querySelector('.mentor-public-plan.is-featured'),r=e=>e.getBoundingClientRect();
  const sections=['submit','receive'].map(key=>Math.abs(r(basic.querySelector('[data-mentor-attribute="'+key+'"]')).top-r(deep.querySelector('[data-mentor-attribute="'+key+'"]')).top));
  const headRows=['h3','.mentor-plan-price','p'].map(selector=>Math.abs(r(basic.querySelector('.mentor-public-plan-head '+selector)).top-r(deep.querySelector('.mentor-public-plan-head '+selector)).top));
  const a=r(basic.querySelector('.btn')),b=r(deep.querySelector('.btn')),shared=root.querySelector('#mentor-shared-terms');
  const heading=getComputedStyle(basic.querySelector('h3')),deepStyle=getComputedStyle(deep);
  return {sideBySide:r(basic).right<r(deep).left,sections,headRows,ctaTop:Math.abs(a.top-b.top),ctaHeight:Math.min(a.height,b.height),overflow:document.documentElement.scrollWidth>innerWidth+1,heading:parseFloat(heading.fontSize),outerBorder:parseFloat(deepStyle.borderTopWidth),shared:shared?{width:r(shared).width,grid:r(root).width}:null};
 });
 expect(result.sideBySide).toBe(true);expect(result.sections.every(n=>n<=1)).toBe(true);expect(result.headRows.every(n=>n<=1)).toBe(true);expect(result.ctaTop).toBeLessThanOrEqual(1);expect(result.ctaHeight).toBeGreaterThanOrEqual(48);expect(result.overflow).toBe(false);expect(result.heading).toBeGreaterThanOrEqual(24);expect(result.heading).toBeLessThanOrEqual(34);expect(result.outerBorder).toBe(0);if(result.shared)expect(Math.abs(result.shared.width-result.shared.grid)).toBeLessThanOrEqual(1);
}
for(const lang of ['en','es','uk'])test('Editorial comparison aligns both plans and actual terms across every width: '+lang,async({page})=>{
 const f=await fixture(page,lang),w=strings[lang];await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/#/mentorship');
 const basic=plan(page,'Basic'),deep=plan(page,'Deep'),shared=page.locator('#mentor-shared-terms');
 await expect(comparison(page).locator('.mentor-public-plan')).toHaveCount(2);
 await expect(basic.locator('.mentor-plan-price')).toHaveText(w.onRequest);await expect(deep.locator('.mentor-plan-price')).toHaveText(w.onRequest);
 await expect(shared).toHaveText(w.requestTerms);await expect(comparison(page).locator('.mentor-public-shared-terms')).toHaveCount(1);
 await expect(basic.getByRole('region',{name:'Basic · '+w.submit})).toContainText(w.basicSubmit);await expect(deep.getByRole('region',{name:'Deep · '+w.submit})).toContainText(w.deepSubmit);
 await expect(basic.getByRole('region',{name:'Basic · '+w.receive})).toContainText(w.basicReceive);await expect(deep.getByRole('region',{name:'Deep · '+w.receive})).toContainText(w.deepReceive);await expect(deep).toContainText(w.deepPriorities);
 await expect(basic.locator('[data-mentor-entry=Basic]')).toHaveAttribute('href','#/account?tab=reviews&package=Basic');await expect(deep.locator('[data-mentor-entry=Deep]')).toHaveAttribute('href','#/account?tab=reviews&package=Deep');await expect(basic.locator('[data-mentor-entry=Basic]')).toHaveAccessibleDescription(w.requestTerms);await expect(deep.locator('[data-mentor-entry=Deep]')).toHaveAccessibleDescription(w.requestTerms);
 await expect(page.locator('.mentor-public-steps>div')).toHaveCount(4);
 for(const width of [320,360,390,768,1024,1440])await geometry(page,width);
 f.offers=configured;await page.reload();await expect(shared).toHaveCount(0);
 await expect(basic.locator('.mentor-plan-price')).toHaveText('$25.35');await expect(deep.locator('.mentor-plan-price')).toHaveText('$48');await expect(basic.locator('.mentor-plan-terms')).toHaveText(w.days(7));await expect(deep.locator('.mentor-plan-terms')).toHaveText(w.days(10));
 await expect(basic.locator('[data-mentor-entry=Basic]')).toHaveAccessibleDescription(w.days(7));await expect(deep.locator('[data-mentor-entry=Deep]')).toHaveAccessibleDescription(w.days(10));
 for(const width of [320,360,390,768,1024,1440])await geometry(page,width);
 await basic.locator('[data-mentor-entry=Basic]').focus();await page.keyboard.press('Tab');await expect(deep.locator('[data-mentor-entry=Deep]')).toBeFocused();
 await deep.locator('[data-mentor-entry=Deep]').press('Enter');await expect(page).toHaveURL(/#\/register$/);await expect(page.locator('#authForm')).toBeVisible();
 expect(f.writes).toEqual([]);
});
test('Mixed, malformed and unavailable offers never display fabricated prices or turnaround terms',async({page})=>{
 const f=await fixture(page,'en',[requested[0],configured[1]]);await page.goto('/#/mentorship');const basic=plan(page,'Basic'),deep=plan(page,'Deep'),shared=page.locator('#mentor-shared-terms');
 await expect(basic.locator('.mentor-plan-price')).toHaveText('On request');await expect(basic.locator('.mentor-plan-terms')).toHaveText(strings.en.requestTerms);await expect(deep.locator('.mentor-plan-price')).toHaveText('$48');await expect(deep.locator('.mentor-plan-terms')).toHaveText(strings.en.days(10));await expect(shared).toHaveCount(0);
 await geometry(page,320);await geometry(page,1440);
 f.offers=[{package:'Basic',published:true,price_usd_cents:null,turnaround_business_days:7},{package:'Deep',published:true,price_usd_cents:4800,turnaround_business_days:'10'}];await page.reload();await expect(basic.locator('.mentor-plan-price')).toHaveText('On request');await expect(deep.locator('.mentor-plan-price')).toHaveText('On request');await expect(shared).toHaveCount(0);await expect(comparison(page)).not.toContainText('$0');await expect(comparison(page)).not.toContainText('$48');await expect(comparison(page)).not.toContainText('null');await expect(comparison(page)).not.toContainText('undefined');await expect(deep.locator('[data-mentor-entry=Deep]')).toBeVisible();
 f.offers=[null,configured[1]];await page.reload();await expect(basic.locator('.mentor-plan-price')).toHaveText('On request');await expect(deep.locator('.mentor-plan-price')).toHaveText('$48');await expect(deep.locator('.mentor-plan-terms')).toHaveText(strings.en.days(10));await expect(shared).toHaveCount(0);
 f.offers=null;await page.reload();await expect(basic.locator('.mentor-plan-price')).toHaveText('On request');await expect(deep.locator('.mentor-plan-price')).toHaveText('On request');await expect(basic.locator('[data-mentor-entry=Basic]')).toHaveAttribute('href','#/account?tab=reviews&package=Basic');expect(f.writes).toEqual([]);
});
