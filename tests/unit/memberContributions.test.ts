import { describe, expect, it } from 'vitest';
import { contributions } from '../../src/frontend/data/memberContributions';
import { eventId } from '../../src/frontend/data/eventRsvp';
import { buildDirectory } from '../../src/frontend/data/memberDirectory';
import { leaderboards } from '../../src/frontend/data/memberLeaderboard';
import type { UserRow } from '../../src/frontend/data/users';
import type { CalendarEvent } from '../../src/frontend/lib/monthGrid';

const user = (uid: string, name: string): UserRow => ({ uid, email: `${uid}@x.com`, name, role: 'member', createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: [] });
const session: CalendarEvent = { start: '2027-01-16', title: 'BMC Proper', kind: 'training', course: 'bmcm', speakers: JSON.stringify([{ uid: 'ana', name: 'Ana Cruz', topic: 'Knots' }, { uid: '', name: 'Guest', topic: 'LNT' }]) };
const party: CalendarEvent = { start: '2026-12-20', title: 'Christmas party', kind: 'event' };
const gone: CalendarEvent = { start: '2026-12-21', title: 'Removed', kind: 'event', removed: true };

describe('member contributions and leaderboards', () => {
  const users = [user('ana', 'Ana Cruz'), user('ben', 'Ben Santos')];
  const more = contributions(users, {
    events: [session, party, gone],
    participants: [{ eventId: eventId(session), uid: 'ben', attended: true }, { eventId: eventId(session), uid: '', attended: true }],
    going: [{ eventId: eventId(party), uid: 'ben' }, { eventId: eventId(gone), uid: 'ben' }],
    experience: new Map([['ana', 'experienced'], ['ben', 'junk']]),
    posts: [{ name: ' ana  CRUZ ', role: 'President', body: 'execom', term: '', current: true }, { name: 'Ana Cruz', role: 'Trustee', body: 'bot', term: '2020–2022', current: false }],
  });

  it('joins club posts by name, experience, training attended, talks and events going', () => {
    expect(more.get('ana')).toMatchObject({ posts: ['ExeCom President (current)', 'BOT Trustee, 2020–2022'], experience: 'Experienced', trained: [], going: [] });
    expect(more.get('ana')?.speaker).toEqual([expect.objectContaining({ title: 'BMC Proper', note: 'Knots', to: expect.stringMatching(/^\/events\//) })]);
    expect(more.get('ben')).toMatchObject({ posts: [], experience: '—', speaker: [] });
    const twins = contributions([user('a', 'Juan Cruz'), user('b', 'juan cruz')], { events: [], participants: [], going: [], experience: new Map(), posts: [{ name: 'Juan Cruz', role: 'President', body: 'execom', term: '', current: true }] });
    expect([twins.get('a')?.posts, twins.get('b')?.posts]).toEqual([[], []]); // a shared name: not guessed
    const linked = contributions([user('a', 'Juan Cruz'), user('b', 'juan cruz')], { events: [], participants: [], going: [], experience: new Map(), posts: [{ name: 'Juan Cruz', role: 'Head', body: 'SART', term: '', current: true, uid: 'b' }] });
    expect([linked.get('a')?.posts, linked.get('b')?.posts]).toEqual([[], ['SART Head (current)']]); // the linked account wins
    expect(more.get('ben')?.trained.map((e) => e.title)).toEqual(['BMC Proper']);
    expect(more.get('ben')?.going.map((e) => e.title)).toEqual(['Christmas party']); // not the removed event
  });

  it('ranks each board, leaving out people with none', () => {
    const boards = leaderboards(buildDirectory(users, [], [], more));
    expect(boards.map((b) => b.title)).toEqual(['Most climbs joined', 'Most climbs led', 'Most training attended', 'Most talks given']);
    expect(boards[0].leaders).toEqual([]);
    expect(boards[2].leaders).toEqual([{ uid: 'ben', name: 'Ben Santos', count: 1 }]);
    expect(boards[3].leaders).toEqual([{ uid: 'ana', name: 'Ana Cruz', count: 1 }]);
  });
});
