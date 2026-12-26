import {test,expect} from '@playwright/test';
const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:36000,guru_feedback_days:30};
const demo={id:24,course_id:1,title:'Lesson 8 · Fixture technique (Free Demo)',free:true,price:0,playback_ready:true,duration:11};
async function contrast(locator){
 return locator.evaluateAll(nodes=>{
  const rgba=value=>value.match(/[\d.]+/g).map(Number);
  const lum=rgb=>rgb.slice(0,3).map(v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
  return nodes.map(el=>{
   const foreground=rgba(getComputedStyle(el).color);
   let surface=el,background=null;
   while(surface){const candidate=rgba(getComputedStyle(surface).backgroundColor);if((candidate[3]??1)===1){background=candidate.slice(0,3);break}surface=surface.parentElement}
   if(!background)return null;
   const a=lum(foreground),b=lum(background);
   return {text:el.textContent,foreground,background,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
  });
 });
}
for(const lang of ['en','es'])test('Public navigation labels and course access note satisfy normal text contrast / '+lang,async({page})=>{
 await page.addInitScript(l=>localStorage.setItem('legwork_lang',l),lang);
 const writes=[];
 await page.route('**/api/**',r=>{
  const req=r.request(),path=new URL(req.url()).pathname;
  if(req.method()!=='GET'){writes.push(path);return r.fulfill({status:403,json:{error:'Read-only contrast fixture'}})}
  const data={'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[demo]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  return r.fulfill({json:data[path]||{}});
 });
 for(const path of ['/#/shop','/#/course']){
  await page.goto(path);await expect(page.locator('html')).toHaveAttribute('lang',lang);
  const footer=page.locator('.site-footer'),links=footer.locator('.footer-links>a'),label=footer.locator('.footer-signup form>label:not(.footer-consent)');
  await expect(links).toHaveCount(5);await expect(label).toBeVisible();
  await expect(label).toHaveText(lang==='es'?'Correo electrónico':'Email address');
  if(path.endsWith('/course'))await expect(page.locator('.lab-landing .course-pricing-note')).toBeVisible();
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});
   const values=[...await contrast(links),...await contrast(label),...(path.endsWith('/course')?await contrast(page.locator('.lab-landing .course-pricing-note')):[])];
   expect(values).toHaveLength(path.endsWith('/course')?7:6);
   for(const result of values){
    expect(result).not.toBeNull();expect(result.foreground[3]??1).toBe(1);
    expect(result.foreground.slice(0,3)).toEqual([32,33,36]);
    expect(result.ratio,result.text+' at '+width).toBeGreaterThanOrEqual(4.5);
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   await links.first().hover();await expect(links.first()).toHaveCSS('color','rgb(32, 33, 36)');
   await links.first().focus();await page.keyboard.press('Tab');await expect(links.nth(1)).toBeFocused();await expect(links.nth(1)).toHaveCSS('outline-style','solid');
   if(path.endsWith('/course')){
    const featured=page.locator('.lab-landing .price-card.featured');
    await expect(featured).toHaveCSS('background-color','rgb(32, 33, 36)');
    await expect(featured.locator('.btn')).toHaveCSS('background-color','rgb(207, 0, 60)');
   }
  }
 }
 expect(writes).toEqual([]);
});
