import {test,expect} from '@playwright/test';

test('Admin filters structured lessons and saves one public media field without resetting other editors',async({page})=>{
 const course=(id,title)=>({id,title,slug:'course-'+id,description:'Test course',active:1,price:16000,guru_price:36000});
 const courses=[course(701,'First program'),course(702,'Second program')];
 const lesson=(id,course_id,title,structured_video_count)=>({id,course_id,title,structured_video_count,category:'Legwork',kind:'Element',level:'Beginner',duration:10,price:1500,sort_order:1,published:1,video_url:'',cover_url:'',tags:'',focus:'',equipment:'Pole',teacher:'Test coach',free:0});
 const lessons=[lesson(711,701,'Structured class',2),lesson(712,702,'Unfilled class',0)];
 const slot={key:'school_contact',label:'School contact',type:'link',url:'',alt:'',credit:'',source_url:''};
 let writes=0;
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const data={
   '/api/me':{user:{id:900,role:'admin',name:'Test staff'}},
   '/api/courses':{courses},'/api/lessons':{lessons},'/api/bundles':{bundles:[]},
   '/api/content':{},'/api/media':{assets:{}},
   '/api/admin/overview':{users:[],orders:[],mentorships:[],courses,lessons},
   '/api/admin/media':{slots:[slot]}
  };
  if(path==='/api/admin/media/school_contact'&&route.request().method()==='PATCH'){
   writes++;const body=route.request().postDataJSON();Object.assign(slot,body);
   return route.fulfill({json:{ok:true,slot:slot.key,asset:body.url?{...body,type:'link'}:null}});
  }
  if(Object.hasOwn(data,path))return route.fulfill({json:data[path]});
  return route.fulfill({status:503,json:{error:'Unavailable in isolated UI fixture'}});
 });
 await page.goto('/#/account');
 await page.locator('[data-tab="admin"]').click();
 await expect(page.locator('#adminLessonCourse')).toBeVisible();
 await page.locator('#adminLessonCourse').selectOption('701');
 await expect(page.locator('#adminLessonList .admin-edit-lesson:visible')).toHaveCount(1);
 await expect(page.locator('#admin-lesson-detail-711 summary')).toContainText('2 tutorials');
 await page.locator('#adminLessonStatus').selectOption('missing-video');
 await expect(page.locator('#adminLessonList .admin-edit-lesson:visible')).toHaveCount(0);
 await page.locator('#adminLessonStatus').selectOption('all');
 await page.locator('#admin-lesson-detail-711 summary').click();
 await page.locator('#admin-lesson-detail-711 [name="title"]').fill('Unsaved working title');
 const form=page.locator('[data-media-slot="school_contact"]');
 await expect(form).toBeAttached();
 await form.locator('xpath=..').locator('summary').click();
 await form.locator('[name="url"]').fill('https://example.org/contact');
 await form.locator('button[type="submit"]').click();
 await expect(form.locator('.media-save-result')).toHaveText('Saved');
 await expect(page.locator('#adminLessonCourse')).toHaveValue('701');
 await expect(page.locator('#admin-lesson-detail-711 [name="title"]')).toHaveValue('Unsaved working title');
 expect(writes).toBe(1);
});
