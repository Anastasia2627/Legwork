import {test,expect} from '@playwright/test';
test('Lesson actions follow access state and free sign-in retains context',async({page})=>{
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000,description:'Program'};
 const paid={id:2,course_id:1,title:'Paid technique',free:0,price:1500,level:'Beginner',category:'Legwork',kind:'Element',duration:15};
 const free={...paid,id:24,title:'Free demonstration',free:1,price:0};
 let user=null,owned=false;
 for(const [path,data] of Object.entries({'/api/courses':{courses:[course]},'/api/lessons':{lessons:[paid,free]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}},'/api/email/config':{enabled:true,registration_open:true}}))await page.route('**'+path,r=>r.fulfill({json:data}));
 await page.route('**/api/me',r=>r.fulfill({json:{user}}));
 await page.route('**/api/dashboard',r=>r.fulfill({json:{enrollments:[],lessonAccess:owned?[2]:[],progress:[],orders:[],mentorships:[]}}));
 await page.setViewportSize({width:390,height:820});
 await page.goto('/#/lesson/2');
 const panel=page.getByRole('dialog',{name:paid.title});
 await expect(panel.getByRole('button',{name:'Add lesson to bag'})).toBeVisible();
 await expect(panel.getByRole('link',{name:'Already purchased? Sign in'})).toBeVisible();
 await page.goto('/#/lesson/24');
 await expect(page.locator('.auth-continuation')).toContainText('Free demonstration');
 await page.locator('#authForm a[href="#/register"]').click();
 await expect(page.locator('.auth-continuation')).toContainText('No payment required');
 user={id:99,role:'student',name:'Fixture'};
 await page.reload();
 await page.goto('/#/lesson/2');
 await expect(panel.getByRole('button',{name:'Add lesson to bag'})).toBeVisible();
 await expect(panel.getByRole('link',{name:'Already purchased? Sign in'})).toHaveCount(0);
});
test('Password recovery supports independent visibility and clears stale mismatch errors',async({page})=>{
 await page.goto('/#/reset-password/'+ 'a'.repeat(64));
 const form=page.locator('#resetPasswordForm'),password=form.locator('[name=password]'),confirm=form.locator('[name=confirm_password]');
 await password.fill('StrongPasswordOne-2026');
 await confirm.fill('StrongPasswordTwo-2026');
 await form.getByRole('button',{name:'Show password'}).first().click();
 await expect(password).toHaveAttribute('type','text');
 await expect(confirm).toHaveAttribute('type','password');
 await form.locator('button[type=submit]').click();
 await expect(form.locator('[role=alert]')).toContainText('Passwords do not match');
 await confirm.fill('StrongPasswordOne-2026');
 await expect(form.locator('[role=alert]')).toBeHidden();
});

test('Course comparison shows the existing catalog prices and explicit plan choices',async({page})=>{
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000,description:'Program'};
 for(const [path,json] of Object.entries({'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/media':{assets:{}}}))await page.route('**'+path,r=>r.fulfill({json}));
 await page.goto('/#/course#prices');
 const section=page.locator('#prices');
 await expect(section.locator('[data-plan=self]')).toBeVisible();
 await expect(section.locator('[data-plan=guru]')).toBeVisible();
 await expect(section.locator('.single-program-plan').filter({has:section.locator('[data-plan=self]')})).toContainText('$160');
 await expect(section.locator('.single-program-plan').filter({has:section.locator('[data-plan=guru]')})).toContainText('$480');
});
