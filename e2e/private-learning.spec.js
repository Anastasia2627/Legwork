import {selectStudioNav} from './helpers/studio-nav.js';
import {withReadyFreeLesson} from './helpers/ready-free-lesson.js';
import {randomUUID} from 'node:crypto';
import {test,expect} from '@playwright/test';

const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n');

const pdfFixtures=new WeakMap();
test.afterEach(async({page})=>{
 const record=pdfFixtures.get(page);if(!record)return;pdfFixtures.delete(page);
 let lessonId=record.lessonId;
 if(!lessonId){const overview=await page.request.get('/api/admin/overview');expect(overview.ok(),'could not inspect private PDF fixture cleanup').toBeTruthy();lessonId=(await overview.json()).lessons.find(l=>l.title===record.lessonTitle&&l.published===0)?.id}
 if(!lessonId)return;
 const list=await page.request.get('/api/learning/'+lessonId+'/materials');expect(list.ok(),'could not inspect own fixture material').toBeTruthy();
 const item=(await list.json()).materials.find(m=>m.title===record.materialTitle&&(!record.fileId||m.id===record.fileId));
 if(item){const removed=await page.request.delete('/api/admin/materials/'+item.id);expect(removed.ok(),'could not remove own fixture PDF').toBeTruthy()}
});

test('Teacher can add, privately retrieve and remove a PDF from a unique draft lesson',async({page,browser})=>{
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview/);
 const localOrigin=new URL(page.url());expect(['127.0.0.1','localhost'].includes(localOrigin.hostname)).toBeTruthy();
 const unique=randomUUID(),record={lessonTitle:'Private PDF fixture '+unique,materialTitle:'Synthetic checklist '+unique,lessonId:null,fileId:null};pdfFixtures.set(page,record);
 const catalog=await (await page.request.get('/api/courses')).json(),course=catalog.courses.find(c=>c.slug==='legwork-lab');expect(course).toBeTruthy();
 const created=await page.request.post('/api/admin/lessons',{data:{title:record.lessonTitle,course_id:course.id,price:1500,duration:12,video_url:'',draft:true,free:false}});
 expect(created.status()).toBe(201);const draft=await created.json();expect(draft.published).toBe(0);record.lessonId=draft.id;
 expect(Number.isSafeInteger(record.lessonId)).toBe(true);
 expect((await (await page.request.get('/api/lessons')).json()).lessons.some(l=>l.id===record.lessonId)).toBe(false);
 await selectStudioNav(page,'[data-studio-tab="school"]');await page.reload();await expect(page).toHaveURL(/#\/admin\/school$/);
 await page.locator('#adminLessonSearch').fill(record.lessonTitle);
 const row=page.locator('#admin-lesson-detail-'+record.lessonId);
 await expect(row).toBeVisible();await row.locator(':scope > summary').click();
 await row.locator('[data-lesson-section="materials"] > summary').click();
 const panel=row.locator('.admin-study-files'),form=panel.locator('form[data-lesson-material]');
 await expect(form).toBeVisible();await expect(panel).toContainText('No PDF notes published for this lesson');
 await form.locator('[name="title"]').fill(record.materialTitle);
 await form.locator('[name="pdf"]').setInputFiles({name:'fixture-checklist.pdf',mimeType:'application/pdf',buffer:pdf});
 const uploaded=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/admin/lessons/'+record.lessonId+'/materials'&&r.request().method()==='POST');
 await form.locator('button[type=submit]').click();
 const response=await uploaded;expect(response.status()).toBe(201);const material=(await response.json()).material;
 expect(material).toMatchObject({lesson_id:record.lessonId,title:record.materialTitle,mime:'application/pdf',bytes:pdf.length});
 record.fileId=material.id;
 await expect(page.locator('#toast')).toContainText('Private lesson PDF published');
 await expect(panel).toContainText(record.materialTitle);
 const download=await page.request.get('/api/learning/materials/'+record.fileId+'/download');
 expect(download.ok()).toBeTruthy();expect(download.headers()['cache-control']).toContain('no-store');expect(download.headers()['cache-control']).toContain('private');
 expect(download.headers()['content-type']).toContain('application/pdf');expect(await download.body()).toEqual(pdf);
 const anonymous=await browser.newContext({baseURL:localOrigin.origin});
 try{const denied=await anonymous.request.get('/api/learning/materials/'+record.fileId+'/download');expect(denied.status()).toBe(401)}
 finally{await anonymous.close()}
 const remove=panel.locator('[data-remove-material="'+record.fileId+'"]');
 await expect(remove).toHaveCount(1);await remove.click();
 await page.locator('.ui-confirm-dialog button[value="confirm"]').click();
 await expect(page.locator('#toast')).toContainText('Private lesson PDF removed');
 await expect(panel).toContainText('No PDF notes published for this lesson');
 expect((await (await page.request.get('/api/learning/'+record.lessonId+'/materials')).json()).materials).toEqual([]);
});

test('Free student classroom offers private materials and excludes Guru homework controls',async({page,browser,baseURL})=>{
 test.setTimeout(90000);await page.route('https://**',route=>route.abort());
 await withReadyFreeLesson(browser,baseURL,async({lessonId})=>{
 const email='lesson-private-ui-'+randomUUID()+'@example.test';
 await page.goto('/#/register');
 await page.locator('#authForm [name="name"]').fill('Practice UI Student');
 await page.locator('#authForm [name="email"]').fill(email);
 await page.locator('#authForm [name="password"]').fill('PracticeUiStudentPassword-2026');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/account/);
 const access=await page.request.get('/api/learning/'+lessonId);expect(access.status()).toBe(200);
 await page.goto('/#/study/'+lessonId);
 await page.getByRole('tab',{name:'Materials'}).click();
 await expect(page.locator('.study-materials')).toBeVisible();
 await expect(page.locator('.study-materials')).toContainText('No study files for this lesson.');
 await expect(page.getByRole('tab',{name:'Homework'})).toHaveCount(0);
 await expect(page.locator('#studyHomeworkForm,#studyFileUploadForm')).toHaveCount(0);
 await page.getByRole('tab',{name:'Notes'}).click();
 await expect(page.locator('#studyPrivateNote')).toBeVisible();
 await expect(page.locator('iframe')).toHaveCount(0);
 const dashboard=await page.request.get('/api/dashboard');expect(dashboard.ok()).toBeTruthy();expect((await dashboard.json()).orders).toEqual([]);
 });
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
