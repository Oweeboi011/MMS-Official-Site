// Members directory and profiles (admins): accounts, climbs, and the sources memberContributions joins.
import { collection, getDocs, limit, query, where } from 'firebase/firestore/lite';
import { buildDirectory, type FullRow } from '../data/memberDirectory';
import { contributions, type Post } from '../data/memberContributions';
import type { CalendarEvent } from '../lib/monthGrid';
import { firebase } from './firebase';
import { loadOfficers } from './publicData';
import { listUsers, memberActivity } from './users';

const CAP = 5000;
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

async function sources() {
  const db = firebase().db;
  const [parts, going, details, officers] = await Promise.all([
    getDocs(query(collection(db, 'eventParticipants'), where('attended', '==', true), limit(CAP))),
    getDocs(query(collection(db, 'eventRsvps'), where('status', '==', 'going'), limit(CAP))),
    getDocs(query(collection(db, 'memberDetails'), limit(CAP))),
    loadOfficers(),
  ]);
  return {
    participants: parts.docs.map((d) => ({ eventId: text(d.data().eventId), uid: text(d.data().uid), attended: true })),
    going: going.docs.map((d) => ({ eventId: text(d.data().eventId), uid: text(d.data().uid) })),
    experience: new Map(details.docs.map((d) => [d.id, text(d.data().experienceLevel)])), // only the level leaves this function
    posts: (officers ?? []).map((o): Post => ({ name: text(o.name), role: text(o.role), body: text(o.body), term: text(o.term), current: o.current !== false })),
    capped: [parts, going, details].some((s) => s.size >= CAP),
  };
}

type Raw = [Awaited<ReturnType<typeof listUsers>>, Awaited<ReturnType<typeof memberActivity>>, Awaited<ReturnType<typeof sources>>];
let cached: Promise<Raw> | null = null;

// Everyone, with every count. Reads are cached for the visit (directory and profiles share them); the calendar
// is joined on each call, since its live events can land after the first render.
export async function loadDirectory(events: CalendarEvent[]): Promise<{ rows: FullRow[]; capped: boolean }> {
  cached ??= Promise.all([listUsers(), memberActivity(), sources()]);
  cached.catch(() => { cached = null; });
  const [users, a, s] = await cached;
  return { rows: buildDirectory(users, a.regs, a.climbs, contributions(users, { ...s, events })), capped: a.capped || s.capped };
}
