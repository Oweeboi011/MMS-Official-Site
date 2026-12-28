// Member leaderboards (owner asks 2026-12-05, 12-23): climbs joined and led, training, talks, outreach, guests, rising members, major climbs,
// mountains and batches.
import { eventAt, type FullRow } from './memberDirectory';
import { mountainKey } from './mountains';

export interface Board { title: string; team?: boolean; leaders: { uid: string; name: string; count: number; label: string }[] }
// Period: all time, the last 12 months or this calendar year; `since` is a start ms (0 = all time).
export const PERIODS = [['all', 'All time'], ['12m', 'Last 12 months'], ['year', 'This year']] as const;
export type Period = (typeof PERIODS)[number][0];
export function periodStart(period: Period, now: Date): number {
  if (period === '12m') { const d = new Date(now); d.setFullYear(d.getFullYear() - 1); return d.getTime(); }
  return period === 'year' ? new Date(`${now.getFullYear()}-01-01T00:00:00+08:00`).getTime() : 0;
}

const inPeriod = (at: number, since: number) => !since || at >= since;
const climbs = (list: { at: number }[], since: number) => list.filter((c) => inPeriod(c.at, since)).length;
const events = (list: { start?: string }[], since: number) => list.filter((e) => inPeriod(eventAt(e.start), since)).length;
const plural = (one: string, many: string) => (n: number) => (n === 1 ? `1 ${one}` : `${n} ${many}`);
const RISING = new Set(['Trainee', 'Probationary']);
interface Def { title: string; label: (n: number) => string; count: (r: FullRow, since: number) => number; who?: (r: FullRow) => boolean }
const DEFS: Def[] = [
  { title: 'Most climbs joined', label: plural('climb', 'climbs'), count: (r, s) => climbs(r.joined, s) },
  { title: 'Most climbs led', label: (n) => `${n} as officer`, count: (r, s) => climbs(r.officerOn, s) },
  { title: 'Most training attended', label: plural('session', 'sessions'), count: (r, s) => events(r.trained, s) },
  { title: 'Most talks given', label: plural('talk', 'talks'), count: (r, s) => events(r.speaker, s) },
  { title: 'Most outreach joined', label: plural('outreach', 'outreaches'), count: (r, s) => events(r.outreach, s) },
  { title: 'Most active guests', label: plural('climb', 'climbs'), count: (r, s) => climbs(r.joined, s), who: (r) => !r.member && !r.placeholder },
  { title: 'Rising members (trainees and probationary)', label: plural('climb', 'climbs'), count: (r, s) => climbs(r.joined, s), who: (r) => RISING.has(r.stage) },
  { title: 'Most major climbs', label: plural('major climb', 'major climbs'), count: (r, s) => climbs(r.joined.filter((c) => c.kind === 'Major'), s) },
  { title: 'Most mountains', label: plural('mountain', 'mountains'), count: (r, s) => new Set(r.joined.filter((c) => inPeriod(c.at, s)).map((c) => mountainKey(c.title)).filter(Boolean)).size },
];

// Sections and a "what counts" line per board, for the members page (kept out of the published doc).
export const BOARD_GROUPS: { title: string; boards: Record<string, string> }[] = [
  { title: 'Climbing', boards: {
    'Most climbs joined': 'Confirmed registrations on finished climbs, not a no-show.',
    'Most climbs led': 'Named as a climb officer (team leader, assistant, sweeper…).',
    'Most major climbs': 'Climbs joined that were set as Major.',
    'Most mountains': 'Different mountains among the climbs joined.',
  } },
  { title: 'Training and service', boards: {
    'Most training attended': 'Training sessions ticked Attended by the organizers, as trainee, officer or speaker.',
    'Most outreach joined': 'Outreach activities ticked Attended by the organizers.',
    'Most talks given': 'Speaker on a training session or activity.',
  } },
  { title: 'People and batches', boards: {
    'Most active guests': 'Climbs joined by guests (not yet MMS members).',
    'Rising members (trainees and probationary)': 'Climbs joined by trainees and probationary members.',
    'Most active batch': 'Climbs joined by all members of a batch together.',
  } },
];
// Competition ranking: ties share a place (1, 1, 3).
export const placeOf = (leaders: { count: number }[], i: number) => 1 + leaders.filter((l) => l.count > leaders[i].count).length;
// Where the signed-in person shows up this period: "#2 Most climbs joined".
export function myPlaces(boards: Board[], uid: string): string[] {
  return boards.filter((b) => !b.team).flatMap((b) => {
    const i = b.leaders.findIndex((l) => l.uid === uid);
    return i < 0 ? [] : [`#${placeOf(b.leaders, i)} ${b.title}`];
  });
}

