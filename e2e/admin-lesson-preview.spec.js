import {selectStudioNav} from './helpers/studio-nav.js';
import {test,expect} from '@playwright/test';

async function openStaff(page){
 await page.route('https://**',route=>route.abort());
 await page.goto('/#/login');
 await page.locator('#authForm [name="email"]').fill('Admin');
 await page.locator('#authForm [name="password"]').fill('LegworkTestAdminPassword-2026-only');
 await page.locator('#authForm button[type="submit"]').click();
 await expect(page).toHaveURL(/#\/admin\/overview$/);
 await expect(page.locator('#adminMount')).toBeVisible();
 await selectStudioNav(page,'[data-studio-tab="school"]');
 await expect(page.locator('#adminLessonSearch')).toBeVisible();
}
async function openFullPreview(page){
 await page.locator('#adminLessonSearch').fill('Knee Circle');
 const row=page.locator('#adminLessonList .admin-edit-lesson:visible').first();
 await row.locator(':scope > summary').click();
 const form=row.locator('form[data-lesson-full]'),preview=form.locator('[data-preview-root]');
 await form.locator('details').filter({has:page.locator('[data-preview-root]')}).locator(':scope > summary').click();
 await expect(preview).toBeVisible();return {row,form,preview};
}

test('Unsaved full lesson preview changes with title, price and video, with no uploads',async({page})=>{
 let imageUploads=0,lessonWrites=0;
 page.on('request',request=>{if(request.url().includes('/api/admin/image-upload'))imageUploads++;if(/\/api\/admin\/lessons(?:\/|$)/.test(request.url())&&request.method()!=='GET')lessonWrites++});
 await openStaff(page);
 const {form,preview}=await openFullPreview(page);
 await form.locator('[name=free]').uncheck();await form.locator('[name=price]').fill('15.00');
 await expect(preview.locator('[data-preview-price]')).toHaveText('$15.00');

 const title='<b>Safe preview title</b>';
 await form.locator('[name="title"]').fill(title);
 await expect(preview.locator('[data-preview-title]')).toHaveText(title);
 await expect(preview.locator('b')).toHaveCount(0);
 await form.locator('[name="price"]').fill('22.50');
 await expect(preview.locator('[data-preview-price]')).toHaveText('$22.50');
 await form.locator('[name="duration"]').fill('45');
 await expect(preview.locator('[data-preview-meta]')).toContainText('45 min');
 await form.locator('[name="free"]').check();
 await expect(preview.locator('[data-preview-price]')).toHaveText('FREE');
 await form.locator('[name="video_url"]').fill('https://youtu.be/abcdefghijk');
 const video=preview.locator('[data-preview-video-link]');
 await expect(video).toBeVisible();
 await expect(video).toHaveAttribute('href','https://www.youtube.com/watch?v=abcdefghijk');
 await expect(preview.locator('iframe')).toHaveCount(0);

 await form.locator('[name="video_url"]').fill('https://youtube.com.evil.example/watch?v=abcdefghijk');
 await expect(video).toBeHidden();
 await expect(preview.locator('[data-preview-video]')).toContainText('Invalid YouTube link');
 await expect.poll(()=>imageUploads).toBe(0);expect(lessonWrites).toBe(0);
});

test('Cover preview accepts a local image, removes it without saving and keeps URL input',async({page})=>{
 let uploads=0,lessonWrites=0;
 page.on('request',request=>{if(request.url().includes('/api/admin/image-upload'))uploads++;if(/\/api\/admin\/lessons(?:\/|$)/.test(request.url())&&request.method()!=='GET')lessonWrites++});
 await openStaff(page);
 await page.locator('[data-studio-add-lesson]').click();
 const form=page.locator('#quickLessonForm'),cover=form.locator('[data-quick-cover-image]');
 await expect(cover).toBeHidden();
 // One-pixel PNG; no customer photo or licensed image is used in test.
 await form.locator('[name="upload_image"]').setInputFiles({
  name:'test-cover.png',mimeType:'image/png',
  buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLajwAAAABJRU5ErkJggg==','base64')
 });
 await expect(cover).toBeVisible();
 await expect(cover).toHaveAttribute('src',/^data:image\/png;base64,/);
 await expect(form.locator('[name=cover_url]')).toHaveValue('');
 await expect.poll(()=>uploads).toBe(0);
 await form.locator('[name="upload_image"]').setInputFiles([]);
 await expect(cover).toBeHidden();
 await expect(form.locator('[data-quick-cover-placeholder]')).toBeVisible();
 await expect.poll(()=>uploads).toBe(0);expect(lessonWrites).toBe(0);
});

test('Existing lesson editor shows preview without fetching a protected video',async({page})=>{
 await openStaff(page);
 const {row,form}=await openFullPreview(page);
 const original=await form.locator('[name="title"]').inputValue();
 await expect(form.locator('[data-preview-title]')).toHaveText(original);
 await form.locator('[name="title"]').fill('Updated preview - not saved');
 await expect(form.locator('[data-preview-title]')).toHaveText('Updated preview - not saved');
 await expect(form.locator('[data-preview-root] iframe')).toHaveCount(0);
 await expect(form.locator('.studio-unsaved-status')).toBeVisible();
 page.once('dialog',dialog=>dialog.accept());
 await page.reload();
 await expect(page).toHaveURL(/#\/admin\/school$/);
 await selectStudioNav(page,'[data-studio-tab="school"]');
 await page.locator('#adminLessonSearch').fill('Knee Circle');
 const rowAfter=page.locator('#adminLessonList .admin-edit-lesson:visible').first();
 await rowAfter.locator(':scope > summary').click();
 await expect(rowAfter.locator('[name="title"]')).toHaveValue(original);
});
