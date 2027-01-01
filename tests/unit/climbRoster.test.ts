import { doc } from 'firebase/firestore/lite';
import { climbsSpec, climbsSpecFor } from '../../src/frontend/data/climbSchema';
import { toForm } from '../../src/frontend/data/siteSchemas';
import { deleteClimb, saveClimb } from '../../src/frontend/services/climbRoster';
import { firebase } from '../../src/frontend/services/firebase';
import { saveRow } from '../../src/frontend/services/siteData';

const fake = vi.hoisted(() => ({ docs: new Map<string, Record<string, unknown>>() }));
vi.mock('firebase/firestore/lite', () => ({
  Timestamp: { fromDate: (date: Date) => date },
  serverTimestamp: () => 'now',
  deleteField: () => Symbol.for('deleteField'),
  collection: (_db: unknown, name: string) => ({ path: name }),
  doc: (parent: { path?: string }, name?: string, id?: string) =>
    id ? { path: `${name}/${id}`, id } : { path: `${parent.path}/new-id`, id: 'new-id' },
  runTransaction: async (_db: unknown, callback: (tx: unknown) => Promise<void>) => {
    const writes: (() => void)[] = [];
    await callback({
      get: async (ref: { path: string }) => ({ exists: () => fake.docs.has(ref.path), data: () => fake.docs.get(ref.path) }),
      set: (ref: { path: string }, value: Record<string, unknown>, options?: { merge: boolean }) => writes.push(() => {
        const next = options?.merge ? { ...fake.docs.get(ref.path), ...value } : { ...value };
        for (const key of Object.keys(next)) if (next[key] === Symbol.for('deleteField')) delete next[key];
        fake.docs.set(ref.path, next);
      }),
      update: (ref: { path: string }, value: Record<string, unknown>) => writes.push(() => fake.docs.set(ref.path, { ...fake.docs.get(ref.path), ...value })),
      delete: (ref: { path: string }) => writes.push(() => fake.docs.delete(ref.path)),
    });
    writes.forEach((write) => write());
  },
}));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('../../src/frontend/services/firebaseEnv', () => ({ writesEnabled: true }));
vi.mock('../../src/frontend/services/publicData', () => ({ forgetPublicData: () => {} }));

beforeEach(() => fake.docs.clear());

it('creates a climb and a stable owner together', async () => {
  const fees = [{ label: 'Course', amount: '1500', traineesOnly: true, session: 'Session 1' }];
  const id = await saveClimb(null, { title: 'Training', type: 'training', fees }, '2026-12-12', 'training');
  expect(id).toBe('new-id');
  expect(fake.docs.get('climbs/new-id')).toMatchObject({ rosterId: '2026-12-12-m--climb--new-id' });
  expect(fake.docs.get('eventRosterOwners/2026-12-12-m--climb--new-id')).toEqual({ entryId: '', climbId: 'new-id' });
  expect(fake.docs.get('climbs/new-id')).not.toHaveProperty('fees');
  expect(fake.docs.get('trainingClimbFees/new-id')).toEqual({ fees });
});

it('keeps a concurrent fee clear when only the Training title changed', async () => {
  const loaded = [{ label: 'Course', amount: 100 }];
  fake.docs.set('climbs/c1', { title: 'Old', type: 'training', rosterId: '2026-12-12-m--old' });
  fake.docs.set('eventRosterOwners/2026-12-12-m--old', { entryId: '', climbId: 'c1' });
  fake.docs.set('trainingClimbFees/c1', { fees: [] });
  const form = toForm(climbsSpec, { title: 'New', type: 'training', fees: loaded });
  await saveRow(climbsSpec, 'c1', form, [], loaded);
  expect(fake.docs.get('climbs/c1')?.title).toBe('New');
  expect(fake.docs.get('trainingClimbFees/c1')).toEqual({ fees: [] });
});

it('moves the latest legacy schedule, not the normalized editor copy, on a title-only edit', async () => {
  const current = [{ label: 'Updated', amount: 150 }];
  fake.docs.set('climbs/c1', { type: 'training', rosterId: '2026-12-12-m--old', fees: current });
  fake.docs.set('eventRosterOwners/2026-12-12-m--old', { entryId: '', climbId: 'c1' });
  const form = toForm(climbsSpec, { title: 'New', type: 'training', fees: [] });
  await saveRow(climbsSpec, 'c1', form, [], []);
  expect(fake.docs.get('climbs/c1')).not.toHaveProperty('fees');
  expect(fake.docs.get('trainingClimbFees/c1')).toEqual({ fees: current });
});