const rank = <T extends { name: string; count: number }>(list: T[], size: number) =>
  list.filter((l) => l.count > 0).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, size);

// Batches ranked by climbs their members joined (a team board: leaders are batches, not people).
function batchBoard(rows: FullRow[], size: number, since: number): Board {
  const by = new Map<string, number>();
  for (const r of rows.filter((x) => x.member && x.batch !== '—')) by.set(r.batch, (by.get(r.batch) ?? 0) + climbs(r.joined, since));
  const list = [...by].map(([batch, count]) => ({ uid: `batch-${batch}`, name: `Batch ${batch}`, count }));
  return { title: 'Most active batch', team: true, leaders: rank(list, size).map((l) => ({ ...l, label: plural('climb', 'climbs')(l.count) })) };
}

// Top `size` per board (ties keep name order); people with none are left off, so a board can be empty.
export function leaderboards(rows: FullRow[], size = 5, since = 0): Board[] {
  const people = DEFS.map(({ title, label, count, who }) => ({
    title,
    leaders: rank(rows.filter((r) => !who || who(r)).map((r) => ({ uid: r.uid, name: r.name, count: count(r, since) })), size)
      .map((l) => ({ ...l, label: label(l.count) })),
  }));
  return [...people, batchBoard(rows, size, since)];
}

// A small profile members can open from a board: no contact details, only what the boards are about.
export interface LeaderProfile { uid: string; name: string; stage: string; batch: string; climbs: number; led: number; trained: number; outreach: number; talks: number; mountains: number; recent: { title: string; date: string }[] }
function leaderProfile(r: FullRow): LeaderProfile {
  const recent = [...r.joined].sort((a, b) => b.at - a.at).slice(0, 5).map((c) => ({ title: c.title, date: c.date }));
  return {
    uid: r.uid, name: r.name, stage: r.stage, batch: r.batch === '—' ? '' : r.batch, climbs: r.joined.length, led: r.officerOn.length,
    trained: r.trained.length, outreach: r.outreach.length, talks: r.speaker.length, mountains: new Set(r.joined.map((c) => mountainKey(c.title)).filter(Boolean)).size, recent,
  };
}

// memberBoards/current: every period's boards, published by the admin Members page so signed-in members can read them.
export type BoardsByPeriod = Record<Period, Board[]>;
export interface BoardsDoc { periods: BoardsByPeriod; people: Record<string, LeaderProfile>; at: number }
export const BOARD_SIZE = 10;
export function boardsByPeriod(rows: FullRow[], now: Date, size = BOARD_SIZE): BoardsByPeriod {
  const [all, last12, year] = PERIODS.map(([p]) => leaderboards(rows, size, periodStart(p, now)));
  return { all, '12m': last12, year };
}
// Profiles for everyone who appears on a people board.
export function boardPeople(rows: FullRow[], periods: BoardsByPeriod): Record<string, LeaderProfile> {
  const on = new Set(Object.values(periods).flat().filter((b) => !b.team).flatMap((b) => b.leaders.map((l) => l.uid)));
  return Object.fromEntries(rows.filter((r) => on.has(r.uid)).map((r) => [r.uid, leaderProfile(r)]));
}
const asList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null) : []);
const toBoard = (b: Record<string, unknown>): Board => ({
  title: String(b.title ?? ''), ...(b.team === true ? { team: true } : {}),
  leaders: asList(b.leaders).map((l) => ({ uid: String(l.uid ?? ''), name: String(l.name ?? ''), count: Number(l.count) || 0, label: String(l.label ?? '') })),
});
const num = (v: unknown) => Number(v) || 0;
const toProfile = (x: Record<string, unknown>): LeaderProfile => ({
  uid: String(x.uid ?? ''), name: String(x.name ?? ''), stage: String(x.stage ?? ''), batch: String(x.batch ?? ''),
  climbs: num(x.climbs), led: num(x.led), trained: num(x.trained), outreach: num(x.outreach), talks: num(x.talks), mountains: num(x.mountains),
  recent: asList(x.recent).map((c) => ({ title: String(c.title ?? ''), date: String(c.date ?? '') })),
});
export function toBoardsDoc(d: Record<string, unknown>): BoardsDoc {
  const p = (typeof d.periods === 'object' && d.periods !== null ? d.periods : {}) as Record<string, unknown>;
  const stamp = d.updatedAt as { toMillis?: () => number } | undefined;
  const people = Object.fromEntries(asList(Object.values((d.people ?? {}) as Record<string, unknown>)).map((x) => [String(x.uid ?? ''), toProfile(x)]).filter(([uid]) => uid));
  return { periods: { all: asList(p.all).map(toBoard), '12m': asList(p['12m']).map(toBoard), year: asList(p.year).map(toBoard) }, people, at: stamp?.toMillis?.() ?? 0 };
}
