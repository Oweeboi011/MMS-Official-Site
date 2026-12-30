import { expect, test } from '@playwright/test';

// Whatever session the course page lists first: live or sample, the page is the same.
test('an event page prints its title and folded sections, without buttons', async ({ page }) => {
  await page.goto('/training/bmcm');
  const path = await page.locator('main a[href^="/events/"]').first().getAttribute('href');
  await page.goto(path ?? '');
  await expect(page.locator('.climb-main')).toBeVisible();
  const title = await page.getByRole('heading', { level: 1 }).innerText();
  const folded = page.locator('.climb-main details').first();
  await expect(folded).not.toHaveAttribute('open');
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(folded).toHaveAttribute('open');
  await expect(page.locator('.print-only')).toContainText(title);
  await expect(page.locator('.print-only')).toBeVisible();
  await expect(page.locator('.climb-page .btn').first()).toBeHidden();
  // Grids overlap at page breaks, so the page prints as plain blocks.
  await expect(page.locator('.climb-main')).toHaveCSS('display', 'block');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(folded).not.toHaveAttribute('open');
});
