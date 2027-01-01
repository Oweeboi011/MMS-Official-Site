import { expect, type Page } from '@playwright/test';

// Seeding straight to the Auth and Firestore emulators' REST APIs; the app's own rules still decide what a person can do.
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
export const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-mms/databases/openclimbs/documents';
const PASSWORD = 'Test-pass-123';
const json = { 'content-type': 'application/json' };
export const str = (v: string) => ({ stringValue: v });

export async function putDoc(path: string, fields: object) {
  const res = await fetch(`${DOCS}/${path}`, { method: 'PATCH', headers: { ...json, Authorization: 'Bearer owner' }, body: JSON.stringify({ fields }) });
  if (!res.ok) throw new Error(`Seeding ${path}: ${res.status}`);
}

// A new sign-in plus its users doc; returns the account id.
export async function seedAccount(email: string, role: string, name: string, extra: object = {}): Promise<string> {
  const res = await fetch(`${AUTH}/accounts:signUp?key=demo-key`, { method: 'POST', headers: json, body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }) });
  const { localId } = (await res.json()) as { localId?: string };
  if (!localId) throw new Error(`Seeding account ${email}: ${res.status}`);
  await putDoc(`users/${localId}`, { role: str(role), email: str(email), name: str(name), ...extra });
  return localId;
}

export async function signIn(page: Page, email: string) {
  await page.goto('/admin/tasks');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('button', { name: 'My account' })).toBeVisible();
}
