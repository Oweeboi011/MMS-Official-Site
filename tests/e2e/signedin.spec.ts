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

async function seedUser(label: string, groups: string[], role = 'member'): Promise<string> {
  const email = `${label}-${stamp}@example.test`;
  const res = await fetch(`${AUTH}/accounts:signUp?key=demo-key`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }) });
  const { localId } = (await res.json()) as { localId: string };
  const put = (path: string, fields: object) =>
    fetch(`${DOCS}/${path}`, { method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ fields }) });
  const group = { arrayValue: { values: groups.map(str) } };
  await put(`users/${localId}`, { role: str(role), email: str(email), name: str(label), ...(groups.length ? { groups: group } : {}) });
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
  await expect(page.getByRole('button', { name: 'My account' })).toBeVisible();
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

test('an admin explores Site workflow and opens its page guide', async ({ page }) => {
  const email = await seedUser('workflow', [], 'admin');
  await signIn(page, email);
  await page.getByRole('button', { name: 'My account' }).click();
  await page.getByRole('link', { name: 'Site workflow' }).click();
  await expect(page.getByRole('heading', { name: 'Anatomy of the MMS Site' })).toBeVisible();

  const topics = page.getByRole('navigation', { name: 'Workflow topics' });
  await topics.getByRole('button', { name: 'Calendar & publishing' }).click();
  const diagram = page.getByRole('group', { name: 'Event calendar process diagram' });
  await diagram.getByRole('button', { name: /Build the combined schedule/ }).click();
  await expect(page.getByRole('heading', { name: 'Build the combined schedule' })).toBeVisible();
  await expect(page.getByRole('paragraph').filter({ hasText: /upcoming cards, selected day, month grid, and timeline/ })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Animate arrows' }).uncheck();

  await page.setViewportSize({ width: 390, height: 844 });
  await topics.getByRole('button', { name: 'Training', exact: true }).click();
  const bmcm = page.getByRole('group', { name: 'BMCM to full membership process diagram' });
  await bmcm.getByRole('button', { name: /Pay the registration fee/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Submit the proof in My climbs' })).toBeVisible();
  await bmcm.getByRole('button', { name: /Take the oath/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'tick Taken only after the trainee takes the oath' })).toBeVisible();
  await bmcm.getByRole('button', { name: /Become a full-fledged member/ }).click();
  const membership = page.getByRole('region', { name: 'BMCM to full membership' });
  await expect(membership.getByRole('link', { name: 'User accounts' })).toHaveAttribute('href', '/admin/users');

  await page.getByRole('combobox', { name: 'Diagram' }).selectOption({ label: 'Training sessions and climbs' });
  const training = page.getByRole('group', { name: 'Training sessions and climbs process diagram' });
  await training.getByRole('button', { name: /Create the calendar session/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'In the training event editor, select Hike or climb' })).toBeVisible();
  await training.getByRole('button', { name: /Create a Training Climb/ }).click();
  await expect(page.getByRole('paragraph').filter({ hasText: 'Set the climb type to Training.' })).toBeVisible();
  await training.getByRole('button', { name: /TCom audits the training/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Recording formal audit outcomes in the site is planned' })).toBeVisible();

  await topics.getByRole('button', { name: 'Climbs', exact: true }).click();
  const lifecycle = page.getByRole('group', { name: 'Open Climb lifecycle process diagram' });
  await lifecycle.getByRole('button', { name: /Finalize preparation and print the field copy/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Open Print climb-day sheet' })).toBeVisible();
  await page.getByText('Read every step').click();
  const lifecycleSteps = page.getByRole('region', { name: 'Open Climb lifecycle' });
  const registration = lifecycleSteps.getByRole('listitem').filter({ hasText: 'Register a party and submit requirements' });
  await registration.getByRole('button', { name: /View detailed steps: Open Climb registration outcomes/ }).click();
  await expect(page.getByRole('heading', { name: 'Open Climb registration outcomes' })).toBeVisible();
  await page.getByRole('button', { name: /Back to Open Climb lifecycle/ }).click();
  await expect(lifecycle).toBeVisible();
  await lifecycle.getByRole('button', { name: /Prepare the financial report/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Exclude collected MMS income separately when calculating the ExeCom handover' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Diagram' }).selectOption({ label: 'Climb preparation' });
  const preparation = page.getByRole('group', { name: 'Climb preparation process diagram' });
  await preparation.getByRole('button', { name: /Contact the LGU and providers.*Manual/ }).click();
  await expect(page.getByRole('paragraph').filter({ hasText: /The site does not contact them, book services or obtain permits/ })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Suggest saved contacts from earlier climbs' })).toContainText('Automated by the site');

  await topics.getByRole('button', { name: 'Operations', exact: true }).click();
  await page.getByRole('combobox', { name: 'Diagram' }).selectOption({ label: 'Committee discussions' });
  const committee = page.getByRole('group', { name: 'Committee discussions process diagram' });
  await committee.getByRole('button', { name: /Prepare the discussion/ }).click();
  await expect(page.getByRole('region', { name: 'Committee discussions' }).getByRole('link', { name: 'Tasksboard' })).toHaveAttribute('href', '/admin/tasks');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await violations(page)).toEqual([]);

  await topics.getByRole('button', { name: 'Page guide' }).click();
  await page.getByText('Calendar, climbs and training pages', { exact: true }).click();
  const guide = page.getByRole('region', { name: 'Page-by-page guide' });
  await expect(guide.getByRole('link', { name: 'Calendar of Activities' })).toHaveAttribute('href', '/activities/calendar');
});

test('a signed-in session is restored on a public page when local storage is blocked', async ({ page }) => {
  const email = await seedUser('storageblocked', []);
  await signIn(page, email);
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem']) {
      Object.defineProperty(Storage.prototype, method, { value: () => { throw new Error('Storage unavailable'); } });
    }
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'My account' })).toBeVisible();
});

test('a calendar editor publishes and deletes an event without releasing its roster', async ({ page }) => {
  const email = await seedUser('calendar', ['execom']);
  await signIn(page, email);
  await page.goto('/content');
  await page.getByRole('button', { name: 'New entry' }).click();
  await page.getByLabel('Title *').fill('Roster ownership test');
  await page.getByLabel('Date *', { exact: true }).fill('2027-01-19');
  await page.getByLabel('Place', { exact: true }).fill('Training hall');
  await page.getByLabel('Type', { exact: true }).selectOption('training');
  await page.getByLabel('Training course (shows the event on that training page)').selectOption('bmcm');
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  let row = page.getByRole('row', { name: /Roster ownership test/ });
  await expect(row).toBeVisible();
  const firstResponse = await fetch(`${DOCS}/contentEntries`, { headers: { Authorization: 'Bearer owner' } });
  const firstDocs = await firstResponse.json() as { documents: { name: string; fields: { title: { stringValue: string } } }[] };
  const first = firstDocs.documents.find((doc) => doc.fields.title.stringValue === 'Roster ownership test');
  if (!first) throw new Error('Published calendar entry was not stored.');
  const id = first.name.split('/').pop();
  await row.getByRole('button', { name: 'Unpublish' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Take it off the site' }).click();
  await row.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByLabel('Place', { exact: true })).toHaveValue('Training hall');
  const concurrent = await fetch(`${DOCS}/contentEntries/${id}?updateMask.fieldPaths=data.details`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { data: { mapValue: { fields: { details: { stringValue: 'Updated elsewhere' } } } } } }),
  });
  expect(concurrent.ok).toBe(true);
  await page.getByLabel('Title *').fill('Roster ownership test updated');
  await page.locator('form').getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText(/This event changed after you opened it/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await row.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByLabel('Place', { exact: true })).toHaveValue('Training hall');
  await page.getByLabel('Title *').fill('Roster ownership test updated');
  await page.locator('form').getByRole('button', { name: 'Publish', exact: true }).click();
  row = page.getByRole('row', { name: /Roster ownership test updated/ });
  await expect(row).toBeVisible();
  const response = await fetch(`${DOCS}/contentEntries`, { headers: { Authorization: 'Bearer owner' } });
  const { documents = [] } = (await response.json()) as { documents?: { name: string; fields: { title: { stringValue: string }; data: { mapValue: { fields: { rosterId: { stringValue: string }; place: { stringValue: string }; details: { stringValue: string } } } } } }[] };
  const saved = documents.find((doc) => doc.fields.title.stringValue === 'Roster ownership test updated');
  if (!saved) throw new Error('Published calendar entry was not stored.');
  expect(saved.fields.data.mapValue.fields.place.stringValue).toBe('Training hall');
  expect(saved.fields.data.mapValue.fields.details.stringValue).toBe('Updated elsewhere');
  expect(saved.name.split('/').pop()).toBe(id);
  const rosterId = saved.fields.data.mapValue.fields.rosterId.stringValue;
  const ownerUrl = `${DOCS}/eventRosterOwners/${rosterId}`;
  const owner = await fetch(ownerUrl, { headers: { Authorization: 'Bearer owner' } });
  expect((await owner.json()).fields.entryId.stringValue).toBe(id);
  await row.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete entry' }).click();
  await expect(row).toHaveCount(0);
  const retiredOwner = await fetch(ownerUrl, { headers: { Authorization: 'Bearer owner' } });
  expect((await retiredOwner.json()).fields.retired.booleanValue).toBe(true);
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
  const rosterId = `2026-01-01-climb--${id}`;
  await fetch(`${DOCS}/climbs/${id}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { title: str(title), status: str('open'), type: str('minor'), location: str('Rizal'), rosterId: str(rosterId), startDate: { timestampValue: `${manilaDay(30)}T00:00:00+08:00` } } }),
  });
  await fetch(`${DOCS}/eventRosterOwners/${rosterId}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { entryId: str(''), climbId: str(id) } }),
  });
  await signIn(page, email);
  await expect(page.getByRole('button', { name: 'My account' })).toBeVisible();
  await page.goto(`/climbs/${id}`);
  await expect(page.getByRole('link', { name: 'Registrants' })).toHaveAttribute('href', `/admin/climbs/${id}`);
  await page.getByRole('button', { name: 'Edit climb' }).click();
  const editor = page.getByRole('dialog', { name: `Edit ${title}` });
  await expect(editor.getByLabel('Climb name (e.g. Bakun Trilogy) *')).toHaveValue(title);
  await expect(page).toHaveURL(/\/climbs\/mt-test-[\w-]+$/); // its readable address
  await expect(editor.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await editor.getByLabel('Climb name (e.g. Bakun Trilogy) *').fill(`${title} renamed`);
  await editor.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { name: `${title} renamed` })).toBeVisible();
  const stored = await (await fetch(`${DOCS}/climbs/${id}`, { headers: { Authorization: 'Bearer owner' } })).json() as { fields: { rosterId: { stringValue: string } } };
  expect(stored.fields.rosterId.stringValue).toBe(rosterId);
});

