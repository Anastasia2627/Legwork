import {selectStudioNav,openStudioNav} from './helpers/studio-nav.js';
import {test,expect} from '@playwright/test';

const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n');

test('Teacher can publish and remove a private PDF from the admin dashboard',async({page})=>{
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview/);
 await selectStudioNav(page,'[data-studio-tab="school"]');
 const panel=page.locator('.admin-study-files');
 await expect(panel).toBeVisible();
 await panel.locator('#adminMaterialLesson').selectOption('1');
 await panel.locator('[name="title"]').fill('Pole technique PDF checklist');
 await panel.locator('[name="pdf"]').setInputFiles({name:'checklist.pdf',mimeType:'application/pdf',buffer:pdf});
 await panel.locator('#adminLessonMaterialForm button').click();
 await expect(page.locator('#toast')).toContainText('Private lesson PDF published');
 await expect(page.locator('.admin-study-files')).toContainText('Pole technique PDF checklist');
 await expect(page.locator('.admin-study-files [data-remove-material]')).toHaveCount(1);
 await page.locator('.admin-study-files [data-remove-material]').click();
 await page.locator('.ui-confirm-dialog button[value="confirm"]').click();
 await expect(page.locator('#toast')).toContainText('Private lesson PDF removed');
 await expect(page.locator('.admin-study-files')).toContainText('No PDF notes published for this lesson');
});

test('Free student classroom offers private materials and excludes Guru homework controls',async({page})=>{
 const email='lesson-private-ui-'+Date.now()+'@example.test';
 await page.goto('/#/register');
 await page.locator('#authForm [name="name"]').fill('Practice UI Student');
 await page.locator('#authForm [name="email"]').fill(email);
 await page.locator('#authForm [name="password"]').fill('PracticeUiStudentPassword-2026');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/account/);
 const catalog=await (await page.request.get('/api/lessons')).json();
 const demo=catalog.lessons.find(l=>l.free&&l.playback_ready!==false);
 expect(demo).toBeTruthy();
 await page.goto('/#/study/'+demo.id);
 await page.getByRole('tab',{name:'Materials'}).click();
 await expect(page.locator('.study-materials')).toBeVisible();
 await expect(page.locator('.study-materials')).toContainText('No PDF study notes');
 await expect(page.getByRole('tab',{name:'Homework'})).toHaveCount(0);
 await expect(page.locator('#studyHomeworkForm,#studyFileUploadForm')).toHaveCount(0);
 await page.getByRole('tab',{name:'Notes'}).click();
 await expect(page.locator('#studyPrivateNote')).toBeVisible();
 await expect(page.locator('iframe')).toHaveCount(0);
});

test('Guru homework controls keep a confirmed HTTPS practice link after reload',async({page})=>{
 const lesson={id:101,title:'Fixture Guru practice',kind:'Element',level:'Beginner',duration:15,completed:false,video_available:true,homework_url:'',content:{}};
 let writes=0;
 await page.route('**/api/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/api/progress/101'&&req.method()==='POST'){writes++;lesson.homework_url=req.postDataJSON().homework_url;return route.fulfill({json:{ok:true,completed:false,homework_url:lesson.homework_url}})}
  const data={'/api/me':{user:{id:88,role:'student',name:'Fixture'}},'/api/account/activity':{ok:true},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/learning/101':{lesson,course:{id:1,title:'Fixture course',tier:'guru'},syllabus:[{id:101,title:lesson.title,accessible:true,completed:false}]},'/api/learning/101/materials':{materials:[]}};
  return Object.hasOwn(data,path)?route.fulfill({json:data[path]}):route.fulfill({status:503,json:{error:'Isolated fixture'}});
 });
 await page.goto('/#/study/101');
 await page.getByRole('tab',{name:'Homework'}).click();
 await expect(page.locator('#studyHomeworkForm')).toBeVisible();
 await expect(page.locator('#studyFileUploadForm')).toBeVisible();
 await page.locator('#homeworkUrl').fill('https://example.org/secure-practice-video');
 await page.locator('#studyHomeworkForm button').click();
 await expect(page.locator('.study-homework .study-save-status')).toHaveText('Homework link saved');
 await expect(page.locator('#homeworkUrl')).toHaveValue('https://example.org/secure-practice-video');
 await page.reload();
 await page.getByRole('tab',{name:'Homework'}).click();
 await expect(page.locator('#homeworkUrl')).toHaveValue('https://example.org/secure-practice-video');
 expect(writes).toBe(1);
});
