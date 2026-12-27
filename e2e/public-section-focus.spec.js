import {test,expect} from '@playwright/test';

const lab={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Improve your legwork without exhausting stretching.',price:16000,guru_price:36000};
const course={id:99,slug:'wave-lab',title:'Wave Lab',description:'A distinct wave program.',price:15000,guru_price:30000};
const demo={id:100,course_id:99,title:'Wave preview',free:1,price:0,playback_ready:true,duration:11,kind:'Element',level:'Beginner',equipment:'Pole'};
const portrait='<svg xmlns="http://www.w3.org/2000/svg" width="683" height="1024"><rect width="683" height="1024" fill="#f0f3f5"/></svg>';
async function fixture(page,lang){
 const writes=[];
 await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),lang);
 await page.route('https://**',r=>r.abort());
 await page.route('**/fixture-portrait.svg',r=>r.fulfill({contentType:'image/svg+xml',body:portrait}));
 await page.route('**/api/**',r=>{
  const path=new URL(r.request().url()).pathname;
  if(r.request().method()!=='GET')writes.push(path);
  const data={'/api/me':{user:null},'/api/courses':{courses:[lab,course]},'/api/lessons':{lessons:[demo]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{mentorship_portrait:{type:'image',url:'/fixture-portrait.svg',alt:'Author portrait'}}},'/api/mentorship/offers':{offers:[]},'/api/email/config':{enabled:true,registration_open:true,verification_required:true}};
  return Object.hasOwn(data,path)?r.fulfill({json:data[path]}):r.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.emulateMedia({reducedMotion:'reduce'});
 return writes;
}
const targets=[
 {route:'course/wave-lab',id:'prices',hero:'.course-hero-actions a[href$="#prices"]',first:'#coursePromoCode'},
 {route:'mentorship',id:'request',hero:'.mentor-public-hero a[href$="#request"]',first:'[data-mentor-entry="Basic"]'}
];
const isInViewport=el=>{const {top,bottom}=el.getBoundingClientRect();return top>=-1&&bottom<=innerHeight+1};
for(const lang of ['en','es'])for(const target of targets)test('Section jump focuses its heading, preserves internal controls and continues forward: '+lang+' '+target.route,async({page})=>{
 const writes=await fixture(page,lang);
 const hero=page.locator(target.hero),heading=page.locator('#'+target.id+' h2'),first=page.locator(target.first);
 for(const width of [320,360,390,768,1024,1440]){
  await page.setViewportSize({width,height:844});
  await page.goto('/#/'+target.route);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await hero.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp('#/'+target.route+'#'+target.id+'$'));
  await expect(heading).toBeFocused();
  await expect.poll(()=>heading.evaluate(isInViewport)).toBe(true);
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await expect.poll(()=>first.evaluate(isInViewport)).toBe(true);
  // Repeating the same internal jump without moving focus outside the
  // target must preserve the user's existing field/plan focus.
  await hero.evaluate(el=>el.click());
  await expect(first).toBeFocused();
  // Re-activating the original CTA by keyboard is also supported at an
  // unchanged hash; the next Tab still advances inside the target.
  await hero.focus();
  await page.keyboard.press('Enter');
  await expect(heading).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 // The synthetic course exists only in the intercepted client catalog, so
 // the server cannot resolve its SEO slug. Its SPA deep link is real.
 const direct=['/#/'+target.route+'#'+target.id];
 if(target.route==='mentorship')direct.push((lang==='es'?'/es/':'/')+target.route+'#'+target.id);
 for(const path of direct){
  await page.goto(path);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(heading).toBeFocused();
  await expect.poll(()=>heading.evaluate(isInViewport)).toBe(true);
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
 }
 expect(writes).toEqual([]);
});

for(const lang of ['en','es'])test('Canonical Lab fragment keeps its existing forward focus: '+lang,async({page})=>{
 const writes=await fixture(page,lang);
 await page.goto((lang==='es'?'/es/':'/')+'course#prices');
 const heading=page.locator('#prices h2');
 await expect(page.locator('html')).toHaveAttribute('lang',lang);
 await expect(heading).toBeFocused();
 await expect.poll(()=>heading.evaluate(isInViewport)).toBe(true);
 await page.keyboard.press('Tab');
 await expect(page.locator('#prices [data-plan="self"]')).toBeFocused();
 expect(writes).toEqual([]);
});

for(const lang of ['en','es'])test('Mentorship teacher link keeps a full-size target and keyboard navigation: '+lang,async({page})=>{
 const writes=await fixture(page,lang);
 await page.goto('/#/mentorship');
 const link=page.locator('.mentor-public-teacher a');
 await expect(link).toHaveText(lang==='es'?'Sobre Svitlana':'About Svitlana');
 await expect(link).toHaveAttribute('href','#/about');
 for(const width of [320,360,390,768,1024,1440]){
  await page.setViewportSize({width,height:844});
  await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await link.focus();
  await expect(link).toBeFocused();
  await expect.poll(()=>link.evaluate(el=>{
   const r=el.getBoundingClientRect(),style=getComputedStyle(el);
   return {inside:r.left>=0&&r.right<=innerWidth+1,width:r.width>=44,height:r.height>=44,focus:style.outlineStyle!=='none'&&parseFloat(style.outlineWidth)>0,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
  })).toEqual({inside:true,width:true,height:true,focus:true,hit:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 await page.keyboard.press('Enter');
 await expect(page).toHaveURL(/#\/about$/);
 expect(writes).toEqual([]);
});
