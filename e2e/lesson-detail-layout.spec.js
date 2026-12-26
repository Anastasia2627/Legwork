import {test,expect} from '@playwright/test';

const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000};
const make=(id,title,props={})=>({id,course_id:1,title,price:1500,free:0,kind:'Element',equipment:'Pole',category:'Legwork',duration:0,playback_ready:true,sort_order:id,...props});
const longTitle='УкраїнськаОченьДлиннаяКомбинацияБезПробеловEnglishTitle'.repeat(5);
const makeLessons=(props={})=>[
 make(1,longTitle,props),make(2,'Short'),make(3,longTitle+'2'),make(4,'Technique 4'),make(5,'Technique 5')
];
async function fixture(page,lessons){
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',r=>{
   const data={'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]}};
   if(r.request().method()!=='GET')throw new Error('Unexpected fixture write');
   const body=data[new URL(r.request().url()).pathname];
   return r.fulfill({status:body?200:503,json:body||{error:'fixture'}});
 });
}
const near=(a,b)=>expect(Math.abs(a-b)).toBeLessThanOrEqual(1);
for(const width of [320,360,390,768,1024,1440])test('Compact lesson detail and related grid at '+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 await fixture(page,makeLessons());
 await page.goto('/#/lesson/1');
 const lesson=page.locator('.lesson-landing'),heading=lesson.locator('h1'),cta=lesson.locator('.lesson-detail-purchase .btn-red');
 await expect(heading).toHaveText(longTitle);
 const media=lesson.locator('.lesson-detail-media'),cover=media.locator('.lesson-landing-cover'),placeholder=cover.locator('.lesson-landing-placeholder');
 await expect(cover).toBeVisible();await expect(placeholder).toBeVisible();await expect(placeholder).toHaveAttribute('aria-hidden','true');
 await expect(placeholder).toHaveText('');
 await expect(cover.locator('button,a,img,video')).toHaveCount(0);
 await expect(lesson.locator('.lesson-media-status')).toHaveCount(0);
 const coverBox=await cover.boundingBox();near(coverBox.height,coverBox.width*9/16);
 await expect(lesson.locator('.lesson-detail-purchase .lesson-catalog-meta')).not.toContainText(/0 min|Duration not listed/);
 expect((await lesson.locator('.lesson-related-catalog .lesson-catalog-meta').allTextContents()).join(' ')).not.toMatch(/0 min|Duration not listed/);
 await expect(cta).toBeVisible();
 const returnLink=lesson.locator('.lesson-breadcrumbs a'),backBox=await returnLink.boundingBox(),headingBox=await heading.boundingBox(),ctaBox=await cta.boundingBox();
 expect(backBox.width).toBeGreaterThanOrEqual(44);expect(backBox.height).toBeGreaterThanOrEqual(44);
 expect(coverBox.y-backBox.y-backBox.height).toBeLessThanOrEqual(16);
 if(width<900)expect(headingBox.y-coverBox.y-coverBox.height).toBeLessThanOrEqual(16);
 expect(ctaBox.height).toBeGreaterThanOrEqual(48);
 const related=lesson.locator('.lesson-related-catalog'),cards=related.locator('.public-catalog-card');
 expect(await cards.count()).toBeGreaterThanOrEqual(3);
 await expect(related.locator('[data-practice-save]')).toHaveCount(0);
 const expected=width<680?2:width<1000?3:4;
 const actual=await related.locator('.ux-saved-grid').evaluate(g=>getComputedStyle(g).gridTemplateColumns.split(' ').length);
 expect(actual).toBe(expected);
 const boxes=await cards.evaluateAll(cs=>cs.slice(0,4).map(c=>{const r=sel=>c.querySelector(sel).getBoundingClientRect(),a=r('.public-catalog-cover'),p=r('.public-catalog-price-row'),t=r('.public-catalog-title'),b=r('.public-catalog-action');return {cover:{w:a.width,h:a.height,x:a.x,y:a.y},priceY:p.y,titleHeight:t.height,titleLine:parseFloat(getComputedStyle(c.querySelector('.public-catalog-title')).lineHeight),actionW:b.width,actionH:b.height};}));
 for(const b of boxes){near(b.cover.h,b.cover.w*9/16);expect(b.titleHeight).toBeLessThanOrEqual(b.titleLine*2+1);expect(b.actionW).toBeGreaterThanOrEqual(44);expect(b.actionH).toBeGreaterThanOrEqual(44);}
 for(let i=1;i<Math.min(expected,boxes.length);i++)near(boxes[i].priceY,boxes[0].priceY);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
test('Real artwork replaces the neutral 16:9 placeholder without layout shift',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let fail=false;
 await fixture(page,makeLessons({cover_url:'/assets/lesson-detail-test.png'}));
 await page.route('**/assets/lesson-detail-test.png',r=>fail?r.fulfill({status:404,body:''}):r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jlh8AAAAASUVORK5CYII=','base64')}));
 await page.goto('/#/lesson/1');
 const cover=page.locator('.lesson-landing .lesson-landing-cover');
 await expect(cover).toBeVisible();await expect(cover.locator('img')).toBeVisible();
 await expect(cover.locator('.lesson-landing-placeholder')).toBeHidden();
 await expect(page.locator('.lesson-media-status')).toHaveCount(0);
 const box=await cover.boundingBox();near(box.height,box.width*9/16);
 fail=true;await page.reload();
 await expect(cover).toBeVisible();
 await expect(cover.locator('.lesson-landing-placeholder')).toBeVisible();
 await expect(cover.locator('img')).toBeHidden();
 await expect(page.locator('.lesson-media-status')).toHaveCount(0);
 const replacement=await cover.boundingBox();
 for(const k of ['x','y','width','height'])near(box[k],replacement[k]);
 await expect(page.locator('.lesson-landing .lesson-detail-purchase .btn-red')).toBeVisible();
});
