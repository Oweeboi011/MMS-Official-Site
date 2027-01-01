import { expect, test } from '@playwright/test';

// Key signed-out pages in both themes, on a phone and a desktop. The tracker and admin lists need a signed-in account.
const pages = { home: '/', climbs: '/activities/open-climbs', calendar: '/activities/calendar', join: '/membership/join', officers: '/about/leadership', mountains: '/explore/mountains' };
const sizes = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } };

for (const colorScheme of ['light', 'dark'] as const) {
  for (const [size, viewport] of Object.entries(sizes)) {
    test.describe(`${colorScheme} ${size}`, () => {
      test.use({ colorScheme, viewport });
      for (const [name, path] of Object.entries(pages)) {
        test(name, async ({ page }) => {
          await page.goto(path);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          await page.waitForLoadState('networkidle');
          await expect(page).toHaveScreenshot(`${name}-${colorScheme}-${size}.png`, { animations: 'disabled' });
        });
      }
    });
  }
}