it('saves who can register, and leaves no session behind when a later course becomes BMCM', async () => {
  fake.docs.set('climbs/c1', { type: 'training', rosterId: '2026-12-12-m--old', trainingIntake: { course: 'later', bmcProperEntryId: 'e1' } });
  fake.docs.set('eventRosterOwners/2026-12-12-m--old', { entryId: '', climbId: 'c1' });
  fake.docs.set('trainingClimbFees/c1', { fees: [] });
  const save = (trainingIntake?: unknown) => saveRow(climbsSpec, 'c1', toForm(climbsSpec, { type: 'training', trainingIntake }), [], []);
  await save({ course: 'bmcm' });
  expect(fake.docs.get('climbs/c1')?.trainingIntake).toEqual({ course: 'bmcm', bmcProperEntryId: Symbol.for('deleteField') });
  await save();
  expect(fake.docs.get('climbs/c1')).not.toHaveProperty('trainingIntake');
});

it('leaves who can register alone when the form did not change it, or a contributor saves', async () => {
  fake.docs.set('climbs/c1', { type: 'training', rosterId: '2026-12-12-m--old', trainingIntake: { course: 'bmcm' } });
  fake.docs.set('eventRosterOwners/2026-12-12-m--old', { entryId: '', climbId: 'c1' });
  fake.docs.set('trainingClimbFees/c1', { fees: [] });
  const stale = toForm(climbsSpec, { title: 'Renamed', type: 'training' });
  await saveRow(climbsSpec, 'c1', stale, ['trainingIntake.course', 'trainingIntake.bmcProperEntryId'], []);
  await saveRow(climbsSpecFor(false), 'c1', stale, [], []);
  expect(fake.docs.get('climbs/c1')).toMatchObject({ title: 'Renamed', trainingIntake: { course: 'bmcm' } });
});

it('creates a Training with its intake, without delete markers', async () => {
  await saveRow(climbsSpec, null, toForm(climbsSpec, { type: 'training', startDate: '2027-01-16', trainingIntake: { course: 'bmcm' } }));
  expect(fake.docs.get('climbs/new-id')?.trainingIntake).toEqual({ course: 'bmcm' });
});

it('rejects the whole edit if fees changed since opening the Training record', async () => {
  const current = [{ label: 'Course', amount: 120 }];
  fake.docs.set('climbs/c1', { title: 'Old', type: 'training', rosterId: '2026-12-12-m--old' });
  fake.docs.set('eventRosterOwners/2026-12-12-m--old', { entryId: '', climbId: 'c1' });
  fake.docs.set('trainingClimbFees/c1', { fees: current });
  const edit = saveClimb('c1', { title: 'New', fees: [{ label: 'Course', amount: 90 }] }, '2027-01-03', 'training', []);
  await expect(edit).rejects.toThrow(/reload/i);
  expect(fake.docs.get('climbs/c1')?.title).toBe('Old');
  expect(fake.docs.get('trainingClimbFees/c1')).toEqual({ fees: current });
});

it('allows an intentional clear when the private schedule still matches, regardless of map key order', async () => {
  fake.docs.set('climbs/c1', { type: 'training', rosterId: '2026-12-12-m--old' });
  fake.docs.set('eventRosterOwners/2026-12-12-m--old', { entryId: '', climbId: 'c1' });
  fake.docs.set('trainingClimbFees/c1', { fees: [{ amount: '150', label: 'Course' }] });
  const form = toForm(climbsSpec, { type: 'training', fees: [] });
  await saveRow(climbsSpec, 'c1', form, [], [{ label: 'Course', amount: '150' }]);
  expect(fake.docs.get('trainingClimbFees/c1')).toEqual({ fees: [] });
});

it('preserves the roster on rename and refuses a membership-access change', async () => {
  fake.docs.set('climbs/c1', { title: 'Old', type: 'training', rosterId: '2026-12-12-m--old', fees: [{ label: 'Old price' }] });
  fake.docs.set('eventRosterOwners/2026-12-12-m--old', { entryId: '', climbId: 'c1' });
  await saveClimb('c1', { title: 'New', type: 'training', fees: [] }, '2027-01-03', 'training', [{ label: 'Old price' }]);
  expect(fake.docs.get('climbs/c1')).toMatchObject({ title: 'New', rosterId: '2026-12-12-m--old' });
  expect(fake.docs.get('climbs/c1')).not.toHaveProperty('fees');
  expect(fake.docs.get('trainingClimbFees/c1')).toEqual({ fees: [] });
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

it('deletes a Training schedule with its public record and retires the roster', async () => {
  fake.docs.set('climbs/c1', { type: 'training', rosterId: '2026-12-12-m--old' });
  fake.docs.set('eventRosterOwners/2026-12-12-m--old', { entryId: '', climbId: 'c1' });
  fake.docs.set('trainingClimbFees/c1', { fees: [] });
  await deleteClimb(doc(firebase().db, 'climbs', 'c1'));
  expect(fake.docs.has('trainingClimbFees/c1')).toBe(false);
  expect(fake.docs.has('climbs/c1')).toBe(false);
  expect(fake.docs.get('eventRosterOwners/2026-12-12-m--old')).toMatchObject({ retired: true });
});
