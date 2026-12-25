import {test,expect} from '@playwright/test';
const labels={
 en:{free:'Free preview lesson',unready:'Not available yet',unknown:'Duration not listed',kind:'Element'},
 es:{free:'Clase gratuita de muestra',unready:'Aún no disponible',unknown:'Duración no indicada',kind:'Elemento'},
 uk:{free:'Безкоштовний ознайомчий урок',unready:'Поки недоступно',unknown:'Тривалість не вказано',kind:'Елемент'}
};
for(const [lang,copy] of Object.entries(labels))test('Published curriculum and bundle metadata remain truthful in '+lang,async({page})=>{
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000};
 const paid={id:11,course_id:1,title:'Original paid class',price:1500,free:false,playback_ready:true,kind:'Element',level:' ',duration:8,sort_order:1};
 const ready={id:24,course_id:1,title:'Lesson 8 · Original demo (Free Demo)',price:0,free:true,playback_ready:true,kind:'',level:'',duration:12,sort_order:2};
 const unready={id:25,course_id:1,title:'Original unready demo',price:0,free:true,playback_ready:false,kind:' ',level:' ',sort_order:3};
 const bundle={id:90,title:'Fixture bundle',price:1000,lesson_ids:[11,24,25]};
 await page.addInitScript(value=>localStorage.setItem('legwork_lang',value),lang);
 await page.route('**/api/**',r=>{
  const path=new URL(r.request().url()).pathname,data={'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[paid,ready,unready]},'/api/bundles':{bundles:[bundle]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{}}};
  return Object.hasOwn(data,path)?r.fulfill({json:data[path]}):r.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/course');
 const row=page.locator('.course-curriculum-lesson'),demo=row.filter({hasText:'Lesson 8 · Original demo'}),unavailable=row.filter({hasText:unready.title});
 await expect(row).toHaveCount(3);await expect(demo.locator('.lab-lesson-copy small')).toHaveText(copy.free);
 await expect(demo.locator('.lab-lesson-copy strong')).toHaveText('Lesson 8 · Original demo');
 await expect(demo.locator('.lab-lesson-duration')).toContainText('12');
 await expect(unavailable.locator('.lab-lesson-copy small')).toHaveText(copy.unready);
 await demo.locator('summary').click();await expect(demo.locator('a[href="#/lesson/24"]')).toBeVisible();
 await unavailable.locator('summary').click();await expect(unavailable.locator('a[href^="#/lesson/"],a[href^="#/study/"]')).toHaveCount(0);
 await page.goto('/#/bundle/90');
 const members=page.locator('.bundle-detail-lesson');
 await expect(members).toHaveCount(3);
 await expect(members.nth(0).locator('small')).toContainText(copy.kind);
 await expect(members.nth(1).locator('small')).not.toContainText('·');
 await expect(members.nth(2).locator('small')).toHaveText(copy.unknown);
 await expect(page.locator('.lesson-detail-meta')).toContainText(copy.kind);
 await expect(page.locator('.lesson-detail-meta')).toContainText(copy.unknown);
 await expect(page.locator('.lesson-detail-purchase [data-catalog-purchase]')).toHaveCount(0);
});
