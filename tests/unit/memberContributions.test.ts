import { describe, expect, it } from 'vitest';
import { committeeHeads, contributions, defaultPosts, groupRoles, isFounder, leadershipPosts, postsOf } from '../../src/frontend/data/memberContributions';
import { eventId } from '../../src/frontend/data/eventRsvp';
import { buildDirectory } from '../../src/frontend/data/memberDirectory';
import { boardPeople, boardsByPeriod, leaderboards, myPlaces, placeOf, periodStart, toBoardsDoc } from '../../src/frontend/data/memberLeaderboard';
import { batchSummary } from '../../src/frontend/data/memberBatches';
import type { UserRow } from '../../src/frontend/data/users';
import type { CalendarEvent } from '../../src/frontend/lib/monthGrid';

const user = (uid: string, name: string): UserRow => ({ uid, email: `${uid}@x.com`, name, role: 'member', createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: [] });
const session: CalendarEvent = { start: '2027-01-16', title: 'BMC Proper', kind: 'training', course: 'bmcm', speakers: JSON.stringify([{ uid: 'ana', name: 'Ana Cruz', topic: 'Knots' }, { uid: '', name: 'Guest', topic: 'LNT' }]) };
const party: CalendarEvent = { start: '2026-12-20', title: 'Christmas party', kind: 'event' };
const drive: CalendarEvent = { start: '2026-12-19', title: 'Bayanihan', kind: 'outreach' };
const gone: CalendarEvent = { start: '2026-12-21', title: 'Removed', kind: 'event', removed: true };

