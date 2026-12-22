import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Every signed-in page as an admin, on a phone and a desktop: axe, sideways scroll, tap targets, console errors.
// Runs with the emulators (npm run test:e2e:signedin).
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-mms/databases/openclimbs/documents';
const PASSWORD = 'Test-pass-123';
const routes = [
  '/account/climbs', '/account/details', '/account/activities', '/content', '/account/whats-new', '/chat',
  '/admin', '/admin/help', '/admin/insights', '/admin/sportfest', '/admin/sitemap', '/admin/site-content', '/admin/audit', '/admin/users', '/admin/treasurer', '/admin/contacts', '/admin/registrations',
  '/admin/committees', '/admin/tasks', '/admin/climbs/sweep', '/admin/climbs/sweep/sheet',
  '/activities/sportfest', '/community/leaderboards', '/activities/contacts',
];
const viewports = [{ name: 'phone', width: 390, height: 844 }, { name: 'desktop', width: 1280, height: 800 }];

async function seedUser(role: string): Promise<string> {
  const email = `sweep-${Date.now()}@example.test`;
  const res = await fetch(`${AUTH}/accounts:signUp?key=demo-key`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }) });
  const { localId } = (await res.json()) as { localId: string };
  await fetch(`${DOCS}/users/${localId}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { role: { stringValue: role }, email: { stringValue: email }, name: { stringValue: 'Sweep ' + role } } }),
  });
  return email;
}

for (const [role, vp] of ['admin', 'member'].flatMap((r) => viewports.map((v) => [r, v] as const))) {
  test(`signed-in pages as ${role} on a ${vp.name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const email = await seedUser(role);
    await page.goto('/admin/tasks');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('button', { name: 'My account' })).toBeVisible();

    const problems: string[] = [];
    for (const path of routes) {
      const errors: string[] = [];
      const onError = (m: { type(): string; text(): string }) => { if (m.type() === 'error' && !/Failed to load resource|cloudfunctions.net/.test(m.text())) errors.push(m.text().slice(0, 100)); };
      page.on('console', onError);
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const layout = await page.evaluate(() => {
        const de = document.documentElement;
        const name = (e: Element) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 24)} "${(e.textContent ?? '').trim().slice(0, 20)}"`;
        const small = [...document.querySelectorAll('a,button,input,select,textarea')].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && (r.height < 24 || r.width < 24) && !e.closest('.sr-only, p, li, td, th, figcaption, h3, .footer-note, .react-flow__attribution') && !(e as HTMLInputElement).type?.match(/checkbox|radio/);
        }).map(name);
        const wide = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > de.clientWidth + 1 && !e.closest('.table-wrap, .timeline, [class*=scroll]') && getComputedStyle(e).position !== 'fixed').slice(0, 3).map(name);
        return { sideways: de.scrollWidth > de.clientWidth + 1, wide, small, h1: document.querySelectorAll('h1').length };
      });
      page.off('console', onError);
      const axeLine = violations.map((v) => [v.id, 'x' + v.nodes.length, v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')].join(' ')).join(' / ');
      if (violations.length) problems.push(`${path}: axe ${axeLine}`);
      if (layout.sideways) problems.push(`${path}: page scrolls sideways ${layout.wide.join(' ; ')}`);
      if (layout.small.length) problems.push(`${path}: small ${layout.small.join(' ; ')}`);
      if (layout.h1 !== 1) problems.push(`${path}: ${layout.h1} h1`);
      if (errors.length) problems.push(`${path}: console ${errors.join(' | ')}`);
    }
    expect(problems).toEqual([]);
  });
}
