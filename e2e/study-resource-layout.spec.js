import {test,expect} from '@playwright/test';

test('Classroom resource tabs remain visible at narrow widths in every language', async({browser})=>{
 const lesson={id:1,title:'Legwork practice',kind:'Tutorial',level:'Beginner',duration:15,completed:false,homework_url:'',video_available:true,content:{}};
 for(const language of ['en','es','uk']){
  const page=await browser.newPage({viewport:{width:320,height:800},isMobile:true,hasTouch:true});
  try{
   await page.addInitScript(lang=>localStorage.setItem('legwork_lang',lang),language);
   for(const [path,json] of Object.entries({'/api/me':{user:{id:11,role:'student',name:'Test Student'}},'/api/account/activity':{ok:true},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/learning/1':{lesson,course:{id:1,title:'Legwork Lab',tier:'guru'},syllabus:[{id:1,title:lesson.title,duration:15,kind:'Tutorial',accessible:true,completed:false}]},'/api/learning/1/materials':{materials:[]},'/api/learning/1/notes':{note:{revision:0,body:''}}}))await page.route('**'+path,r=>r.fulfill({json}));
   await page.goto('/#/study/1');
   const tabs=page.getByRole('tablist'),buttons=tabs.getByRole('tab');
   await expect(buttons).toHaveCount(4);
   if(language==='uk'){
    await expect(page.locator('.study-meta-line')).toContainText('15 хв');
    await expect(page.locator('#study-tab-overview')).toContainText('немає додаткових приміток');
   }
   await page.evaluate(()=>document.fonts.ready);
   for(const width of [320,360,390,430,768,1024,1440]){
    await page.setViewportSize({width,height:800});
    const {client,scroll,fits}=await tabs.evaluate(node=>{
     const {left,right}=node.getBoundingClientRect();
     const tabs=[...node.children];
     return {client:node.clientWidth,scroll:node.scrollWidth,fits:tabs.every(tab=>{
      const rect=tab.getBoundingClientRect();
      return rect.left>=left-1&&rect.right<=right+1&&rect.height>=44&&Math.abs(rect.top-tabs[0].getBoundingClientRect().top)<1;
     })};
    });
    expect(scroll,language+' at '+width+' px should not scroll horizontally').toBeLessThanOrEqual(client+1);
    expect(fits,language+' at '+width+' px should show four usable tabs').toBe(true);
   }
   await page.setViewportSize({width:320,height:800});
   await buttons.first().focus();
   await page.keyboard.press('End');
   await expect(buttons.last()).toBeFocused();
   await expect(buttons.last()).toHaveAttribute('aria-selected','true');
   await buttons.nth(1).click();
   await expect(page.locator('#study-tab-materials')).toBeVisible();
  }finally{await page.close()}
 }
});