describe('member contributions and leaderboards', () => {
  const users = [user('ana', 'Ana Cruz'), user('ben', 'Ben Santos')];
  const more = contributions(users, {
    events: [session, party, drive, gone],
    participants: [{ eventId: eventId(session), uid: 'ben', attended: true }, { eventId: eventId(drive), uid: 'ana', attended: true }, { eventId: eventId(drive), uid: 'ben', attended: false }, { eventId: eventId(session), uid: '', attended: true }],
    experience: new Map([['ana', 'experienced'], ['ben', 'junk']]),
    posts: [{ name: ' ana  CRUZ ', role: 'President', body: 'execom', term: '2025–2027', current: true }, { name: 'Ana Cruz', role: 'Trustee', body: 'bot', term: '2020–2022', current: false }],
  });

  it('joins only account-linked organization posts, experience, training attended, and talks', () => {
    expect(more.get('ana')).toMatchObject({ posts: [], experience: 'Experienced', trained: [], outreach: [expect.objectContaining({ title: 'Bayanihan' })] });
    expect(more.get('ben')?.outreach).toEqual([]); // not ticked attended
    expect(more.get('ana')?.speaker).toEqual([expect.objectContaining({ title: 'BMC Proper', note: 'Knots', to: expect.stringMatching(/^\/events\//) })]);
    expect(more.get('ben')).toMatchObject({ posts: [], experience: '—', speaker: [] });
    const twins = contributions([user('a', 'Juan Cruz'), user('b', 'juan cruz')], { events: [], participants: [], experience: new Map(), posts: [{ name: 'Juan Cruz', role: 'President', body: 'execom', term: '', current: true }] });
    expect([twins.get('a')?.posts, twins.get('b')?.posts]).toEqual([[], []]); // a shared name: not guessed
    const linked = contributions([user('a', 'Juan Cruz'), user('b', 'juan cruz')], { events: [], participants: [], experience: new Map(), posts: [{ name: 'Juan Cruz', role: 'Head', body: 'SART', term: '', current: true, uid: 'b' }] });
    expect([linked.get('a')?.posts, linked.get('b')?.posts]).toEqual([[], ['SART Head (current)']]); // the linked account wins
    const loose = contributions([user('a', 'Admer Rey Dablio'), user('b', 'Rey Cruz')], { events: [], participants: [], experience: new Map(), posts: [
      { name: 'Admer Dablio', role: 'President', body: 'execom', term: '2025–2027', current: true },
      { name: 'Rey', role: 'PRO', body: 'execom', term: '', current: true }, // one word: too loose to match
      { name: 'Faye Roderos', role: 'Chairman', body: 'tcomm', term: '2026', current: true, uid: 'b' },
    ] });
    expect(loose.get('a')?.posts).toEqual([]); // a matching name is not verified account linkage
    expect(loose.get('b')?.posts).toEqual(['TCom Training Committee Chairman (TCC), 2026 (current)']); // TCom posts by full title
    const explicitlyLinked = contributions([user('a', 'Ana Cruz')], { events: [], participants: [], experience: new Map(), posts: [
      { name: 'Ana Cruz', role: 'President', body: 'execom', term: '2025–2027', current: true, uid: 'a' },
    ] });
    expect(explicitlyLinked.get('a')?.posts).toEqual(['ExeCom President, 2025–2027 (current)']);
    expect(more.get('ben')?.trained.map((e) => e.title)).toEqual(['BMC Proper']);
  });

  it('ranks each board, leaving out people with none', () => {
    const boards = leaderboards(buildDirectory(users, [], [], more));
    expect(boards.map((b) => b.title)).toEqual(['Most climbs joined', 'Most climbs led', 'Most training attended', 'Most talks given', 'Most outreach joined', 'Most active guests',
      'Rising members (trainees and probationary)', 'Most major climbs', 'Most mountains', 'Most active batch']);
    expect(boards[9].team).toBe(true);
    expect(boards[4].leaders).toEqual([{ uid: 'ana', name: 'Ana Cruz', count: 1, label: '1 outreach' }]);
    expect(boards[0].leaders).toEqual([]);
    expect(boards[2].leaders).toEqual([{ uid: 'ben', name: 'Ben Santos', count: 1, label: '1 session' }]);
    expect(boards[3].leaders).toEqual([{ uid: 'ana', name: 'Ana Cruz', count: 1, label: '1 talk' }]);
  });

  it('counts only the chosen period (this year, last 12 months, all time)', () => {
    const rows = buildDirectory(users, [], [], more);
    const at = new Date('2028-03-01T12:00:00+08:00');
    expect(leaderboards(rows, 5, periodStart('year', at))[3].leaders).toEqual([]); // the Jan 2027 talk is last year
    expect(leaderboards(rows, 5, periodStart('12m', new Date('2027-06-01T12:00:00+08:00')))[3].leaders).toHaveLength(1);
    expect(periodStart('all', at)).toBe(0);
  });

  it('publishes every period and reads it back, ignoring junk', () => {
    const rows = buildDirectory(users, [], [], more);
    const periods = boardsByPeriod(rows, new Date('2028-03-01T12:00:00+08:00'));
    expect(periods.all[3].leaders).toHaveLength(1);
    expect(periods.year[3].leaders).toEqual([]);
    const people = boardPeople(rows, periods);
    expect(Object.keys(people).sort()).toEqual(['ana', 'ben']);
    expect(people.ana).toMatchObject({ name: 'Ana Cruz', talks: 1, recent: [] });
    expect(toBoardsDoc({ periods, people, updatedAt: { toMillis: () => 9 } })).toEqual({ periods, people, at: 9 });
    expect(toBoardsDoc({ periods: { all: [null, { title: 'X', leaders: 'no' }] } })).toEqual({ periods: { all: [{ title: 'X', leaders: [] }], '12m': [], year: [] }, people: {}, at: 0 });
  });
});

describe('leaderboard places', () => {
  it('shares a place on ties and lists where someone shows up', () => {
    const leaders = [{ uid: 'a', name: 'A', count: 7, label: '' }, { uid: 'b', name: 'B', count: 7, label: '' }, { uid: 'c', name: 'C', count: 5, label: '' }];
    expect(leaders.map((_, i) => placeOf(leaders, i))).toEqual([1, 1, 3]);
    expect(myPlaces([{ title: 'Most climbs joined', leaders }, { title: 'Most active batch', team: true, leaders }], 'c')).toEqual(['#3 Most climbs joined']);
  });
});

describe('default Leadership posts', () => {
  it('reads the Leadership page people blocks by committee, with no term', () => {
    const posts = defaultPosts([
      { type: 'people', eyebrow: 'Executive Committee', items: [{ role: 'President', name: 'Admer Dablio' }] },
      { type: 'people', eyebrow: 'Training Committee', items: [{ role: 'Chairman', name: 'Faye Roderos' }] },
      { type: 'people', eyebrow: 'Appointed officers', items: [{ role: 'Financial Auditor', name: 'Mericris Galvan', term: '2026' }] },
      { type: 'text', eyebrow: 'Preamble' },
    ]);
    expect(posts).toEqual([
      { name: 'Admer Dablio', role: 'President', body: 'execom', term: '', current: true },
      { name: 'Faye Roderos', role: 'Chairman', body: 'tcomm', term: '', current: true },
      { name: 'Mericris Galvan', role: 'Financial Auditor', body: 'appointed', term: '2026', current: true },
    ]);
  });
});

describe('public profile helpers', () => {
  it('does not attach unlinked same-name roles to an account', () => {
    const posts = [{ name: 'Ana Cruz', role: 'President', body: 'execom', term: '2025', current: true }];
    const committees = [{ title: 'Training', headName: 'Ana Cruz', headTitle: 'Head' }];
    expect(postsOf(posts, 'other-account', 'Ana Cruz')).toEqual([]);
    expect(committeeHeads(committees, 'other-account', 'Ana Cruz')).toEqual([]);
    expect(postsOf(posts, '', 'Ana Cruz')).toHaveLength(1);
    expect(committeeHeads(committees, '', 'Ana Cruz')).toHaveLength(1);
    expect(isFounder('Long Henson', 'other-account')).toBe(false);
    expect(isFounder('Corrected name', 'QBIPNT85d9fMPZWfoX8EhtqNCBR2')).toBe(true);
  });

  it('labels batch officer posts with their batch', () => {
    const posts = [{ name: 'Bea', role: 'abc', body: 'batch', term: '', current: true, uid: 'u1', batch: '2025' }];
    expect(postsOf(posts, 'u1', 'Bea')).toEqual([{ org: 'Batch 2025', title: 'Assistant Batch Coordinator (ABC)', term: '', current: true }]);
  });

  it('finds posts by account or name, committees headed, and founders', () => {
    const posts = [{ name: 'Ana Cruz', role: 'Chairman', body: 'tcomm', term: '2026', current: true }, { name: 'Ana Cruz', role: 'President', body: 'execom', term: '2019–2021', current: false, uid: 'other' }];
    expect(postsOf(posts, '', 'ana cruz')).toEqual([{ org: 'TCom', title: 'Training Committee Chairman (TCC)', term: '2026', current: true }]);
    expect(committeeHeads([{ title: 'Search and Rescue', description: 'Responds to emergencies.', headTitle: 'Head', headName: 'Ana Cruz' }, { title: 'Photo', headName: 'Ben' }], '', 'Ana Cruz'))
      .toEqual([{ role: { org: 'Search and Rescue', title: 'Head', term: '', current: true }, about: 'Responds to emergencies.' }]);
    expect([isFounder('long henson'), isFounder('Ana Cruz')]).toEqual([true, false]);
  });
});

describe('groupRoles', () => {
  it('adds account committees that no current post already names', () => {
    expect(groupRoles(['tcom', 'bot', 'x'], [{ org: 'TCom', title: 'Training Committee Chairman (TCC)', term: '2026', current: true }]))
      .toEqual([{ org: 'BOT', title: 'Member', term: '', current: true }]);
  });
});

describe('trainings left', () => {
  it('lists a trainee’s required BMCM sessions of their batch year not attended, missed or coming up', () => {
    const req = (start: string, title: string): CalendarEvent => ({ start, title, kind: 'Training', course: 'bmcm', required: true });
    const held = req('2026-03-01', 'Orientation');
    const done = req('2026-04-01', 'Knots');
    const next = req('2026-12-30', 'Induction climb prep');
    const optional: CalendarEvent = { start: '2026-05-01', title: 'Optional', kind: 'Training', course: 'bmcm' };
    const trainee = { ...user('t', 'Tina'), membership: { accountType: 'member' as const, stage: 'trainee' as const, memberSince: 2026, memberNo: '' } };
    const full = { ...user('f', 'Fe'), membership: { accountType: 'member' as const, stage: 'full' as const, memberSince: 2026, memberNo: '' } };
    const got = contributions([trainee, full], { events: [held, done, next, optional, req('2025-03-01', 'Last year')], participants: [{ eventId: eventId(done), uid: 't', attended: true }], experience: new Map(), posts: [] }, new Date('2026-12-17T00:00:00Z'));
    expect(got.get('t')?.remaining.map((e) => [e.title, e.note])).toEqual([['Orientation', 'Missed'], ['Induction climb prep', 'Coming up']]);
    expect(got.get('f')?.remaining).toEqual([]);
  });
});

describe('training credit for officers and speakers', () => {
  const event: CalendarEvent = { start: '2026-02-01', title: 'Navigation', kind: 'Training', course: 'bmcm', required: true,
    officers: JSON.stringify([{ role: 'Training officer', name: 'Ana', uid: 'ana' }, { role: 'Assistant', name: 'Tina', uid: 't' }]), speakers: JSON.stringify([{ name: 'Ben', uid: 'ben' }]) };
  const id = eventId(event);
  const trainee = { ...user('t', 'Tina'), membership: { accountType: 'member' as const, stage: 'trainee' as const, memberSince: 2026, memberNo: '' } };
  const got = contributions([user('ana', 'Ana'), user('ben', 'Ben'), user('gone', 'Gone'), trainee], { events: [event], experience: new Map(), posts: [],
    participants: [{ eventId: id, uid: 'ben', attended: true }], staffAttended: ['ana', 'ben', 'gone', 't'].map((uid) => ({ eventId: id, uid })) }, new Date('2026-12-17T00:00:00Z'));

  it('counts a session once, only while the person is listed on it', () => {
    expect(got.get('ana')?.trained).toEqual([expect.objectContaining({ title: 'Navigation', note: 'Training officer' })]);
    expect(got.get('ben')?.trained).toHaveLength(1);
    expect(got.get('gone')?.trained).toEqual([]);
  });

  it('does not complete a required session for a trainee who only helped run it', () => {
    expect(got.get('t')?.trained).toHaveLength(1);
    expect(got.get('t')?.remaining.map((e) => e.title)).toEqual(['Navigation']);
  });
});

describe('members by batch', () => {
  it('counts members, active and what they did per batch, newest first, unset last', () => {
    const member = (uid: string, memberSince?: number) => ({ ...user(uid, uid), membership: { accountType: 'member', stage: 'trainee', memberSince, memberNo: '' } as never });
    const rows = buildDirectory([member('a', 2015), member('b', 2024), member('c', 2024), member('d'), user('e', 'Guest')], [], []);
    expect(batchSummary(rows)).toEqual([
      { batch: '2024', members: 2, active: 0, climbs: 0, led: 0, talks: 0 },
      { batch: '2015', members: 1, active: 0, climbs: 0, led: 0, talks: 0 },
      { batch: '—', members: 1, active: 0, climbs: 0, led: 0, talks: 0 },
    ]);
  });
});

describe('incoming leadership posts', () => {
  const docs = [{ name: 'A', role: 'TCC', body: 'tcomm', term: '2099', current: true, uid: 'u1' }];
  it('profiles show a not-yet-started post as Incoming, so the TCom group fallback stays away', () => {
    const roles = postsOf(leadershipPosts(docs, { incoming: true }), 'u1', 'A');
    expect(roles).toHaveLength(1);
    expect(roles[0]).toMatchObject({ org: 'TCom', term: '2099', current: true });
    expect(roles[0].title).toMatch(/^Incoming /);
    expect(groupRoles(['tcom'], roles)).toEqual([]);
  });
  it('the Leadership page still leaves it out', () => {
    expect(leadershipPosts(docs)).toEqual([]);
  });
});
