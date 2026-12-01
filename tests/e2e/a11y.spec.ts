import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { publicPaths } from '../../tools/sitemap-plugin';

// WCAG 2.1 A/AA on every public page (the same route list as sitemap.xml), plus the signed-out gates of the account pages.
const gates = ['/account/sign-in', '/account/content', '/account/tasks', '/account/activities', '/activities/sportfest'];
const pages = [...publicPaths(), ...gates.filter((g) => !publicPaths().includes(g))];

for (const path of pages) {
  test(`no axe violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
  });
}
