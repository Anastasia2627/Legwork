import {test,expect} from '@playwright/test';

test('Public photos do not link out to the image source',async({page})=>{
 const course={id:1,slug:'legwork-lab',title:'Legwork Lab',description:'Course',active:1,price:16000,guru_price:36000};
 const photo={type:'image',url:'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%22100%22%20height=%22150%22/%3E',alt:'Course cover',credit:'Studio photographer',source_url:'https://example.invalid/photo-source'};
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  const data={'/api/me':{user:null},'/api/courses':{courses:[course]},'/api/lessons':{lessons:[]},'/api/bundles':{bundles:[]},'/api/content':{pages:{},documents:{}},'/api/media':{assets:{home_hero_poster:photo}},'/api/mentorship/offers':{offers:[]}};
  return route.fulfill({json:data[path]||{}});
 });
 await page.route('https://poleconvention.com/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150"/>'}));
 await page.goto('/#/');
 await expect(page.locator('.funnel-hero-photo img')).toBeVisible();
 await expect(page.locator('.funnel-hero-photo .photo-credit')).toHaveText('Studio photographer');
 await expect(page.locator('.funnel-hero-photo .photo-credit a,a[href="https://example.invalid/photo-source"]')).toHaveCount(0);
 await page.goto('/#/mentorship');
 await expect(page.locator('.mentor-public-photo .photo-credit')).toContainText('PoleCon');
 await expect(page.locator('.mentor-public-photo .photo-credit a')).toHaveCount(0);
});
