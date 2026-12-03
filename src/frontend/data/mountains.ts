import type { Doc } from '../lib/firestoreRest';
import { isTraining, toClimb, type ScheduleClimb } from './climbs';
import type { ContentBlock } from './subpages';

// /explore/mountains from the `mountains` collection (refreshMountains, weekly from Wikipedia) plus MMS's own climbs.
export const mountainsPath = '/explore/mountains';
export interface MountainPage { mountains: Doc[]; climbs: Doc[] }

const str = (v: unknown) => (typeof v === 'string' ? v : '');
// "Mt. Ragang (Piapayungan)" -> "ragang": what a climb title like "Mt. Ragang via …" also contains.
export function coreName(name: string): string {
  const n = name.toLowerCase();
  const cut = n.indexOf('(');
  return (cut < 0 ? n : n.slice(0, cut)).replace(/^(mt\.?|mount) /, '').split(/[^a-z0-9]+/).filter(Boolean).join(' ');
}
// "Mt. Pulag via Akiki" -> "pulag": climbs to the same mountain share it.
export const mountainKey = (title: string) => coreName(title).split(' ')[0] ?? '';

const dayFmt = new Intl.DateTimeFormat('en-PH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Manila' });
const yearOf = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }).slice(0, 4);

// "Next: Dec 6, 2026 · Climbed 2025, 2023" from public climbs whose title names this peak.
export function climbNote(name: string, climbs: ScheduleClimb[]): string {
  const key = coreName(name);
  if (key.length < 3) return '';
  const mine = climbs.filter((c) => c.start && ` ${coreName(c.title)} `.includes(` ${key} `));
  const next = mine.filter((c) => !c.over).sort((a, b) => a.start!.getTime() - b.start!.getTime())[0];
  const years = [...new Set(mine.filter((c) => c.over).map((c) => yearOf(c.start!)))].sort().reverse();
  return [next ? `Next: ${dayFmt.format(next.start)}` : '', years.length ? `Climbed ${years.join(', ')}` : ''].filter(Boolean).join(' · ');
}

type Ratings = Map<string, { type: string; trailClass: string }>;
// Ratings already on the reviewed static table (#, Mountain, Province, Elevation, Type, Trail class), until the
// Climbs Committee sets them in the database. Read from the page's rows so the list stays out of the main bundle.
export const ratingsFrom = (rows: string[][]): Ratings => new Map(rows.map((r) => [coreName(r[1] ?? ''), { type: r[4] ?? '', trailClass: r[5] ?? '' }]));

export function mountainRows(page: MountainPage, now: Date, known: Ratings = new Map()): string[][] {
  const climbs = page.climbs.map((d) => toClimb(d, now)).filter((c): c is ScheduleClimb => c !== null && !isTraining(c)); // guests can't join training
  return page.mountains
    .filter((m) => typeof m.rank === 'number' && str(m.name))
    .sort((a, b) => (a.rank as number) - (b.rank as number))
    .map((m) => {
      const name = str(m.name);
      const fallback = known.get(coreName(name));
      return [
        String(m.rank), name, str(m.provinces) || '—', `${Number(m.elevationM).toLocaleString('en-US')} MASL`,
        str(m.type) || fallback?.type || '—', str(m.trailClass) || fallback?.trailClass || '—', climbNote(name, climbs) || '—',
      ];
    });
}

// Live peaks replace the static top-100 table; with none yet (empty collection: no page), the static list stays.
export function mountainBlocks(blocks: ContentBlock[], page: MountainPage | undefined, now: Date): ContentBlock[] {
  if (!page) return blocks;
  const table = blocks.find((b) => b.type === 'table' && b.columns[1] === 'Mountain');
  const rows = mountainRows(page, now, table?.type === 'table' ? ratingsFrom(table.rows) : undefined);
  if (!rows.length) return blocks;
  return blocks.map((b) => (b === table ? {
    ...b, eyebrow: `Top ${rows.length}`,
    intro: 'Ranked by elevation from Wikipedia’s list, refreshed every week. Type and trail class (1–9 Pinoy Mountaineer scale) come from the Climbs Committee; “—” means not yet rated. MMS climbs shows our next and past open climbs there. Confirm conditions and permits with the Climbs Committee before any climb.',
    columns: ['#', 'Mountain', 'Province(s)', 'Elevation', 'Type', 'Trail class', 'MMS climbs'], rows,
  } : b));
}
