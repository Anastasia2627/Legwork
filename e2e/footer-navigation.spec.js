import {test,expect} from '@playwright/test';

for(const lang of ['en','es'])test('Public footer keeps touch targets and real newsletter at every width / '+lang,async({page})=>{
 await page.addInitScript(l=>localStorage.setItem('legwork_lang',l),lang);
 const writes=[];
 await page.route('**/api/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(req.method()!=='GET'){writes.push(path);return route.fulfill({status:403,json:{error:'Read-only test'}})}
  const data={'/api/me':{user:null},'/api/courses':{courses:[{id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:36000}]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{privacy:{en:'Fixture policy',es:'Política de prueba'}}},'/api/media':{assets:{school_instagram:{type:'link',url:'https://example.invalid/studio'}}}};
  return route.fulfill({json:data[path]||{}});
 });
 for(const [path,signup] of [['/#/',false],['/#/shop',true]]){
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  const footer=page.locator('.site-footer'),nav=footer.locator('.footer-links'),links=nav.locator('a');
  await expect(links).toHaveCount(5);
  await expect(links.nth(1)).toHaveText('Legwork Lab');
  await expect(links.nth(1)).toHaveAttribute('href','#/course');
  await expect(footer.locator('#footerPublicLinks a')).toHaveCount(2);
  await expect(footer.locator('#footerPublicLinks a').first()).toHaveAttribute('href','https://example.invalid/studio');
  await expect(links.nth(2)).toHaveText(lang==='en'?'Video lessons':'Videoclases');
  await expect(links.nth(2)).toHaveAttribute('href','#/shop');
  await expect(footer.locator('#footerSubscribeForm'))[signup?'toBeVisible':'toBeHidden']();
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});
   await nav.scrollIntoViewIfNeeded();
   const boxes=await links.evaluateAll(nodes=>nodes.map(a=>{const r=a.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}));
   const optionalBoxes=await footer.locator('#footerPublicLinks a').evaluateAll(nodes=>nodes.map(a=>{const r=a.getBoundingClientRect();return {x:r.x,w:r.width,h:r.height}}));
   expect(optionalBoxes.every(b=>b.w>=44&&b.h>=44&&b.x>=0&&b.x+b.w<=width+1)).toBe(true);
   expect(boxes.every(b=>b.w>=44&&b.h>=44&&b.x>=0&&b.x+b.w<=width+1)).toBe(true);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   const geometry=await footer.locator('.footer-layout').evaluate(el=>({tracks:getComputedStyle(el).gridTemplateColumns.split(' ').length,signup:getComputedStyle(el.querySelector('.footer-signup')).display,nav:el.querySelector('.footer-links').getBoundingClientRect().width}));
   if(width===1440)expect(geometry.tracks).toBe(signup?3:2);
   if(!signup)expect(geometry.signup).toBe('none');
   if(signup){await expect(footer.locator('#footerEmail')).toBeEditable();await expect(footer.locator('[name=consent]')).toBeEnabled();await expect(footer.locator('[name=consent]')).not.toBeChecked()}
   await links.first().focus();
   await expect(links.first()).toBeFocused();await expect(links.first()).toHaveCSS('outline-style','solid');
   for(let index=1;index<5;index++){await page.keyboard.press('Tab');await expect(links.nth(index)).toBeFocused()}
  }
 }
 expect(writes).toEqual([]);
});
