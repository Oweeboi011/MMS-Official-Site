import { expect, test } from '@playwright/test';

test('skip link is the first tab stop and moves focus to main', async ({ page }) => {
  await page.goto('/about/history');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('main').first()).toBeFocused();
});

test('moving to another page puts focus on its heading', async ({ page }) => {
  await page.goto('/');
  await page.goto('/about/history'); // full load: no focus move expected
  await page.getByRole('link', { name: 'credits', exact: true }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Credits' })).toBeFocused();
});
