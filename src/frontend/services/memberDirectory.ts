// Members directory and profiles (admins): accounts, climbs, and the sources memberContributions joins.
import { collection, query, where } from 'firebase/firestore/lite';
import { buildDirectory, type FullRow } from '../data/memberDirectory';
import { contributions, leadershipPosts, type Post } from '../data/memberContributions';
import type { CalendarEvent } from '../lib/monthGrid';
import { firebase } from './firebase';
import { loadCommittees, loadOfficers } from './publicData';
import { listUsers, memberActivity } from './users';
import { readAll } from './pagedRead';

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

// Levels only (listExperienceLevels function): the rest of memberDetails is health and contact data.
async function experienceLevels(): Promise<Record<string, string>> {
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const call = httpsCallable<void, { levels: Record<string, string> }>(getFunctions(firebase().app, 'asia-southeast1'), 'listExperienceLevels');
  return (await call()).data.levels;
}

async function sources() {
  const db = firebase().db;
  const [parts, staff, levels, officers, committees] = await Promise.all([
    readAll(query(collection(db, 'eventParticipants'), where('attended', '==', true))),
    readAll(query(collection(db, 'eventStaffAttendance'))),
    experienceLevels(),
    loadOfficers(),
    loadCommittees(),
  ]);
  return {
    participants: parts.docs.map((d) => ({ eventId: text(d.data().eventId), uid: text(d.data().uid), attended: true })),
    staffAttended: staff.docs.map((d) => ({ eventId: text(d.data().eventId), uid: text(d.data().uid) })),
    experience: new Map(Object.entries(levels)),
    posts: [
      ...leadershipPosts(officers, { incoming: true }),
      ...(committees ?? []).filter((c) => text(c.headName) || text(c.headUid))
        .map((c): Post => ({ name: text(c.headName), role: text(c.headTitle), body: text(c.title), term: '', current: true, uid: text(c.headUid) })),
    ],
    capped: parts.capped || staff.capped,
  };
}

type Raw = [Awaited<ReturnType<typeof listUsers>>, Awaited<ReturnType<typeof memberActivity>>, Awaited<ReturnType<typeof sources>>];
let cached: Promise<Raw> | null = null;

// Everyone, with every count. `fresh` re-reads (the directory, on open); a profile reuses the last read.
// The calendar is joined on each call: its live events can land after the first render.
export async function loadDirectory(events: CalendarEvent[], fresh = false): Promise<{ rows: FullRow[]; capped: boolean }> {
  if (fresh) cached = null;
  cached ??= Promise.all([listUsers(), memberActivity(), sources()]);
  cached.catch(() => { cached = null; });
  const [users, a, s] = await cached;
  return { rows: buildDirectory(users, a.regs, a.climbs, contributions(users, { ...s, events })), capped: a.capped || s.capped };
}
