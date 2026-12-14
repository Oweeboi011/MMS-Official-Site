import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Real sign-in against the Auth and Firestore emulators (npm run test:e2e:signedin). Seeding goes straight to the
// emulators' REST APIs, so the app's own rules still decide what the signed-in person can do.
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-mms/databases/openclimbs/documents';
const PASSWORD = 'Test-pass-123';
const stamp = Date.now();

// Manila calendar days, like the app uses, so the due-soon note is on screen when axe runs.
const manilaDay = (plusDays: number) => new Date(Date.now() + plusDays * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });

const str = (v: string) => ({ stringValue: v });

async function seedUser(label: string, groups: string[]): Promise<string> {
  const email = `${label}-${stamp}@example.test`;
  const res = await fetch(`${AUTH}/accounts:signUp?key=demo-key`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }) });
  const { localId } = (await res.json()) as { localId: string };
  const put = (path: string, fields: object) =>
    fetch(`${DOCS}/${path}`, { method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ fields }) });
  const group = { arrayValue: { values: groups.map(str) } };
  await put(`users/${localId}`, { role: str('member'), email: str(email), name: str(label), ...(groups.length ? { groups: group } : {}) });
  if (groups.length) await put(`groupMembers/${localId}`, { name: str(label), groups: group });
  return email;
}

// What the emulator actually holds, so a failed write cannot hide behind text left on the page.
async function storedStatus(title: string): Promise<string> {
  const res = await fetch(`${DOCS}/tasks`, { headers: { Authorization: 'Bearer owner' } });
  const { documents = [] } = (await res.json()) as { documents?: { fields: { title: { stringValue: string }; status: { stringValue: string } } }[] };
  return documents.find((d) => d.fields.title.stringValue === title)?.fields.status.stringValue ?? '(missing)';
}

