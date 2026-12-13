import {test,expect} from '@playwright/test';

const base={course_id:1,category:'Practice',kind:'Tutorial',duration:12,price:1500,free:false,playback_ready:true};
const lesson={...base,id:201,title:'Técnica de giro',level:'Beginner',equipment:'Pole',free:true,price:0};
const other={...base,id:202,title:'Floor routine',level:'Advanced',equipment:'Mat'};
const unknown={...base,id:203,title:'Unlisted metadata',duration:0,playback_ready:false};

async function mockCatalog(page,student=false){
 const user=student?{id:88,role:'student',name:'Library Tester'}:null;
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','en'));
 for(const [path,json] of Object.entries({
  '/api/me':{user},'/api/courses':{courses:[{id:1,title:'Legwork Lab',slug:'legwork-lab',price:16000,guru_price:48000}]},
  '/api/lessons':{lessons:[lesson,other,unknown]},'/api/bundles':{bundles:[]},'/api/content':{content:{}},'/api/media':{assets:{}},
  '/api/dashboard':{enrollments:[],lessonAccess:[other.id],progress:[],mentorships:[],orders:[]}
 }))await page.route('**'+path,r=>r.fulfill({json}));
}

test('catalog cards show supplied level, duration and equipment without inventing missing values',async({page})=>{
 await page.setViewportSize({width:320,height:780});
 await mockCatalog(page);
 await page.goto('/#/shop');
 const cards=page.locator('.shop-results-grid .lesson-card');
 const card=cards.filter({hasText:lesson.title});
 const meta=card.locator('.lesson-catalog-meta');
 await expect(meta).toContainText('Beginner');
 await expect(meta).toContainText('12 min');
 await expect(meta).toContainText('Pole');
 const missing=cards.filter({hasText:unknown.title}).locator('.lesson-catalog-meta');
 await expect(missing).toHaveText('Duration not listed');
 await expect(card.getByRole('link',{name:'Open lesson',exact:true})).toHaveAttribute('href','#/study/201');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});

test('library search matches accent-insensitive words and equipment without losing the search input',async({page})=>{
 await mockCatalog(page,true);
 await page.goto('/#/account?tab=lessons');
 const root=page.locator('#studentLibraryMount'),input=root.locator('#studentLibrarySearch'),cards=root.locator('.student-library-card');
 await expect(cards).toHaveCount(2);
 await input.fill('giro tecnica');
 await expect(cards).toHaveCount(1);
 await expect(cards.first()).toContainText(lesson.title);
 await expect(input).toBeFocused();
 await input.fill('mat advanced');
 await expect(cards).toHaveCount(1);
 await expect(cards.first()).toContainText(other.title);
 await input.fill('not a matching class');
 await expect(cards).toHaveCount(0);
 await root.locator('[data-library-reset]').click();
 await expect(input).toHaveValue('');
 await expect(cards).toHaveCount(2);
});
