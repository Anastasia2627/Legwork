import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
test('student library keeps access tabs visible on a 320px viewport',async({page})=>{
 await page.setViewportSize({width:320,height:650});
 const signup=await page.request.post('/api/auth/register',{data:{name:'Library UX',email:'library-'+randomUUID()+'@example.com',password:'LibraryTestPass!42',language:'en'}});
 expect(signup.ok()).toBeTruthy();
 await page.goto('/#/account?tab=lessons');
 const segments=page.locator('#studentLibraryMount .student-library-segment');
 await expect(segments).toBeVisible();
 await expect(segments.locator('[data-library-filter=all]')).toHaveAttribute('aria-pressed','true');
 await segments.locator('[data-library-filter=free]').click();
 await expect(segments.locator('[data-library-filter=free]')).toHaveAttribute('aria-pressed','true');
 await expect(segments.locator('[data-library-filter=free]')).toBeFocused();
 await segments.locator('[data-library-filter=purchased]').click();
 await expect(segments.locator('[data-library-filter=purchased]')).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});
