import { doc } from 'firebase/firestore/lite';
import { deleteCalendar, reviewCalendar, saveCalendar } from '../../src/frontend/services/trainingEventSave';
import { firebase } from '../../src/frontend/services/firebase';
import type { Account } from '../../src/frontend/services/auth';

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

const account: Account = { uid: 'editor', name: 'Editor', email: 'editor@example.test', role: 'admin', emailVerified: true };
const ref = doc(firebase().db, 'contentEntries', 'event');
const officers = JSON.stringify([{ uid: 'ana', name: 'Ana', role: 'Training officer' }]);
const original = { title: 'Rope work', data: { date: '2026-12-12', kind: 'training', course: 'bmcm' }, status: 'published' };
const next = { title: 'Rope skills', data: { date: '2027-01-03', kind: 'training', course: 'bmcm', officers }, status: 'published' };

beforeEach(() => {
  fake.docs.clear();
  fake.docs.set('contentEntries/event', original);
  fake.docs.set('eventRosterOwners/2026-12-12-m--rope-work', { entryId: 'event' });
});

it('preserves the original roster on rename and adds an officer unmarked', async () => {
  fake.docs.set('eventParticipants/2026-12-12-m--rope-work__ben', { uid: 'ben', attended: true });
  await saveCalendar(account, ref, next, {}, true);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ rosterId: '2026-12-12-m--rope-work' });
  expect(fake.docs.get('eventParticipants/2026-12-12-m--rope-work__ben')).toMatchObject({ attended: true });
  expect(fake.docs.get('eventParticipants/2026-12-12-m--rope-work__ana')).toMatchObject({ uid: 'ana', name: 'Ana', eventId: '2026-12-12-m--rope-work' });
  expect(fake.docs.get('eventParticipants/2026-12-12-m--rope-work__ana')).not.toHaveProperty('attended');
});

it('preserves existing event details omitted from an edit', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, details: 'Previously saved details' } });
  await saveCalendar(account, ref, next, {}, true);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ details: 'Previously saved details' });
});

it('does not overwrite an event changed by another editor after the form opened', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, details: 'Newer information' } });
  await expect(saveCalendar(account, ref, { ...next, original }, {}, true)).rejects.toThrow(/changed.*reopen/i);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ details: 'Newer information' });
});

it('refuses to discard previously saved fields hidden by a change', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, hike: '1', itinerary: '[{"day":"Day 1"}]' } });
  await expect(saveCalendar(account, ref, { ...next, data: { ...next.data, hike: '' } }, {}, true))
    .rejects.toThrow(/itinerary/i);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ itinerary: '[{"day":"Day 1"}]' });
});

it('refuses to overwrite an event with unrecognized saved data', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, legacyInfo: 'Keep this' } });
  await expect(saveCalendar(account, ref, next, {}, true)).rejects.toThrow(/unrecognized/i);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ legacyInfo: 'Keep this' });
});

it('refuses to overwrite saved event data that the editor cannot represent', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, details: { legacy: 'Keep this' } } });
  await expect(saveCalendar(account, ref, next, {}, true)).rejects.toThrow(/unrecognized/i);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ details: { legacy: 'Keep this' } });
});

it('allows a previously saved field to be cleared explicitly', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, details: 'Old details' } });
  await saveCalendar(account, ref, { ...next, data: { ...next.data, details: '' } }, {}, true);
  expect(fake.docs.get('contentEntries/event')?.data).not.toHaveProperty('details');
});

it('keeps an event marked as removed when its other details change', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, removed: '1' } });
  await saveCalendar(account, ref, next, {}, true);
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ removed: '1' });
});

it('adds an officer for a course-tagged session without a training type', async () => {
  const session = { title: 'First aid', data: { date: '2027-01-03', course: 'first-aid', officers }, status: 'published' };
  await saveCalendar(account, ref, session, {}, false);
  const saved = fake.docs.get('contentEntries/event')?.data as Record<string, string>;
  expect(saved.officers).toBe(officers);
  expect(fake.docs.get(`eventParticipants/${saved.rosterId}__ana`)).toMatchObject({ uid: 'ana', eventId: saved.rosterId });
});

