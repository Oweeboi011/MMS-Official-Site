import { expect, test } from '@playwright/test';

test('home loads with hero and nav', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
  await expect(page.locator('.preview-banner')).toHaveCount(0); // preview banner off since 2026-12-09
});

test('deep link renders a subpage (SPA rewrite works)', async ({ page }) => {
  await page.goto('/about/history');
  await expect(page.getByRole('heading', { name: 'Three decades on the trail.' })).toBeVisible();
});

test('sportfest scoreboard asks signed-out visitors to sign in', async ({ page }) => {
  await page.goto('/activities/sportfest');
  await expect(page.getByText(/for signed-in members/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Overall standings' })).toHaveCount(0);
});

test('credits page has a heading', async ({ page }) => {
  await page.goto('/credits');
  await expect(page.getByRole('heading', { level: 1, name: 'Credits' })).toBeVisible();
});

// 100 from the static fallback, 200 once the live weekly list loads (ADR 0015): the count isn't the point.
test('mountains table pages through the peaks', async ({ page }) => {
  await page.goto('/explore/mountains');
  await page.waitForLoadState('networkidle'); // the live list replaces the fallback (and resets paging) when it lands
  await expect(page.getByText(/^1–20 of (100|200)$/)).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText(/^21–40 of (100|200)$/)).toBeVisible();
});

test('committee tasks asks signed-out visitors to sign in', async ({ page }) => {
  await page.goto('/admin/tasks');
  await expect(page.getByText('Sign in to see the committee tasks.')).toBeVisible();
});

for (const [path, title] of [
  ['/', 'MMS | Metropolitan Mountaineering Society'],
  ['/search', 'Find a page | MMS'],
  ['/credits', 'Credits | MMS'],
  ['/privacy', 'Privacy Notice | MMS'],
  ['/no-such-page', 'Page not found | MMS'],
] as const) {
  test(`${path} has its own tab title`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
  });
}

// Cloudflare applies public/_headers; the local preview server does not, so these run against the deployed site only.
test.describe('response headers', () => {
  // Skipped locally on purpose: no Cloudflare in front of the preview server.
  test.skip(({ baseURL }) => !baseURL || /localhost|127\.0\.0\.1/.test(baseURL), 'needs Cloudflare');

  test('sends HSTS', async ({ request }) => {
    expect((await request.get('/')).headers()['strict-transport-security']).toMatch(/max-age=\d{7,}/);
  });

  for (const [path, cache] of [['/', /max-age=0/], ['/manifest.webmanifest', /max-age=\d+/], ['/icons/icon-192.png', /max-age=\d+/]] as const) {
    test(`${path} has an explicit cache policy`, async ({ request }) => {
      expect((await request.get(path)).headers()['cache-control']).toMatch(cache);
    });
  }
});

// The CSP has no 'unsafe-inline' for styles. Sign-in (reCAPTCHA / App Check, Firebase) and the admin pages (the sitemap
// graph) are where an inline style would break; signed out they still load those scripts. Local preview has no CSP header.
for (const path of ['/account/sign-in', '/admin', '/admin/sitemap']) {
  test(`${path} loads with no CSP violations`, async ({ page }) => {
    const violations: string[] = [];
    // Our policy is enforced; "report-only" notices are Google's own, from inside its reCAPTCHA frame.
    page.on('console', (m) => { if (!/report-only/i.test(m.text()) && /Content Security Policy|violates the following/i.test(m.text())) violations.push(m.text().slice(0, 160)); });
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(violations).toEqual([]);
  });
}
