import {test,expect} from '@playwright/test';
import {mockUsefulCatalog} from './helpers/compact-catalog-fixture.js';

test('Classes follow reference structure without a grid of promotional panels',async({page})=>{
 await mockUsefulCatalog(page);await page.setViewportSize({width:1280,height:900});
 await page.goto('/#/shop');
 await expect(page.locator('.shop-heading h1')).toHaveText('Video lessons');
 await expect(page.locator('.shop-category-links')).toBeVisible();
 expect(await page.locator('.shop-promo').count()).toBe(0);
 await expect(page.locator('.shop-sidebar')).toBeHidden();
 await expect(page.locator('#shopFiltersToggle')).toBeVisible();
 await page.locator('#shopFiltersToggle').click();await expect(page.locator('.shop-sidebar')).toHaveAttribute('aria-modal','true');await page.keyboard.press('Escape');await expect(page.locator('.shop-sidebar')).toBeHidden();
 await expect(page.locator('.shop-catalog #shopSearch')).toBeVisible();
 await expect(page.locator('.shop-results-grid .public-catalog-card').first()).toBeVisible();
 await expect(page.locator('[data-shop-view]')).toHaveCount(0);
 await expect(page.locator('.shop-results-grid')).toHaveCount(1);
 await expect(page.locator('.shop-faq')).toBeAttached();
 await expect(page.locator('.shop-results-grid')).not.toHaveClass(/is-list/);
});

test('Mobile Classes drawer, filter selection, and Escape work',async({page})=>{
 await mockUsefulCatalog(page);await page.setViewportSize({width:375,height:812});
 await page.goto('/#/shop');
 await expect(page.locator('#shopFiltersToggle')).toBeVisible();
 await page.locator('#shopFiltersToggle').click();
 await expect(page.locator('#shopFilterPanel')).toHaveClass(/is-open/);
 await expect(page.locator('#shopFilterShade')).not.toBeHidden();
 await page.keyboard.press('Escape');
 await expect(page.locator('#shopFilterPanel')).not.toHaveClass(/is-open/);
 await page.locator('#shopFiltersToggle').click();
 await page.locator('#shopFilterPanel [data-shop-filter="category"][data-shop-value="Legwork"]').click();
 await expect(page).toHaveURL(/category=Legwork/);
 await expect(page.locator('.shop-results-grid .public-catalog-card').first()).toBeVisible();
 await expect(page.locator('#shopFilterShade')).not.toBeHidden();
 await expect(page.locator('#shopFilterPanel [data-shop-filter="category"][data-shop-value="Legwork"]')).toBeFocused();
 await page.locator('#shopFilterPanel [data-shop-filter="kind"][data-shop-value="Element"]').click();
 await expect(page).toHaveURL(/kind=Element/);
 await expect(page.locator('#shopFilterPanel')).toHaveClass(/is-open/);
 await page.locator('#shopFiltersClose').click();
 await expect(page.locator('#shopFilterShade')).toBeHidden();
});

test('Classes remain within screen widths',async({page})=>{
 for(const width of [320,375,768,1280]){
  await page.setViewportSize({width,height:850});
  await page.goto('/#/shop');
  const overflow=await page.evaluate(()=>Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)-innerWidth);
  expect(overflow,'Shop overflow at '+width).toBeLessThanOrEqual(2);
 }
});
