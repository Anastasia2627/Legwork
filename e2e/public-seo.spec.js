import {test,expect} from '@playwright/test';

test('Direct editorial routes expose localized canonical metadata and crawlable links',async({page})=>{
 const response=await page.goto('/es');
 expect(response.status()).toBe(200);
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href',/\/es$/);
 await expect(page.locator('link[hreflang="en"]')).toHaveAttribute('href',/\/$/);
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content','noindex,nofollow');
 await expect(page.locator('#nav a[data-i18n="mentorship"]')).toHaveAttribute('href','/es/mentorship');
 await page.goto('/');
 await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href',/\/$/);
 await expect(page.locator('link[hreflang="es"]')).toHaveAttribute('href',/\/es$/);
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content','noindex,nofollow');
 await expect(page).toHaveURL(/\/$/);
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 // A single published course intentionally redirects the directory to its canonical program.
 await page.route('**/api/courses',route=>route.fulfill({json:{courses:[{id:1,slug:'legwork-lab',title:'Legwork Lab',price:16000,guru_price:48000}]}}));
 await page.goto('/courses');
 await expect(page.locator('.lab-course-identity')).toHaveText('Legwork Lab');
 await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href',/\/course$/);
 await expect(page.locator('link[hreflang="es"]')).toHaveAttribute('href',/\/es\/course$/);
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content','noindex,nofollow');
 await page.goto('/#/login');
 await expect(page.locator('#authForm')).toBeVisible();
 await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
 await expect(page.locator('script#publicSeoSchema')).toHaveCount(0);
});

test('Preview robots, sitemap and unknown course status remain closed',async({request})=>{
 const robots=await request.get('/robots.txt');
 expect(await robots.text()).toContain('Disallow: /');
 expect((await request.get('/sitemap.xml')).status()).toBe(404);
 expect((await request.get('/course/not-a-published-course')).status()).toBe(404);
 const alias=await request.get('/course/legwork-lab',{maxRedirects:0});
 expect(alias.status()).toBe(301);
 expect(alias.headers().location).toBe('/course');
});

for(const [path,heading] of [['/shop','Online pole dance video classes'],['/es/shop','Videoclases de pole dance en línea']])test('Catalog metadata agrees before and after hydration: '+path,async({page,request})=>{
 const html=await (await request.get(path)).text();
 const title=html.match(/<title>([^<]+)<\/title>/)[1],description=html.match(/<meta name="description" content="([^"]+)"/)[1];
 await page.goto(path);await expect(page.locator('#app h1')).toHaveText(heading);expect(html).toContain('<h1>'+heading+'</h1>');
 await expect(page).toHaveTitle(title.replaceAll('&amp;','&'));await expect(page.locator('meta[name="description"]')).toHaveAttribute('content',description.replaceAll('&amp;','&'));
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content','noindex,nofollow');
});
