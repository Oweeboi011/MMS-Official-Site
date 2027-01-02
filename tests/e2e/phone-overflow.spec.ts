import { expect, test } from '@playwright/test';
import { publicPaths } from '../../tools/sitemap-plugin';

// No public page may scroll sideways on a phone (wide tables scroll inside their own box).
test.use({ viewport: { width: 390, height: 844 } });

for (const path of publicPaths()) {
  test(`${path} fits 390 px and 320 px screens`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const over = await page.evaluate(() => {
        const screen = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth <= screen) return [];
        const label = (e: Element) => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30) + ' right=' + Math.round(e.getBoundingClientRect().right);
        return [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > screen + 0.5).slice(0, 5).map(label);
      });
      expect(over, `${width} px`).toEqual([]);
    }
  });
}
