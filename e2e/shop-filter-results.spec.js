import {test,expect} from '@playwright/test';
import {mockUsefulCatalog} from './helpers/compact-catalog-fixture.js';

test('filter results action stays visible and matches the catalog count',async({page},testInfo)=>{
 await mockUsefulCatalog(page);await page.setViewportSize({width:320,height:620});
 await page.goto('/#/shop');
 const toggle=page.locator('#shopFiltersToggle'),panel=page.locator('#shopFilterPanel');
 const count=page.locator('.shop-catalog-count'),results=panel.getByRole('button',{name:/View results/});
 await toggle.click();
 await expect(panel).toBeVisible();
 await expect(results).toBeInViewport({ratio:0.98});
 const filter=panel.locator('[data-shop-filter=duration][data-shop-value="10"]');
 await filter.click();
 await expect(filter).toHaveAttribute('aria-pressed','true');
 await expect(filter).toBeFocused();
 const n=(await count.textContent()).match(/^\d+/)[0];
 await expect(results).toHaveText('View results ('+n+')');
 await expect(results).toBeInViewport({ratio:0.98});
 await results.press('Enter');
 await expect(panel).toBeHidden();
 await expect(toggle).toBeFocused();
 await expect(count).toHaveText(new RegExp('^'+n+' '));
});
