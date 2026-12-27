import {test,expect} from '@playwright/test';

async function studentFixture(page){
 const user={id:88,role:'student',name:'Test Student'};
 const course={id:1,title:'Legwork Lab',slug:'legwork-lab',description:'Practice',price:16000,guru_price:48000};
 const lesson=(id,title)=>({id,title,course_id:1,kind:'Tutorial',level:'Beginner',duration:15,completed:true,homework_url:'',free:false,playback_ready:true,video_available:true,content:{}});
 const current=lesson(1,'First class'),reviewed=lesson(2,'Second class'),locked={...lesson(3,'Locked class'),course_id:2};
 const review={lesson_id:2,title:reviewed.title,approved:true,feedback:'Keep your leg straight.',reviewed_at:'2026-12-11'};
 for(const [path,json] of Object.entries({
  '/api/me':{user},'/api/account/activity':{ok:true},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[current,reviewed,locked]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]},'/api/media':{assets:{}},
  '/api/dashboard':{enrollments:[{...course,tier:'guru'}],lessonAccess:[],progress:[{lesson_id:1,completed:true,homework_url:''},{lesson_id:2,completed:true,homework_url:'https://example.org/reviewed'}],mentorships:[],orders:[]},
  '/api/account/achievements':{streak:0,badges:[],completed:2},'/api/account/homework-reviews':{reviews:[review]},'/api/account/email-status':{verified:true,verification_required:false}
 }))await page.route('**'+path,r=>r.fulfill({json}));
 const model=(lesson,tier)=>({lesson,course:{...course,tier},syllabus:[{...lesson,accessible:true}]});
 await page.route('**/api/learning/1',r=>r.fulfill({json:model(current,'guru')}));
 await page.route('**/api/learning/2',r=>r.fulfill({json:model({...reviewed,homework_url:'https://example.org/reviewed',teacher_feedback:review.feedback,approved:true},'guru')}));
 await page.route('**/api/learning/3',r=>r.fulfill({status:403,json:{error:'No lesson access'}}));
 await page.route('**/api/learning/4',r=>r.fulfill({json:model(lesson(4,'Independent class'),'self')}));
 return {current,reviewed,review};
}

test('Dashboard, pending homework and feedback links open and focus the assignment',async({page})=>{
 const {current,reviewed,review}=await studentFixture(page);
 const check=async(id,title)=>{
  await expect(page).toHaveURL(new RegExp('#/study/'+id+'\\?tab=homework$'));
  await expect(page.locator('.study-title')).toHaveText(title);
  const tab=page.getByRole('tab',{name:'Homework'});
  await expect(tab).toHaveAttribute('aria-selected','true');
  await expect(tab).toBeFocused();
  await expect(page.locator('#homeworkUrl')).toBeVisible();
 };
 await page.goto('/#/account?tab=overview');
 await page.locator('a[href="#/study/1?tab=homework"]').click();
 await check(1,current.title);
 await page.goto('/#/account?tab=homework');
 await page.locator('.homework-row[data-homework-id="1"]').click();
 await page.locator('#homeworkSheet .homework-detail-link[href="#/study/1?tab=homework"]').click();
 await check(1,current.title);
 await page.goto('/#/account?tab=homework');
 await page.locator('.homework-feedback-card[data-homework-id="2"]').click();
 await page.locator('#homeworkSheet .homework-detail-link[href="#/study/2?tab=homework"]').click();
 await check(2,reviewed.title);
 await expect(page.locator('.study-feedback')).toContainText(review.feedback);
});

test('Homework entry keeps the access gate, default tab and unsaved draft guard',async({page})=>{
 await studentFixture(page);
 const playbackRequests=[];
 page.on('request',request=>{if(new URL(request.url()).pathname.endsWith('/playback'))playbackRequests.push(request.url());});
 await page.route('**/api/progress/1',route=>route.fulfill({json:{ok:true,completed:true,homework_url:route.request().postDataJSON().homework_url}}));
 await page.goto('/#/study/3?tab=homework');
 await expect(page).toHaveURL(/#\/lesson\/3$/);
 await expect(page.locator('.lesson-detail-purchase h1')).toHaveText('Locked class');
 await expect(page.locator('.study-content,iframe')).toHaveCount(0);
 await expect(page.locator('#homeworkUrl')).toHaveCount(0);
 await page.goto('/#/study/4?tab=homework');
 await expect(page.getByRole('tab',{name:'Lesson'})).toHaveAttribute('aria-selected','true');
 await expect(page.getByRole('tab',{name:'Homework'})).toHaveCount(0);
 await page.goto('/#/study/1');
 await expect(page.getByRole('tab',{name:'Lesson'})).toHaveAttribute('aria-selected','true');
 await page.goto('/#/study/1?tab=homework');
 const input=page.locator('#homeworkUrl');
 await input.fill('https://example.org/heights');
 await page.getByRole('button',{name:'Save homework link'}).click();
 await expect(page.locator('.study-homework .study-save-status')).toHaveText('Homework link saved');
 await input.fill('https://example.org/unsaved');
 page.once('dialog',async dialog=>await dialog.dismiss());
 await page.getByRole('link',{name:'My library'}).click();
 await expect(page).toHaveURL(/#\/study\/1\?tab=homework$/);
 await expect(input).toHaveValue('https://example.org/unsaved');
 await expect(page.getByRole('tab',{name:'Homework'})).toHaveAttribute('aria-selected','true');
 expect(playbackRequests).toEqual([]);
});
