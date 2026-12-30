import { loadDues } from '../../src/frontend/services/traineeTracker';

const reg = (userId: string, status: string, amount: number) => ({ climbId: 'x', title: 'BMCM', status, raw: { userId }, amount });
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('firebase/firestore/lite', () => ({
  collection: () => ({}), query: () => ({}), where: () => ({}), limit: () => ({}),
  getDocs: async () => ({ docs: [
    { id: 'bmcm', data: () => ({ title: 'BMCM', status: 'open' }) },
    { id: 'hike', data: () => ({ title: 'Major hike', status: 'completed', startDate: { toDate: () => new Date('2026-05-01T00:00:00Z') } }) },
    { id: 'off', data: () => ({ title: 'Cancelled', status: 'cancelled' }) },
  ] }),
}));
vi.mock('../../src/frontend/data/adminRegistrations', () => ({ isActiveRegistration: (r: { status: string }) => r.status !== 'cancelled', outstandingAfterVerification: (r: { amount: number }) => r.amount }));
vi.mock('../../src/frontend/services/adminRegistrations', () => ({
  climbRegistrations: async (id: string) => {
    if (id === 'hike') throw new Error('no fee schedule');
    return [reg('u1', 'confirmed', 500), reg('u2', 'cancelled', 900), reg('u3', 'pending', 0), reg('', 'confirmed', 100), reg('u4', 'waitlisted', 700)];
  },
}));

it('keeps the records that load, names the one that fails and skips a cancelled one', async () => {
  const b = await loadDues('2026', ['bmcm', 'off', 'gone']);
  expect(b.dues.map((d) => [d.uid, d.recordId, d.amount])).toEqual([['u1', 'bmcm', 500], ['u3', 'bmcm', 0], ['u4', 'bmcm', 0]]);
  expect([b.loaded, b.failed]).toEqual([1, ['a deleted Training record', 'Major hike']]);
});
