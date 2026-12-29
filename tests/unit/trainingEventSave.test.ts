import { doc } from 'firebase/firestore/lite';
import { deleteCalendar, reviewCalendar, saveCalendar } from '../../src/frontend/services/trainingEventSave';
import { firebase } from '../../src/frontend/services/firebase';

const fake = vi.hoisted(() => ({ docs: new Map<string, Record<string, unknown>>() }));
vi.mock('firebase/firestore/lite', () => ({
  doc: (_db: unknown, collection: string, id: string) => ({ path: `${collection}/${id}`, id }),
  serverTimestamp: () => 'now',
  runTransaction: async (_db: unknown, callback: (tx: unknown) => Promise<void>) => {
    const writes: (() => void)[] = [];
    await callback({
      get: async (ref: { path: string }) => ({ exists: () => fake.docs.has(ref.path), data: () => fake.docs.get(ref.path) }),
      set: (ref: { path: string }, value: Record<string, unknown>) => writes.push(() => fake.docs.set(ref.path, value)),
      delete: (ref: { path: string }) => writes.push(() => fake.docs.delete(ref.path)),
      update: (ref: { path: string }, value: Record<string, unknown>) => writes.push(() => {
        const { 'data.rosterId': rosterId, ...rest } = value;
        const previous = fake.docs.get(ref.path);
        fake.docs.set(ref.path, {
          ...previous, ...rest,
          ...(typeof rosterId === 'string' && { data: { ...(previous?.data as Record<string, unknown>), rosterId } }),
        });
      }),
    });
    writes.forEach((write) => write());
  },
}));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));

const ref = doc(firebase().db, 'contentEntries', 'event');
const officers = JSON.stringify([{ uid: 'ana', name: 'Ana', role: 'Training officer' }]);
const original = { title: 'Rope work', data: { date: '2026-12-12', kind: 'training', course: 'bmcm' }, status: 'published' };
const next = { title: 'Rope skills', data: { date: '2027-01-03', kind: 'training', course: 'bmcm', officers }, status: 'published' };

beforeEach(() => {
  fake.docs.clear();
  fake.docs.set('contentEntries/event', original);
  fake.docs.set('eventRosterOwners/2026-12-12-m--rope-work', { entryId: 'event' });
});

it('preserves the original roster on rename and keeps officers out of the trainee list', async () => {
  await saveCalendar(ref, next, {}, true);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ rosterId: '2026-12-12-m--rope-work', officers });
  expect([...fake.docs.keys()].some((k) => k.startsWith('eventParticipants/'))).toBe(false);
});

it('preserves existing event details omitted from an edit', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, details: 'Previously saved details' } });
  await saveCalendar(ref, next, {}, true);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ details: 'Previously saved details' });
});

it('moves session fees off the public entry and keeps them when editing another field', async () => {
  const fees = JSON.stringify([{ label: 'Course fee', amount: '500' }]);
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, fees } });
  await saveCalendar(ref, next, {}, true);
  expect(fake.docs.get('contentEntries/event')?.data).not.toHaveProperty('fees');
  expect(fake.docs.get('trainingSessionFees/event')).toEqual({ fees });
  await saveCalendar(ref, next, {}, true);
  expect(fake.docs.get('trainingSessionFees/event')).toEqual({ fees });
  await saveCalendar(ref, { ...next, data: { ...next.data, fees: '' } }, {}, true);
  expect(fake.docs.has('trainingSessionFees/event')).toBe(false);
});

it('moves old public expense lines to the private list once, after the ones already there', async () => {
  const expenses = JSON.stringify([{ item: 'Manual', amount: '3,000', note: '10 pcs' }, { item: 'Rope', amount: '170/pc', note: '1m' }, { item: '' }]);
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, expenses } });
  fake.docs.set('eventExpenses/event', { items: [{ label: 'Van', amount: 500 }] });
  const moved = { items: [{ label: 'Van', amount: 500 }, { label: 'Manual', amount: 0, budget: 3000, note: '10 pcs' }, { label: 'Rope', amount: 0, note: '170/pc · 1m' }], updatedAt: 'now' };
  await saveCalendar(ref, next, {}, true);
  expect(fake.docs.get('contentEntries/event')?.data).not.toHaveProperty('expenses');
  expect(fake.docs.get('eventExpenses/event')).toEqual(moved);
  await saveCalendar(ref, next, {}, true);
  expect(fake.docs.get('eventExpenses/event')).toEqual(moved);
});

it('does not overwrite an event changed by another editor after the form opened', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, details: 'Newer information' } });
  await expect(saveCalendar(ref, { ...next, original }, {}, true)).rejects.toThrow(/changed.*reopen/i);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ details: 'Newer information' });
});

it('refuses to discard previously saved fields hidden by a change', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, hike: '1', itinerary: '[{"day":"Day 1"}]' } });
  await expect(saveCalendar(ref, { ...next, data: { ...next.data, hike: '' } }, {}, true))
    .rejects.toThrow(/itinerary/i);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ itinerary: '[{"day":"Day 1"}]' });
});

it('refuses to overwrite an event with unrecognized saved data', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, legacyInfo: 'Keep this' } });
  await expect(saveCalendar(ref, next, {}, true)).rejects.toThrow(/unrecognized/i);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ legacyInfo: 'Keep this' });
});