async function signIn(page: Page, email: string) {
  await page.goto('/admin/tasks');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

// Violations as one readable line each, naming the elements, so a failure says what to fix.
const where = (n: { target: unknown[]; any: { message?: string }[] }) => n.target.join(' ') + ' [' + (n.any[0]?.message ?? '') + ']';

// Transitions are frozen first: axe would otherwise read a colour half-way between two states.
const violations = async (page: Page) => {
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
  const { violations: found } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return found.map((v) => v.id + ': ' + v.help + ' -> ' + v.nodes.map(where).join(' | '));
};

test('an ExeCom member adds, changes and views a task, and the signed-in page passes axe incl. contrast', async ({ page }) => {
  const email = await seedUser('execom', ['execom']);
  await signIn(page, email);
  await page.getByRole('button', { name: 'New task' }).click();
  const form = page.getByRole('dialog'); // the editor is a modal; the filter bar has its own "Owner"
  await form.getByLabel('Title *').fill('Book the venue');
  await form.getByLabel('Owner').selectOption({ label: 'execom' });
  await form.getByLabel('Start').fill(manilaDay(0));
  await form.getByLabel('Due').fill(manilaDay(3));
  await form.getByRole('button', { name: 'Add item' }).click();
  await form.getByLabel('Item 1').fill('Call the hall');
  await form.getByRole('button', { name: 'Save task' }).click();

  const row = page.getByRole('row', { name: /Book the venue/ });
  await expect(row).toBeVisible();
  await expect(row.getByRole('cell', { name: 'execom', exact: true })).toBeVisible();
  await expect(page.getByText('You have 1 task due in the next 7 days.')).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.getByLabel('Status of Book the venue').selectOption('done');
  await expect.poll(() => storedStatus('Book the venue')).toBe('done');
  await page.reload();
  await expect(page.getByLabel('Status of Book the venue')).toHaveValue('done');

  await page.getByRole('button', { name: 'Timeline' }).click();
  await expect(page.getByRole('region', { name: 'Timeline' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Move Book the venue/ })).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.getByRole('button', { name: 'Edit Book the venue' }).click();
  await expect(page.getByRole('region', { name: 'History' })).toContainText('Created');
});

test('a signed-in member without a group is told they have no access', async ({ page }) => {
  const email = await seedUser('plain', []);
  await signIn(page, email);
  await expect(page.getByText(/doesn’t have access to the task tracker/)).toBeVisible();
});

// The dark theme lives in its own PR; until it lands this runs on the light styles and still has to pass.
test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' });

  test('the signed-in tracker keeps WCAG AA contrast in the table, the timeline and the edit form', async ({ page }) => {
    const email = await seedUser('darkexec', ['execom']);
    await signIn(page, email);
    await page.getByRole('button', { name: 'New task' }).click();
    await page.getByLabel('Title *').fill('Dark venue booking');
    await page.getByLabel('Start').fill(manilaDay(0));
    await page.getByLabel('Due').fill(manilaDay(3));
    await page.getByRole('button', { name: 'Add item' }).click();
    await page.getByLabel('Item 1').fill('Call the hall');
    await page.getByRole('button', { name: 'Save task' }).click();
    await expect(page.getByRole('row', { name: /Dark venue booking/ })).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await page.getByRole('button', { name: 'Timeline' }).click();
    await expect(page.getByRole('button', { name: /^Move Dark venue booking/ })).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await page.getByRole('button', { name: 'Edit Dark venue booking' }).click();
    await expect(page.getByRole('region', { name: 'History' })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
});

test('an ExeCom member chats in the committee room, reacts, and the chat passes axe', async ({ page }) => {
  const email = await seedUser('chat', ['execom']);
  await signIn(page, email);
  await expect(page.getByRole('button', { name: 'New task' })).toBeVisible({ timeout: 30_000 });
  await page.goto('/chat');
  await page.getByRole('button', { name: /ExeCom/ }).click();
  const box = page.getByLabel('Message ExeCom');
  await box.fill('Briefing at 7 pm');
  await box.press('Enter');
  await expect(page.locator('.chat-bubble', { hasText: 'Briefing at 7 pm' })).toBeVisible();
  await expect(box).toHaveValue('');
  await page.getByRole('button', { name: 'React' }).click();
  await page.getByRole('button', { name: '🙏' }).click();
  await expect(page.getByRole('button', { name: '🙏 1, yours: remove' })).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.reload();
  await expect(page.locator('.chat-bubble', { hasText: 'Briefing at 7 pm' })).toBeVisible({ timeout: 15_000 });
});

test('an admin opens a climb page, sees its registrants link and edits it in place', async ({ page }) => {
  const email = await seedUser('climbadmin', []);
  const users = (await (await fetch(`${DOCS}/users?pageSize=300`, { headers: { Authorization: 'Bearer owner' } })).json()) as { documents: { name: string; fields: { email: { stringValue: string } } }[] };
  const userPath = users.documents.find((d) => d.fields.email.stringValue === email)!.name.split('/documents/')[1];
  await fetch(`${DOCS}/${userPath}?updateMask.fieldPaths=role`, { method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ fields: { role: str('admin') } }) });
  const id = `e2e-climb-${stamp}`;
  const title = `Mt. Test ${stamp}`;
  await fetch(`${DOCS}/climbs/${id}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { title: str(title), status: str('open'), type: str('minor'), location: str('Rizal'), startDate: { timestampValue: `${manilaDay(30)}T00:00:00+08:00` } } }),
  });
  await signIn(page, email);
  await expect(page.getByRole('button', { name: 'My account' })).toBeVisible();
  await page.goto(`/climbs/${id}`);
  await expect(page.getByRole('link', { name: 'Registrants' })).toHaveAttribute('href', `/admin/climbs/${id}`);
  await page.getByRole('button', { name: 'Edit climb' }).click();
  const editor = page.getByRole('dialog', { name: `Edit ${title}` });
  await expect(editor.getByLabel('Climb name (e.g. Bakun Trilogy) *')).toHaveValue(title);
  await expect(page).toHaveURL(new RegExp(`/climbs/${id}$`));
  await expect(editor.getByRole('button', { name: 'Delete' })).toHaveCount(0);
});

// 1×1 PNG through the real file picker and Storage emulator. No Save: emulator links are http, which the editor rejects.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
test('an admin uploads a GCash QR in Edit climb and sees it', async ({ page }) => {
  const email = await seedUser('qradmin', []);
  const users = (await (await fetch(`${DOCS}/users?pageSize=300`, { headers: { Authorization: 'Bearer owner' } })).json()) as { documents: { name: string; fields: { email: { stringValue: string } } }[] };
  const userPath = users.documents.find((d) => d.fields.email.stringValue === email)!.name.split('/documents/')[1];
  await fetch(`${DOCS}/${userPath}?updateMask.fieldPaths=role`, { method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ fields: { role: str('admin') } }) });
  const id = `e2e-qr-${stamp}`;
  const title = `Mt. QR ${stamp}`;
  await fetch(`${DOCS}/climbs/${id}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { title: str(title), status: str('open'), type: str('minor'), location: str('Rizal'), startDate: { timestampValue: `${manilaDay(30)}T00:00:00+08:00` } } }),
  });
  await signIn(page, email);
  await expect(page.getByRole('button', { name: 'My account' })).toBeVisible();
  await page.goto(`/climbs/${id}`);
  await page.getByRole('button', { name: 'Edit climb' }).click();
  const editor = page.getByRole('dialog', { name: `Edit ${title}` });
  await editor.getByRole('button', { name: /^Fees and payment/ }).click();
  const chooser = page.waitForEvent('filechooser', { timeout: 5000 });
  await editor.getByText('Upload QR code').click();
  await (await chooser).setFiles({ name: 'qr.png', mimeType: 'image/png', buffer: PNG });
  await expect(editor.getByText('✓ QR code uploaded. Save the form to keep it.')).toBeVisible();
  await expect(editor.getByRole('img', { name: 'QR code preview' })).toBeVisible();
});
