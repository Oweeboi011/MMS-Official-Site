import { describe, expect, it } from 'vitest';
import { cleanData } from '../../src/frontend/data/contentEntries';
import { entryBlocks } from '../../src/frontend/data/entryBlocks';
import { eventPageBlocks } from '../../src/frontend/data/eventPage';
import { contributions } from '../../src/frontend/data/memberContributions';
import { buildDirectory } from '../../src/frontend/data/memberDirectory';

const team = JSON.stringify([
  { shift: 'Shift A', role: 'Team lead', uid: 'ana', name: 'Ana Cruz', note: '' },
  { shift: 'Shift B', role: 'Medic', uid: '', name: 'Ben Santos', note: 'New volunteer' },
  { shift: 'Shift A', role: 'Striker', uid: '', name: 'Carl Diaz', note: '' },
  { shift: 'Shift B', role: 'Striker', uid: 'ana', name: 'Ana Cruz', note: '' },
]);
const doc = { id: 'e1', title: 'Rescue duty', data: { date: '2027-01-08', endDate: '2027-01-10', kind: 'event', team } };
const [calendar] = entryBlocks('/activities/calendar', [doc]);
const event = calendar.type === 'calendar' ? calendar.events[0] : undefined!;
const ana = { uid: 'ana', email: 'a@x.com', name: 'Ana Cruz', role: 'member' as const, createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: [] };
const sources = { events: [event], participants: [], experience: new Map<string, string>(), posts: [] };

describe('event team and shifts', () => {
  it('shows one set of people per shift, linking only those with an account', () => {
    const people = eventPageBlocks(event).filter((b) => b.type === 'people');
    expect(people.map((b) => [b.title, b.items.map((i) => [i.role, i.name, i.uid, i.note])])).toEqual([
      ['Shift A', [['Team lead', 'Ana Cruz', 'ana', undefined], ['Striker', 'Carl Diaz', undefined, undefined]]],
      ['Shift B', [['Medic', 'Ben Santos', undefined, 'New volunteer'], ['Striker', 'Ana Cruz', 'ana', undefined]]],
    ]);
  });

  it('adds the event once to the member record, with every role; not as a talk', () => {
    const mine = contributions([ana], sources).get('ana');
    expect(mine?.served).toEqual([expect.objectContaining({ title: 'Rescue duty', note: 'Team lead · Shift A; Striker · Shift B' })]);
    expect(mine?.speaker).toEqual([]);
  });

  it('does not make a member active: a listing is not attendance', () => {
    const [row] = buildDirectory([ana], [], [], contributions([ana], sources), new Date('2027-01-20'));
    expect([row.served.length, row.active]).toEqual([1, false]);
  });

  it('is saved for an event, never for a training session', () => {
    expect(cleanData('calendar', { kind: 'event', team }).team).toBe(team);
    expect(cleanData('calendar', { kind: 'training', team }).team).toBeUndefined();
  });
});
