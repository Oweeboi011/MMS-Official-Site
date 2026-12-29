import { beforeEach, expect, it, vi } from 'vitest';
import { loadExpenses, saveExpenses } from '../../src/frontend/services/expenses';

const db = vi.hoisted(() => ({ docs: {} as Record<string, unknown> }));
vi.mock('firebase/firestore/lite', () => {
  const get = async (path: string) => ({ data: () => db.docs[path] });
  return {
    doc: (_db: unknown, store: string, id: string) => `${store}/${id}`, getDoc: get, serverTimestamp: () => 'now',
    runTransaction: async (_db: unknown, work: (tx: unknown) => Promise<void>) => work({ get, set: (path: string, data: unknown) => { db.docs[path] = data; } }),
  };
});
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('../../src/frontend/services/firebaseEnv', () => ({ writesEnabled: true, readOnlyMessage: '' }));
vi.mock('../../src/frontend/services/auditLog', () => ({ logAudit: async () => undefined }));

beforeEach(() => { db.docs = {}; });

it('saves over the lines it started from, but never over someone else’s newer ones', async () => {
  const mine = [{ label: 'Van', amount: 500, session: 'Day 1', budget: 400, note: '10 pcs' }];
  await saveExpenses('e1', mine, [], 'eventExpenses'); // first save: nothing stored yet
  expect(await loadExpenses('e1', 'eventExpenses')).toEqual(mine);
  const theirs = [...mine, { label: 'Permit', amount: 50 }];
  await saveExpenses('e1', theirs, mine, 'eventExpenses');
  await expect(saveExpenses('e1', [], mine, 'eventExpenses')).rejects.toThrow('Someone else changed these expenses');
  expect(await loadExpenses('e1', 'eventExpenses')).toEqual(theirs);
  expect(await loadExpenses('e1')).toEqual([]); // climbs keep their own store
});
