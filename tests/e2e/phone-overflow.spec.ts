import { expect, test } from '@playwright/test';
import { publicPaths } from '../../tools/sitemap-plugin';

// No public page may scroll sideways on a phone (wide tables scroll inside their own box).
test.use({ viewport: { width: 390, height: 844 } });

for (const path of publicPaths()) {
  test(`${path} fits a 390 px screen`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const widths = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }));
    expect(widths.page).toBeLessThanOrEqual(widths.screen);
  });
}
