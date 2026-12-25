import {test,expect} from '@playwright/test';
async function mockGuru(page){
 const course={id:1,title:'Fixture course',tier:'guru'},lessons=[24,25].map(id=>({id,course_id:1,title:'Fixture lesson '+id,free:false,accessible:true,duration:12,completed:false,homework_url:'',content:{}}));
 let completed=false,fail=false,writes=0;
 await page.addInitScript(()=>{localStorage.setItem('legwork_lang','en');window.progressAnimations=[];const animate=Element.prototype.animate;Element.prototype.animate=function(keyframes,options){if(this.closest('.study-sidebar [role=progressbar]'))window.progressAnimations.push({keyframes,options});return animate.call(this,keyframes,options)}});
 await page.route('**/api/**',route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/progress/24'&&request.method()==='POST'){writes++;if(fail)return route.fulfill({status:409,json:{error:'Fixture rejected'}});completed=request.postDataJSON().completed;return route.fulfill({json:{ok:true,completed,homework_url:''}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/account/saved-classes':{ids:[]},'/api/account/activity':{ok:true},'/api/learning/24':{lesson:{...lessons[0],completed},course,syllabus:[{...lessons[0],completed},lessons[1]]},'/api/learning/24/notes':{note:{body:'',revision:0}},'/api/learning/24/materials':{materials:[]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 return {fail:()=>{fail=true},writes:()=>writes};
}
for(const reduced of [false,true])test('Only successful progress changes animate and Undo reverses the real ratio; reduced='+reduced,async({page})=>{
 await page.setViewportSize({width:1200,height:900});await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
 const fixture=await mockGuru(page);await page.goto('/#/study/24');
 const bar=page.locator('#studySidebar [role=progressbar]'),complete=page.locator('#studyComplete');
 await expect(bar).toHaveAttribute('aria-valuenow','0');expect(await page.evaluate(()=>window.progressAnimations)).toHaveLength(0);
 await complete.click();await expect(bar).toHaveAttribute('aria-valuenow','50');await expect(page.locator('.study-next-suggestion a')).toHaveAttribute('href','#/study/25');
 await complete.click();await expect(bar).toHaveAttribute('aria-valuenow','0');await expect(page.locator('.study-next-suggestion')).toBeHidden();
 const animations=await page.evaluate(()=>window.progressAnimations);expect(animations).toHaveLength(reduced?0:2);
 if(!reduced){expect(animations[0].keyframes).toEqual([{transform:'scaleX(0)'},{transform:'scaleX(0.5)'}]);expect(animations[1].keyframes[1]).toEqual({transform:'scaleX(0)'});const interrupted=Number(animations[1].keyframes[0].transform.match(/scaleX\(([^)]+)\)/)[1]);expect(interrupted).toBeGreaterThanOrEqual(0);expect(interrupted).toBeLessThanOrEqual(0.5)}
 fixture.fail();await complete.click();await expect.poll(()=>fixture.writes()).toBe(3);await expect(bar).toHaveAttribute('aria-valuenow','0');expect(await page.evaluate(()=>window.progressAnimations)).toHaveLength(reduced?0:2);
});
test('Practice clock ring reflects actual timer state, pause and reset with reduced motion',async({page})=>{
 await page.setViewportSize({width:320,height:844});await page.emulateMedia({reducedMotion:'reduce'});await mockGuru(page);await page.goto('/#/study/24');
 await page.locator('.study-secondary-tools > summary').click();const toolbox=page.locator('.practice-toolbox');await toolbox.locator('summary').click();
 const timer=toolbox.locator('[role=timer]'),arc=toolbox.locator('.practice-clock-arc'),start=toolbox.locator('[data-practice-timer=start]'),duration=toolbox.getByRole('combobox',{name:'Practice duration'});
 await expect(toolbox.locator('.practice-clock-ring')).toHaveAttribute('aria-hidden','true');
 const offset=()=>arc.evaluate(el=>Number(el.style.strokeDashoffset));
 for(const seconds of [30,60,120,180]){await duration.selectOption(String(seconds));expect(await offset()).toBe(0)}
 await duration.selectOption('30');await page.clock.install();await start.click();expect(await offset()).toBe(0);
 await page.clock.fastForward(5000);await expect.poll(offset).toBeGreaterThan(0);
 await start.click();const paused=await offset(),display=await timer.textContent();await page.clock.fastForward(5000);expect(await offset()).toBe(paused);expect(await timer.textContent()).toBe(display);
 await start.click();await page.clock.fastForward(31000);await expect(timer).toHaveText('00:00');expect(await offset()).toBe(100);
 await toolbox.locator('.practice-tool-panel').first().getByRole('button',{name:'Reset',exact:true}).click();expect(await offset()).toBe(0);await expect(timer).toHaveText('00:30');
 expect(await arc.evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThanOrEqual(.01);
});
