import {test,expect} from '@playwright/test';
const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000,guru_feedback_days:30};
const demo={id:24,course_id:1,title:'Fixture technique (Free Demo)',free:true,price:0,playback_ready:true,duration:12,kind:'Tutorial',level:'Beginner'};
async function catalogFixture(page,{student=false,lessons=[demo],hold=null}={}){
 let completed=false,progressWrites=0;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/lessons'&&hold)await hold;
  if(path==='/api/progress/24'){progressWrites++;completed=route.request().postDataJSON().completed;return route.fulfill({json:{ok:true,completed,homework_url:''}})}
  const data={'/api/me':{user:student?{id:88,role:'student',name:'Fixture'}:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{home_hero_poster:{url:'/assets/fixture-home.png',type:'image',alt:'Fixture'}}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/activity':{ok:true},'/api/learning/24':{lesson:{...demo,completed,homework_url:'',content:{}},course:{...course,tier:'none'},syllabus:[{...demo,accessible:true,completed}]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.route('**/assets/fixture-home.png',route=>route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jlh8AAAAASUVORK5CYII=','base64')}));
 return {writes:()=>progressWrites};
}
for(const student of [false,true])test('Ready free class context is truthful for '+(student?'signed-in student':'guest'),async({page})=>{
 await catalogFixture(page,{student});
 await page.goto('/#/');
 const context=page.locator('.funnel-hero .free-entry-context');
 await expect(context).toContainText('Fixture technique');await expect(context).toContainText('12 min');
 if(student)await expect(context).not.toContainText('Free account required');else await expect(context).toContainText('Free account required. No payment required.');
 await expect(page.locator('.funnel-hero [data-funnel-entry=free]')).toHaveAttribute('href',student?'#/study/24':'#/lesson/24');
 await page.goto('/#/course');
 await expect(page.locator('.lab-hero .free-entry-context')).toContainText('Fixture technique');
 await expect(page.locator('.price-card.featured .guru-period-context')).toContainText('30 days from access confirmation');
});
test('No false duration or free availability promise',async({page})=>{
 await catalogFixture(page,{lessons:[{...demo,duration:null}]});
 await page.goto('/#/');await expect(page.locator('.funnel-hero .free-entry-context')).toContainText('Fixture technique');await expect(page.locator('.funnel-hero .free-entry-context')).not.toContainText(/min|Duration not listed/);
 await page.route('**/api/lessons',route=>route.fulfill({json:{lessons:[{...demo,playback_ready:false}]}}));
 await page.reload();await expect(page.locator('.funnel-hero .free-entry-context')).toHaveCount(0);
 await expect(page.locator('.funnel-hero [data-funnel-entry=free]')).toHaveCount(0);
 await expect(page.locator('.funnel-hero .funnel-primary')).toHaveAttribute('href','#/course');
});
test('Confirmed free completion offers an optional program link, Undo removes it',async({page})=>{
 const fixture=await catalogFixture(page,{student:true});
 await page.goto('/#/study/24');const suggestion=page.locator('.study-next-suggestion'),complete=page.locator('#studyComplete');
 await expect(suggestion).toBeHidden();await complete.click();await expect(suggestion.getByRole('link',{name:'Explore courses'})).toHaveAttribute('href','#/courses');
 await expect(suggestion).toBeVisible();await complete.click();await expect(suggestion).toBeHidden();expect(fixture.writes()).toBe(2);
});
for(const width of [320,360,390,768,1024,1440])test('Catalog loading cover geometry matches loaded cards at '+width,async({page})=>{
 let release;const hold=new Promise(resolve=>{release=resolve});
 await page.setViewportSize({width,height:900});
 await catalogFixture(page,{lessons:[demo,{...demo,id:25,title:'Fixture second'}],hold});
 await page.goto('/#/shop',{waitUntil:'domcontentloaded'});
 const tile=page.locator('[data-skeleton=catalog] .sk-grid .sk-media').first();
 let geometry;
 try{await expect(tile).toBeVisible();geometry=await tile.boundingBox();expect(geometry.height/geometry.width).toBeCloseTo(9/16,2);
 await expect(tile).toHaveCSS('animation-iteration-count','2');
 }finally{release()}
 const card=page.locator('.shop-results-grid .public-catalog-cover').first();await expect(card).toBeVisible();
 const final=await card.boundingBox();expect(final.height/final.width).toBeCloseTo(9/16,2);
 for(const key of ['x','y','width','height'])expect(Math.abs(final[key]-geometry[key]),key+' at '+width+'px').toBeLessThanOrEqual(3);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
test('Reduced motion leaves skeleton static and uses instant section scrolling',async({page})=>{
 let release;const hold=new Promise(resolve=>{release=resolve});
 await page.emulateMedia({reducedMotion:'reduce'});await catalogFixture(page,{hold});
 await page.addInitScript(()=>{window.sectionScrolls=[];const original=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(options){if(this.id==='prices'||this.id==='request')window.sectionScrolls.push(options?.behavior);return original.call(this,options)}});
 await page.goto('/#/course#prices',{waitUntil:'domcontentloaded'});
 try{await expect(page.locator('.route-skeleton i').first()).toHaveCSS('animation-name','none')}finally{release()}
 await expect(page.locator('#prices')).toBeVisible();await expect.poll(()=>page.evaluate(()=>window.sectionScrolls)).toContain('auto');
 expect(await page.evaluate(()=>window.sectionScrolls.includes('smooth'))).toBe(false);
});

for(const width of [390,1440])test('Guest loading hero uses the same reading order and dimensions as the loaded photograph at '+width,async({page})=>{
 let release;const hold=new Promise(resolve=>{release=resolve});await page.setViewportSize({width,height:900});await catalogFixture(page,{hold});
 await page.goto('/#/',{waitUntil:'domcontentloaded'});
 const hero=page.locator('.sk-layout-home .sk-hero'),copy=page.locator('.sk-layout-home .sk-home-copy');let before;
 try{await expect(hero).toBeVisible();before=await hero.boundingBox();const content=await copy.boundingBox();if(width<760)expect(before.y+before.height).toBeLessThanOrEqual(content.y+1);else expect(content.x+content.width).toBeLessThanOrEqual(before.x+1)}finally{release()}
 const image=page.locator('img.funnel-hero-photo, .funnel-hero-photo img').first();await expect(image).toBeVisible();const after=await image.boundingBox();const cta=await page.locator('.funnel-hero [data-funnel-entry="free"]').boundingBox();if(width<760){expect(after.y+after.height).toBeLessThan(cta.y);expect(cta.y+cta.height).toBeLessThan(800)}else expect(cta.x+cta.width).toBeLessThan(after.x);expect(Math.abs(after.width-before.width)).toBeLessThanOrEqual(3);expect(Math.abs(after.height-before.height)).toBeLessThanOrEqual(5);
});

test('Free invitation headings remain readable on their actual light surface at desktop and phone widths',async({page})=>{
 await catalogFixture(page);
 await page.goto('/#/');
 const section=page.locator('.home-free-invite');
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  await expect(section.getByRole('heading',{level:2})).toBeVisible();
  await expect(section.getByRole('heading',{level:3})).toBeVisible();
  await expect(section.getByRole('heading',{level:2})).toContainText('Start with one lesson');
  await expect(section.getByRole('heading',{level:3})).toContainText('Fixture technique');
  const contrast=await section.locator('.home-free-copy :is(h2,h3)').evaluateAll(headings=>{
   const rgba=value=>value.match(/[\d.]+/g).map(Number);
   const luminance=rgb=>rgb.slice(0,3).map(value=>{const channel=value/255;return channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4}).reduce((sum,value,i)=>sum+value*[0.2126,0.7152,0.0722][i],0);
   return headings.map(heading=>{
    const foreground=rgba(getComputedStyle(heading).color);
    let surface=heading;
    while(surface){
     const background=rgba(getComputedStyle(surface).backgroundColor);
     if((background[3]??1)===1){
      const a=luminance(foreground),b=luminance(background);
      return {foreground,background:background.slice(0,3),ratio:(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)};
     }
     surface=surface.parentElement;
    }
    return null;
   });
  });
  expect(contrast).toHaveLength(2);
  for(const result of contrast){
   expect(result).not.toBeNull();
   expect(result.background).toEqual([248,243,245]);
   expect(result.foreground[3]??1).toBe(1);
   expect(result.ratio).toBeGreaterThanOrEqual(4.5);
  }
 }
});
