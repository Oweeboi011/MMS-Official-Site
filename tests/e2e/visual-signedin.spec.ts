import { expect, test } from '@playwright/test';
import { putDoc, seedAccount, signIn, str } from './emulator';

// The tracker and an admin list with fixed records, signed in as an admin, in both themes on a phone and a desktop.
const EMAIL = 'visual@example.test';
const pages = { tracker: '/admin/tasks', users: '/admin/users', gear: '/gear' };
const sizes = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } };
const at = { timestampValue: '2026-01-15T02:00:00Z' };

test.beforeAll(async () => {
  const uid = await seedAccount(EMAIL, 'admin', 'Visual Admin').catch(() => ''); // '' = a retry: already seeded
  if (!uid) return;
  const task = { committee: str('execom'), ownerUid: str(uid), ownerName: str('Visual Admin'), startDate: str('2026-01-10'), notes: str(''), checklist: str(''), repeat: str(''), link: str(''), updatedAt: at, updatedByName: str('Visual Admin') };
  await putDoc('tasks/visual-1', { ...task, title: str('Book the venue'), status: str('todo'), priority: str('high'), dueDate: str('2099-01-20') });
  await putDoc('tasks/visual-2', { ...task, title: str('Print the permits'), status: str('done'), priority: str('normal'), dueDate: str('2026-01-20') });
  await putDoc('gear/visual-1', { name: str('Tent, 4 persons'), total: { integerValue: '3' }, holders: { arrayValue: { values: [{ mapValue: { fields: { uid: str(uid), name: str('Visual Admin'), qty: str('1') } } }] } } });
});

for (const colorScheme of ['light', 'dark'] as const) {
  for (const [size, viewport] of Object.entries(sizes)) {
    test.describe(`${colorScheme} ${size}`, () => {
      test.use({ colorScheme, viewport });
      test('signed-in pages', async ({ page }) => {
        await signIn(page, EMAIL);
        for (const [name, path] of Object.entries(pages)) {
          await page.goto(path);
          await expect(page.getByText({ tracker: 'Book the venue', users: EMAIL, gear: 'Tent, 4 persons' }[name] ?? '').filter({ visible: true }).first()).toBeVisible();
          await page.waitForLoadState('networkidle');
          await expect.soft(page).toHaveScreenshot(`${name}-${colorScheme}-${size}.png`, { animations: 'disabled', fullPage: true });
        }
      });
    });
  }
}
