import { toAdminReg } from '../../src/frontend/data/adminRegistrations';
import { feeItemsFromDoc } from '../../src/frontend/data/feeModel';
import { setTravel } from '../../src/frontend/services/adminRegistrations';

const db = vi.hoisted(() => ({ now: {} as Record<string, unknown>, saved: {} as Record<string, unknown> }));
vi.mock('firebase/firestore/lite', async (original) => ({
  ...(await original<object>()), doc: () => ({}), serverTimestamp: () => 'now',
  runTransaction: (_: unknown, job: (tx: unknown) => Promise<void>) => job({ get: async () => ({ data: () => db.now }), update: (_ref: unknown, v: Record<string, unknown>) => { db.saved = v; } }),
}));
vi.mock('../../src/frontend/services/firebaseEnv', async (original) => ({ ...(await original<object>()), writesEnabled: true })); // preview checks run read-only
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('../../src/frontend/services/auditLog', () => ({ logAudit: async () => undefined }));

it('keeps a service the member ticked after the officer opened the list', async () => {
  const fees = feeItemsFromDoc([{ label: 'Transport', amount: '800', optional: true }, { label: 'Porter', amount: '500', optional: true }]);
  db.now = { feeBreakdown: [{ label: 'Porter', amount: '500', optional: true, selected: true }] };
  await setTravel(toAdminReg('r1', { name: 'Ana' }, { fees, startIso: '', groups: {} }), { ride: 'van', fee: 'Transport', seats: 0 });
  expect((db.saved.feeBreakdown as { label: string; selected: boolean }[]).filter((l) => l.selected).map((l) => l.label)).toEqual(['Transport', 'Porter']);
});
