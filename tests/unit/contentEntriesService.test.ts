import { saveEntry, type EntryInput } from '../../src/frontend/services/contentEntries';
import type { Account } from '../../src/frontend/services/auth';

const calls = vi.hoisted(() => ({ failure: undefined as unknown, audit: vi.fn() }));
vi.mock('firebase/firestore/lite', () => ({
  collection: () => ({}), doc: () => ({}), serverTimestamp: () => 'now',
  addDoc: async () => { throw calls.failure; },
  updateDoc: async () => { throw calls.failure; },
}));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('../../src/frontend/services/firebaseEnv', () => ({ writesEnabled: true, readOnlyMessage: 'Read only' }));
vi.mock('../../src/frontend/services/auditLog', () => ({ logAudit: calls.audit }));
vi.mock('../../src/frontend/services/trainingEventSave', () => ({
  saveCalendar: async () => { throw calls.failure; },
  reviewCalendar: async () => { throw calls.failure; },
}));

const account: Account = { uid: 'u1', name: 'Admin', email: 'admin@example.test', role: 'admin', emailVerified: true };
const input: EntryInput = { id: 'event1', page: 'calendar', title: 'Training', data: { date: '2027-01-31', kind: 'training', hike: '1' }, status: 'published', original: { title: 'Training', data: { date: '2027-01-31', kind: 'training', hike: '1' }, status: 'draft' } };

beforeEach(() => { calls.audit.mockClear(); });

it.each([undefined, 'event1'])('explains a denied calendar save without claiming a specific cause (id: %s)', async (id) => {
  calls.failure = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  await expect(saveEntry(account, { ...input, id }, true)).rejects.toThrow(/account.*access.*rules.*exact/i);
  expect(calls.audit).not.toHaveBeenCalled();
});

it('preserves unrelated save errors', async () => {
  calls.failure = new Error('Network unavailable');
  await expect(saveEntry(account, input, true)).rejects.toBe(calls.failure);
});

it('explains a namespaced permission denial', async () => {
  calls.failure = Object.assign(new Error('Permission denied'), { code: 'firestore/permission-denied' });
  await expect(saveEntry(account, input, true)).rejects.toThrow(/account.*access.*rules.*exact/i);
});

it('leaves permission errors for other content unchanged', async () => {
  calls.failure = Object.assign(new Error('Permission denied'), { code: 'permission-denied' });
  await expect(saveEntry(account, { ...input, page: 'trails' }, true)).rejects.toBe(calls.failure);
});