it('refuses to overwrite saved event data that the editor cannot represent', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, details: { legacy: 'Keep this' } } });
  await expect(saveCalendar(ref, next, {}, true)).rejects.toThrow(/unrecognized/i);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ details: { legacy: 'Keep this' } });
});

it('allows a previously saved field to be cleared explicitly', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, details: 'Old details' } });
  await saveCalendar(ref, { ...next, data: { ...next.data, details: '' } }, {}, true);
  expect(fake.docs.get('contentEntries/event')?.data).not.toHaveProperty('details');
});

it('keeps an event marked as removed when its other details change', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, removed: '1' } });
  await saveCalendar(ref, next, {}, true);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ removed: '1' });
});

it('saves officers for a course-tagged session without a training type', async () => {
  const session = { title: 'First aid', data: { date: '2027-01-03', course: 'first-aid', officers }, status: 'published' };
  await saveCalendar(ref, session, {}, false);
  expect((fake.docs.get('contentEntries/event')?.data as Record<string, string>).officers).toBe(officers);
});

it('leaves existing trainee attendance alone when officers change', async () => {
  fake.docs.set('eventParticipants/2026-12-12-m--rope-work__ben', { uid: 'ben', attended: true });
  await saveCalendar(ref, next, {}, true);
  await saveCalendar(ref, { ...next, data: { ...next.data, officers: '[]' } }, {}, true);
  expect(fake.docs.get('eventParticipants/2026-12-12-m--rope-work__ben')).toEqual({ uid: 'ben', attended: true });
});

it('persists the legacy roster identity when publishing an existing draft', async () => {
  const fees = '[{"label":"Course fee","amount":"500"}]';
  fake.docs.set('contentEntries/event', { ...original, status: 'draft', data: { ...original.data, officers, fees } });
  await reviewCalendar(ref, 'published', { status: 'published' });
  expect(fake.docs.get('contentEntries/event')).toMatchObject({ status: 'published', data: { rosterId: '2026-12-12-m--rope-work' } });
  expect(fake.docs.get('contentEntries/event')?.data).not.toHaveProperty('fees');
  expect(fake.docs.get('trainingSessionFees/event')).toEqual({ fees });
  expect(fake.docs.has('eventParticipants/2026-12-12-m--rope-work__ana')).toBe(false);
});

it('preserves both conflicting schedules and rejects the review or edit', async () => {
  const legacy = { ...original, data: { ...original.data, fees: '[{"label":"Venue","amount":"500"}]' } };
  const schedule = { fees: '[{"label":"Venue","amount":"750"}]' };
  fake.docs.set('contentEntries/event', legacy);
  fake.docs.set('trainingSessionFees/event', schedule);
  await expect(reviewCalendar(ref, 'published', { status: 'published' })).rejects.toThrow(/conflicting.*fees/i);
  await expect(saveCalendar(ref, next, {}, true)).rejects.toThrow(/conflicting.*fees/i);
  expect(fake.docs.get('contentEntries/event')).toEqual(legacy);
  expect(fake.docs.get('trainingSessionFees/event')).toEqual(schedule);
});

it('requires a linked account for a new officer without changing the event', async () => {
  await expect(saveCalendar(ref, { ...next, data: { ...next.data, officers: '[{"name":"Ana","role":"Trainer"}]' } }, {}, true))
    .rejects.toThrow('Link an account');
  expect(fake.docs.get('contentEntries/event')).toEqual(original);
});

it('reserves a new event roster together with the event', async () => {
  const ref = doc(firebase().db, 'contentEntries', 'new-event');
  await saveCalendar(ref, next, {}, false);
  expect(fake.docs.get('eventRosterOwners/2027-01-03-m--event--new-event')).toEqual({ entryId: 'new-event' });
  expect(fake.docs.get('contentEntries/new-event')?.data).toMatchObject({ rosterId: '2027-01-03-m--event--new-event' });
});

it('does not save or change attendance if a roster belongs to another event', async () => {
  fake.docs.set('eventRosterOwners/2026-12-12-m--rope-work', { entryId: 'other' });
  await expect(saveCalendar(ref, next, {}, true)).rejects.toThrow('belongs to another event');
  expect(fake.docs.get('contentEntries/event')).toEqual(original);
  expect(fake.docs.has('eventParticipants/2026-12-12-m--rope-work__ana')).toBe(false);
});

it('requires legacy rosters to be verified before an event is edited', async () => {
  fake.docs.delete('eventRosterOwners/2026-12-12-m--rope-work');
  await expect(saveCalendar(ref, next, {}, true)).rejects.toThrow('legacy roster');
  expect(fake.docs.get('contentEntries/event')).toEqual(original);
});

it('does not change BMCM access while retaining the same roster', async () => {
  await expect(saveCalendar(ref, { ...next, data: { ...next.data, course: 'first-aid' } }, {}, true))
    .rejects.toThrow('cannot switch to or from BMCM');
  expect(fake.docs.get('contentEntries/event')).toEqual(original);
});

it('retires the roster atomically when its event is deleted', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, rosterId: '2026-12-12-m--rope-work' } });
  await deleteCalendar(ref);
  expect(fake.docs.has('contentEntries/event')).toBe(false);
  expect(fake.docs.get('eventRosterOwners/2026-12-12-m--rope-work')).toEqual({ entryId: 'event', retired: true });
});
