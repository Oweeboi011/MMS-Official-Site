// Pure planning for import-bmcm-season.mjs: sheet CSV → trainees, season sessions ↔ calendar entries, and the
// eventParticipants writes. Ids follow src/frontend/data/eventRsvp.ts and traineeTracker.ts (personKey).

export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'event';
export const sessionEventId = (date, title) => `${date}-m--${slug(title)}`; // BMCM: members-only id
const fold = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const nameKey = (name) => `n-${slug(fold(name))}`;
const manilaDay = (d) => new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 10);

// A training climb as a tracker column: its calendar id (climbEvents in src/frontend/data/climbs.ts), no entry to make.
export function climbSession(s, climb) {
  if (!climb || climb.type !== 'training') throw new Error(`"${s.sheet}": climb ${s.climb} is missing or not a training climb.`);
  const date = manilaDay(climb.startDate);
  return { ...s, date, title: climb.title, eventId: sessionEventId(date, climb.title), climbOnly: true };
}
const titleCase = (s) => s.trim().toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

// One line per row: a sheet export never puts line breaks inside its cells.
function csvLine(line) {
  const cells = [''];
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && quoted && line[i + 1] === '"') { cells[cells.length - 1] += c; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) cells.push('');
    else cells[cells.length - 1] += c;
  }
  return cells;
}
const csvRows = (text) => text.split(/\r?\n/).map(csvLine).filter((r) => r.some((x) => x.trim()));

const TICK = /^(true|1|x|yes|✓|✔)$/i;

// Header row: LAST NAME, GIVEN NAME, then one column per session (matched to `sheet` by prefix, case ignored).
export function parseSheet(text, sessions) {
  const [header, ...rows] = csvRows(text);
  if (!header) throw new Error('The sheet is empty.');
  const heads = header.map(fold);
  const last = heads.indexOf('last name'), given = heads.indexOf('given name');
  if (last < 0 || given < 0) throw new Error('The sheet needs LAST NAME and GIVEN NAME columns.');
  const cols = sessions.map((s) => {
    const want = fold(s.sheet);
    const at = heads.findIndex((h) => h && (h.startsWith(want) || want.startsWith(h)));
    if (at < 0) throw new Error(`No sheet column for "${s.sheet}".`);
    return at;
  });
  return rows.filter((r) => (r[last] ?? '').trim()).map((r) => ({
    name: `${titleCase(r[given] ?? '')} ${titleCase(r[last])}`.trim(),
    ticks: sessions.map((_, i) => TICK.test((r[cols[i]] ?? '').trim())),
  }));
}

const words = (s) => new Set(fold(s).split(' ').filter((w) => w.length > 3 && !['training', 'and', 'with'].includes(w)));
const overlap = (a, b) => [...words(a)].filter((w) => words(b).has(w)).length;

// An existing calendar entry on the same date with the same id, else sharing title words; several → ambiguous.
export function matchEntry(want, entries) {
  const sameDay = entries.filter((e) => e.date === want.date && !e.removed);
  const exact = sameDay.filter((e) => slug(e.title) === slug(want.title));
  if (exact.length) return { entry: exact[0] };
  const close = sameDay.filter((e) => overlap(e.title, want.title) > 0);
  if (close.length > 1) return { ambiguous: close };
  return close.length === 1 ? { entry: close[0] } : {};
}

// Accounts whose name folds to the trainee's name, only when exactly one does.
export function matchAccount(name, accounts) {
  const hits = accounts.filter((a) => fold(a.name) === fold(name));
  return hits.length === 1 ? hits[0].uid : '';
}

// One participant per trainee per dated session: update `attended` on an existing entry, else create one.
export function planParticipants(trainees, sessions, existing) {
  const create = [], update = [];
  trainees.forEach((t) => sessions.forEach((s, i) => {
    if (!s.eventId) return;
    const attended = t.ticks[i];
    const found = existing.find((p) => p.eventId === s.eventId && ((t.uid && p.uid === t.uid) || (!p.uid && nameKey(p.name) === nameKey(t.name))));
    const person = t.uid || `o-${nameKey(t.name)}`;
    if (!found) create.push({ id: `${s.eventId}__${person}`, eventId: s.eventId, uid: t.uid, name: t.name, attended });
    else if (Boolean(found.attended) !== attended) update.push({ id: found.id, name: t.name, eventId: s.eventId, attended });
  }));
  return { create, update };
}
