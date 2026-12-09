import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
test('direct classroom loads only the selected lesson and defers optional tabs',async({page})=>{
 const data=await (await page.request.get('/api/lessons')).json();const free=data.lessons.find(l=>l.free);expect(free).toBeTruthy();
 const signup=await page.request.post('/api/auth/register',{data:{name:'Lazy study test',email:'lazy-'+randomUUID()+'@example.com',password:'LazyStudyTestPass!42',language:'en'}});expect(signup.ok()).toBeTruthy();
 const requests=[];page.on('request',r=>{const path=new URL(r.url()).pathname;if(path.startsWith('/api/'))requests.push(path)});
 await page.goto('/#/study/'+free.id);await expect(page.locator('.study-tabs')).toBeVisible();
 expect(requests).toContain('/api/learning/'+free.id);
 for(const path of ['/api/courses','/api/lessons','/api/bundles','/api/content','/api/media','/api/learning/'+free.id+'/materials','/api/learning/'+free.id+'/notes'])expect(requests).not.toContain(path);
 await page.locator('#study-tab-button-materials').click();await expect.poll(()=>requests.filter(x=>x==='/api/learning/'+free.id+'/materials').length).toBe(1);
 await page.locator('#study-tab-button-notes').click();await expect.poll(()=>requests.filter(x=>x==='/api/learning/'+free.id+'/notes').length).toBe(1);
 await expect(page.locator('#studyPrivateNote')).toBeEnabled();
 await page.locator('#study-tab-button-overview').click();await page.locator('#study-tab-button-notes').click();expect(requests.filter(x=>x==='/api/learning/'+free.id+'/notes')).toHaveLength(1);
});
