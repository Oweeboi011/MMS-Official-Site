import { doc } from 'firebase/firestore/lite';
import { deleteClimb, saveClimb } from '../../src/frontend/services/climbRoster';
import { firebase } from '../../src/frontend/services/firebase';

const fake = vi.hoisted(() => ({ docs: new Map<string, Record<string, unknown>>() }));
vi.mock('firebase/firestore/lite', () => ({
  collection: (_db: unknown, name: string) => ({ path: name }),
  doc: (parent: { path?: string }, name?: string, id?: string) =>
    id ? { path: `${name}/${id}`, id } : { path: `${parent.path}/new-id`, id: 'new-id' },
  runTransaction: async (_db: unknown, callback: (tx: unknown) => Promise<void>) => {
    const writes: (() => void)[] = [];
    await callback({
      get: async (ref: { path: string }) => ({ exists: () => fake.docs.has(ref.path), data: () => fake.docs.get(ref.path) }),
      set: (ref: { path: string }, value: Record<string, unknown>, options?: { merge: boolean }) => writes.push(() => {
        fake.docs.set(ref.path, options?.merge ? { ...fake.docs.get(ref.path), ...value } : value);
      }),
      update: (ref: { path: string }, value: Record<string, unknown>) => writes.push(() => fake.docs.set(ref.path, { ...fake.docs.get(ref.path), ...value })),
      delete: (ref: { path: string }) => writes.push(() => fake.docs.delete(ref.path)),
    });
    writes.forEach((write) => write());
  },
}));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));

beforeEach(() => fake.docs.clear());

it('creates a climb and a stable owner together', async () => {
  const id = await saveClimb(null, { title: 'Training', type: 'training' }, '2026-12-12', 'training');
  expect(id).toBe('new-id');
  expect(fake.docs.get('climbs/new-id')).toMatchObject({ rosterId: '2026-12-12-m--climb--new-id' });
  expect(fake.docs.get('eventRosterOwners/2026-12-12-m--climb--new-id')).toEqual({ entryId: '', climbId: 'new-id' });
});

it('preserves the roster on rename and refuses a membership-access change', async () => {
  fake.docs.set('climbs/c1', { title: 'Old', type: 'training', rosterId: '2026-12-12-m--old' });
  fake.docs.set('eventRosterOwners/2026-12-12-m--old', { entryId: '', climbId: 'c1' });
  await saveClimb('c1', { title: 'New', type: 'training' }, '2027-01-03', 'training');
  expect(fake.docs.get('climbs/c1')).toMatchObject({ title: 'New', rosterId: '2026-12-12-m--old' });
  await expect(saveClimb('c1', { type: 'minor' }, '2027-01-03', 'minor')).rejects.toThrow('cannot switch');
  expect(fake.docs.get('climbs/c1')?.type).toBe('training');
});

it('requires a verified owner for an existing climb', async () => {
  fake.docs.set('climbs/c1', { title: 'Old', type: 'training', rosterId: '2026-12-12-m--old' });
  await expect(saveClimb('c1', { title: 'New' }, '2027-01-03', 'training')).rejects.toThrow('ownership');
  expect(fake.docs.get('climbs/c1')?.title).toBe('Old');
});

it('retires the owner atomically when a climb is deleted', async () => {
  fake.docs.set('climbs/c1', { rosterId: '2026-12-12-old' });
  fake.docs.set('eventRosterOwners/2026-12-12-old', { entryId: '', climbId: 'c1' });
  await deleteClimb(doc(firebase().db, 'climbs', 'c1'));
  expect(fake.docs.has('climbs/c1')).toBe(false);
  expect(fake.docs.get('eventRosterOwners/2026-12-12-old')).toEqual({ entryId: '', climbId: 'c1', retired: true });
});
