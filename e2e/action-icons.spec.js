import {test,expect} from '@playwright/test';
test('Password visibility uses an accessible eye inside the field, without changing submit',async({page})=>{
 await page.goto('/#/login');
 const field=page.locator('#authForm input[name=password]'),toggle=page.locator('.auth-password-toggle');
 await expect(toggle.locator('svg.lucide-eye')).toBeVisible();
 await expect(toggle).toHaveAccessibleName('Show password');
 await field.fill('TestPassword123!');
 await toggle.click();
 await expect(field).toHaveAttribute('type','text');
 await expect(toggle.locator('svg.lucide-eye-off')).toBeVisible();
 await expect(toggle).toHaveAccessibleName('Hide password');
 await toggle.click();
 await expect(field).toHaveAttribute('type','password');
 await expect(toggle.locator('svg.lucide-eye')).toBeVisible();
 await expect(toggle).toHaveAccessibleName('Show password');
 await expect(toggle).toHaveAttribute('aria-pressed','false');
 await expect(page.locator('#authForm button[type=submit]')).not.toHaveAttribute('data-action-icon',/.+/);
 const geometry=await toggle.evaluate(el=>{const r=el.getBoundingClientRect(),parent=el.parentElement.getBoundingClientRect();return {w:r.width,h:r.height,inside:r.left>=parent.left-1&&r.right<=parent.right+1&&r.top>=parent.top-1&&r.bottom<=parent.bottom+1}});
 expect(geometry.inside).toBe(true);expect(geometry.w).toBeGreaterThanOrEqual(44);expect(geometry.h).toBeGreaterThanOrEqual(44);
});
test('Search icon survives catalog re-render and keeps its accessible name',async({page})=>{
 await page.goto('/#/shop');
 const search=page.locator('.catalog-search-field'),input=page.locator('#shopSearch');
 await expect(search.locator('svg.lucide-search')).toHaveAttribute('aria-hidden','true');
 await expect(input).toHaveAccessibleName('Search classes by name or hashtag');
 await expect(page.locator('[data-shop-view]')).toHaveCount(0);
 await page.locator('#shopSearch').fill('Knee Circle');
 await expect(page).toHaveURL(/q=Knee/);
 await expect(page.locator('.shop-results-grid .public-catalog-card')).toHaveCount(1);
 await expect(search.locator('svg.lucide-search')).toHaveAttribute('aria-hidden','true');
 await expect(input).toHaveAccessibleName('Search classes by name or hashtag');
 await page.locator('#shopSearchClear').click();
 await expect(page).not.toHaveURL(/\bq=/);
 await expect(input).toHaveAccessibleName('Search classes by name or hashtag');
});

test('Shared icon rules cover dynamic controls without replacing primary actions or menu text',async({page})=>{
 await page.goto('/#/login');
 await page.locator('#authForm').waitFor();
 const root=await page.evaluate(()=>{
  const root=document.createElement('section');root.id='icon-fixture';
  root.innerHTML='<button type="button" class="hidden" data-history-refresh>Refresh</button><button type="button" data-media-view="grid">Grid</button><button type="button" data-move="up" aria-label="Move video up">↑</button><button type="button" data-copy-certificate="x">Copy verification link</button><button type="button" data-preview-device="mobile" aria-pressed="false">Mobile</button><button type="button" data-revoke-certificate="x">Revoke certificate</button><button type="button" id="studyRepeat" aria-pressed="false">Repeat later</button><div class="studio-commerce-menu"><button type="button" data-edit-student="1">Edit</button><button type="button">Delete</button></div><button role="tab" type="button">Overview</button><form><button type="submit" class="btn btn-red">Save changes</button></form>';
  document.body.append(root);return root.id;
 });
 const f=page.locator('#'+root);
 for(const [sel,icon,mode] of [
  ['[data-media-view]','layout-grid','compact'],['[data-move]','arrow-up','compact'],
  ['[data-copy-certificate]','copy','compact'],['[data-preview-device]','smartphone','compact'],
  ['[data-revoke-certificate]','shield-x','label'],['[data-edit-student]','pencil','label'],
  ['.studio-commerce-menu button:last-child','trash-2','label'],['#studyRepeat','rotate-ccw','compact']
 ]){
  await expect(f.locator(sel)).toHaveAttribute('data-action-icon',icon);
  await expect(f.locator(sel)).toHaveAttribute('data-action-icon-mode',mode);
 }
 await expect(f.locator('[data-history-refresh]')).toBeHidden();
 await expect(f.locator('[data-copy-certificate]')).toHaveAccessibleName('Copy verification link');
 await expect(f.locator('[data-edit-student]')).toHaveAccessibleName('Edit');
 await expect(f.locator('[role=tab]')).not.toHaveAttribute('data-action-icon',/.+/);
 await expect(f.locator('form button')).not.toHaveAttribute('data-action-icon-mode','compact');
 await f.locator('#studyRepeat').evaluate(el=>{el.setAttribute('aria-pressed','true');el.textContent='Marked for repeat'});
 await expect(f.locator('#studyRepeat')).toHaveAttribute('data-action-icon','check');
});
