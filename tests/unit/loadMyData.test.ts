import { loadMyData } from '../../src/frontend/services/myData';

const db = vi.hoisted(() => ({ account: {} as object, listed: [] as string[] }));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('../../src/frontend/services/myGear', () => ({ loadMyGear: async () => [] }));
vi.mock('firebase/firestore/lite', () => ({
  doc: (_db: unknown, name: string) => name,
  getDoc: async (name: string) => ({ data: () => (name === 'users' ? db.account : undefined) }),
  collection: (_db: unknown, name: string) => name,
  where: () => null,
  query: (name: string) => name,
  getDocs: async (name: string) => { db.listed.push(name); return { docs: [] }; },
}));

// A member number alone doesn't pass the rules: asking would be refused and fail the whole download.
it.each([[{ memberNo: '24-000370' }, false], [{ accountType: 'member' }, true]])('reads training rosters only for stored member accounts (%o)', async (account, member) => {
  Object.assign(db, { account, listed: [] });
  await loadMyData('u1');
  expect(db.listed.includes('eventParticipants')).toBe(member);
  expect(db.listed.includes('eventStaffAttendance')).toBe(member);
});
