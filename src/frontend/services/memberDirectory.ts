// Members directory and profiles (admins): accounts, climbs, and the sources memberContributions joins.
import { collection, getDocs, limit, query, where } from 'firebase/firestore/lite';
import { buildDirectory, type FullRow } from '../data/memberDirectory';
import { contributions, type Post } from '../data/memberContributions';
import type { CalendarEvent } from '../lib/monthGrid';
import { firebase } from './firebase';
import { loadCommittees, loadOfficers } from './publicData';
import { listUsers, memberActivity } from './users';

const CAP = 5000;
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

// Levels only (listExperienceLevels function): the rest of memberDetails is health and contact data.
async function experienceLevels(): Promise<Record<string, string>> {
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const call = httpsCallable<void, { levels: Record<string, string> }>(getFunctions(firebase().app, 'asia-southeast1'), 'listExperienceLevels');
  return (await call()).data.levels;
}

async function sources() {
  const db = firebase().db;
  const [parts, going, levels, officers, committees] = await Promise.all([
    getDocs(query(collection(db, 'eventParticipants'), where('attended', '==', true), limit(CAP))),
    getDocs(query(collection(db, 'eventRsvps'), where('status', '==', 'going'), limit(CAP))),
    experienceLevels(),
    loadOfficers(),
    loadCommittees(),
  ]);
  return {
    participants: parts.docs.map((d) => ({ eventId: text(d.data().eventId), uid: text(d.data().uid), attended: true })),
    going: going.docs.map((d) => ({ eventId: text(d.data().eventId), uid: text(d.data().uid) })),
    experience: new Map(Object.entries(levels)),
    posts: [
      ...(officers ?? []).map((o): Post => ({ name: text(o.name), role: text(o.role), body: text(o.body), term: text(o.term), current: o.current !== false, uid: text(o.uid) })),
      ...(committees ?? []).filter((c) => text(c.headName) || text(c.headUid))
        .map((c): Post => ({ name: text(c.headName), role: text(c.headTitle), body: text(c.title), term: '', current: true, uid: text(c.headUid) })),
    ],
    capped: [parts, going].some((s) => s.size >= CAP),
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