it('does not overwrite attendance or remove a former officer', async () => {
  fake.docs.set('eventParticipants/2026-12-12-m--rope-work__ana', { uid: 'ana', attended: true });
  await saveCalendar(account, ref, next, {}, true);
  await saveCalendar(account, ref, { ...next, data: { ...next.data, officers: '[]' } }, {}, true);
  expect(fake.docs.get('eventParticipants/2026-12-12-m--rope-work__ana')).toMatchObject({ attended: true });
});

it('adds officers on publication, not while saving a draft', async () => {
  await saveCalendar(account, ref, { ...next, status: 'draft' }, {}, true);
  expect(fake.docs.has('eventParticipants/2026-12-12-m--rope-work__ana')).toBe(false);
  await reviewCalendar(account, ref, 'published', { status: 'published' });
  expect(fake.docs.has('eventParticipants/2026-12-12-m--rope-work__ana')).toBe(true);
});

it('persists the legacy roster identity when publishing an existing draft', async () => {
  fake.docs.set('contentEntries/event', { ...original, status: 'draft', data: { ...original.data, officers } });
  await reviewCalendar(account, ref, 'published', { status: 'published' });
  expect(fake.docs.get('contentEntries/event')?.data).toMatchObject({ rosterId: '2026-12-12-m--rope-work' });
  expect(fake.docs.get('eventParticipants/2026-12-12-m--rope-work__ana')).toMatchObject({ uid: 'ana' });
});

it('requires a linked account for a new officer without changing the event', async () => {
  await expect(saveCalendar(account, ref, { ...next, data: { ...next.data, officers: '[{"name":"Ana","role":"Trainer"}]' } }, {}, true))
    .rejects.toThrow('Link an account');
  expect(fake.docs.get('contentEntries/event')).toEqual(original);
});

it('reserves a new event roster together with the event', async () => {
  const ref = doc(firebase().db, 'contentEntries', 'new-event');
  await saveCalendar(account, ref, next, {}, false);
  expect(fake.docs.get('eventRosterOwners/2027-01-03-m--event--new-event')).toEqual({ entryId: 'new-event' });
  expect(fake.docs.get('contentEntries/new-event')?.data).toMatchObject({ rosterId: '2027-01-03-m--event--new-event' });
});

it('does not save or change attendance if a roster belongs to another event', async () => {
  fake.docs.set('eventRosterOwners/2026-12-12-m--rope-work', { entryId: 'other' });
  await expect(saveCalendar(account, ref, next, {}, true)).rejects.toThrow('belongs to another event');
  expect(fake.docs.get('contentEntries/event')).toEqual(original);
  expect(fake.docs.has('eventParticipants/2026-12-12-m--rope-work__ana')).toBe(false);
});

it('requires legacy rosters to be verified before an event is edited', async () => {
  fake.docs.delete('eventRosterOwners/2026-12-12-m--rope-work');
  await expect(saveCalendar(account, ref, next, {}, true)).rejects.toThrow('legacy roster');
  expect(fake.docs.get('contentEntries/event')).toEqual(original);
});

it('does not change BMCM access while retaining the same roster', async () => {
  await expect(saveCalendar(account, ref, { ...next, data: { ...next.data, course: 'first-aid' } }, {}, true))
    .rejects.toThrow('cannot switch to or from BMCM');
  expect(fake.docs.get('contentEntries/event')).toEqual(original);
});

it('retires the roster atomically when its event is deleted', async () => {
  fake.docs.set('contentEntries/event', { ...original, data: { ...original.data, rosterId: '2026-12-12-m--rope-work' } });
  await deleteCalendar(ref);
  expect(fake.docs.has('contentEntries/event')).toBe(false);
  expect(fake.docs.get('eventRosterOwners/2026-12-12-m--rope-work')).toEqual({ entryId: 'event', retired: true });
});