test('an admin edits private Training fees without publishing them', async ({ page, request }) => {
  const email = await seedUser('trainingfees', ['tcom'], 'admin');
  const id = `e2e-training-${stamp}`;
  const rosterId = `2026-01-01-m--climb--${id}`;
  const title = `Training fee rehearsal ${stamp}`;
  const headers = { Authorization: 'Bearer owner' };
  const put = async (path: string, fields: object) =>
    expect((await request.patch(`${DOCS}/${path}`, { headers, data: { fields } })).ok()).toBe(true);
  await put(`climbs/${id}`, {
    title: str(title), location: str('Training hall'), type: str('training'), status: str('open'), rosterId: str(rosterId),
    startDate: { timestampValue: `${manilaDay(30)}T00:00:00+08:00` },
  });
  await put(`eventRosterOwners/${rosterId}`, { entryId: str(''), climbId: str(id) });
  await put(`trainingClimbFees/${id}`, {
    fees: { arrayValue: { values: [{ mapValue: { fields: { label: str('Practice fee'), amount: str('875'), traineesOnly: { booleanValue: true } } } }] } },
  });

  await page.goto(`/climbs/${id}`);
  const fees = page.getByRole('region', { name: 'Fees', exact: true });
  await expect(fees).toContainText('eligible trainees and authorized officers');
  await expect(fees).not.toContainText('Practice fee');
  expect((await request.get(`${DOCS}/trainingClimbFees/${id}`)).status()).toBe(403);

  await signIn(page, email);
  await page.goto(`/climbs/${id}`);
  await expect(fees).toContainText('₱875');
  await page.getByRole('button', { name: 'Edit climb' }).click();
  const editor = page.getByRole('dialog', { name: `Edit ${title}` });
  await editor.getByRole('button', { name: /^Fees and payment/ }).click();
  const amount = editor.getByLabel('Amount (₱ or TBA), row 1');
  await expect(amount).toHaveValue('875');
  await expect(editor.getByLabel('Trainees only (Training), row 1')).toBeChecked();
  await amount.fill('950');
  await editor.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect(fees).toContainText('₱950');
  const publicRecord = await request.get(`${DOCS}/climbs/${id}`);
  expect(publicRecord.ok()).toBe(true);
  expect((await publicRecord.json()).fields).not.toHaveProperty('fees');
  const privateSchedule = await request.get(`${DOCS}/trainingClimbFees/${id}`, { headers });
  expect((await privateSchedule.json()).fields.fees.arrayValue.values[0].mapValue.fields).toMatchObject({
    label: str('Practice fee'), amount: str('950'), traineesOnly: { booleanValue: true },
  });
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
