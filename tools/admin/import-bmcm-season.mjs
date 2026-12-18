// One BMCM season into the TCom trainee tracker: calendar sessions (course BMCM), each trainee on every session's
// Trainees list, attended ticks from the sheet. Names come from a CSV kept outside the repo. Dry run unless --apply.
//   node tools/admin/import-bmcm-season.mjs <sheet.csv> --by <email> [--season <json>] [--project <id>] [--apply --confirm-writes-paused]
import { readFileSync } from 'node:fs';
import { calendarEntryId, calendarRosterId, climbSession, matchAccount, matchEntry, parseSheet, planParticipants } from './bmcmSeasonPlan.mjs';
import { applySeason } from './bmcmSeasonApply.mjs';
import { args, connect, findAccount, main } from './firebaseAdmin.mjs';

const IN_LIMIT = 30;
const option = (name, fallback) => {
  const all = process.argv.slice(2);
  return all.includes(name) ? all[all.indexOf(name) + 1] : fallback;
};

async function calendarEntries(db) {
  const snap = await db.collection('contentEntries').where('page', '==', 'calendar').get();
  return snap.docs.map((d) => ({ ...d.get('data'), id: d.id, title: String(d.get('title') ?? ''), version: d.updateTime, removed: d.get('data.removed') === '1' }));
}

async function participants(db, ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += IN_LIMIT) {
    const snap = await db.collection('eventParticipants').where('eventId', 'in', ids.slice(i, i + IN_LIMIT)).get();
    out.push(...snap.docs.map((d) => ({ id: d.id, eventId: d.get('eventId'), uid: d.get('uid') ?? '', name: d.get('name') ?? '', attended: d.get('attended') === true, version: d.updateTime })));
  }
  return out;
}

// Each wanted calendar item → reuse an entry or create one; stops on an ambiguous match or a non-BMCM session match.
function planEntries(wanted, entries) {
  const planned = wanted.map((w) => {
    const m = matchEntry(w, entries);
    if (m.ambiguous) {
      const matches = m.ambiguous.map((e) => `${e.title} (${e.date}, ${e.id})`).join(' / ');
      throw new Error(`"${w.title}" (${w.date}) has ambiguous matches: ${matches}. Set entryId, or a new entryId with createNew, in the season file.`);
    }
    if (m.entry && w.course && m.entry.course !== 'bmcm') throw new Error(`"${m.entry.title}" (${w.date}) exists but is not a BMCM session; set its Training course to BMCM first.`);
    const entryId = calendarEntryId(w, m.entry);
    return { ...w, entry: m.entry, entryId, eventId: calendarRosterId(w, m.entry, entryId) };
  });
  const used = planned.filter((p) => p.entry).map((p) => p.entry.id);
  const twice = used.find((id, i) => used.indexOf(id) !== i);
  if (twice) throw new Error(`Two season items match the same calendar entry (${twice}); split or rename it first.`);
  return planned;
}

const action = (p) => {
  if (p.climbOnly) return 'climb ';
  return p.entry ? 'reuse ' : 'create';
};

function report({ label, season, trainees, planned, create, update }) {
  console.log(`${label}: ${trainees.length} trainees`);
  for (const p of planned) console.log(`  ${action(p)} ${p.date} ${p.entry?.title ?? p.title}${p.course || p.climbOnly ? '' : ' (calendar only)'}`);
  season.sessions.forEach((s, i) => {
    if (!s.date && !s.climb) console.log(`  skip   "${s.sheet}": no date (${trainees.filter((t) => t.ticks[i]).length} ticked in the sheet)`);
  });
  for (const t of trainees) console.log(`  ${t.uid ? 'account   ' : 'no account'} ${t.name}: ${t.ticks.filter(Boolean).length}/${t.ticks.length} ticked`);
  console.log(`  trainee entries: ${create.length} to add, ${update.length} attendance changes`);
  update.forEach((u) => console.log(`    change ${u.name} @ ${u.eventId} → ${u.attended ? 'attended' : 'not attended'}`));
}

await main(async () => {
  const { project, flags, positional } = args();
  const [csv] = positional.filter((p) => !p.endsWith('.json') && p !== option('--by'));
  const who = option('--by', '');
  if (!csv || !who) throw new Error('Usage: import-bmcm-season.mjs <sheet.csv> --by <email> [--season <json>] [--apply]');
  if (flags.includes('--apply') && !flags.includes('--confirm-writes-paused')) {
    throw new Error('Back up the data and pause calendar, climb, RSVP and attendance writes before --apply --confirm-writes-paused.');
  }
  const season = JSON.parse(readFileSync(option('--season', 'data/bmcm-season-2026.json'), 'utf8'));
  const { db, auth } = connect(project);
  const by = await findAccount(auth, who);

  const trainees = parseSheet(readFileSync(csv, 'utf8'), season.sessions);
  const accounts = (await db.collection('users').select('name', 'displayName').get()).docs
    .map((d) => ({ uid: d.id, name: String(d.get('name') || d.get('displayName') || '') })).filter((a) => a.name);
  trainees.forEach((t) => { t.uid = matchAccount(t.name, accounts); });

  const entries = await calendarEntries(db);
  const dated = season.sessions.filter((s) => s.date && !s.climb).map((s) => ({ ...s, kind: 'training', course: 'bmcm' }));
  const climbs = await Promise.all(season.sessions.filter((s) => s.climb).map(async (s) => {
    const d = await db.doc(`climbs/${s.climb}`).get();
    return { ...climbSession(s, d.exists ? { type: d.get('type'), title: d.get('title'), startDate: d.get('startDate').toDate() } : null), climbVersion: d.updateTime };
  }));
  const plannedSessions = [...planEntries(dated, entries), ...climbs];
  const plannedEvents = planEntries(season.events ?? [], entries);
  const sessions = season.sessions.map((s) => plannedSessions.find((p) => p.sheet === s.sheet) ?? { ...s, eventId: '' });
  const existing = await participants(db, plannedSessions.map((s) => s.eventId));
  const { create, update } = planParticipants(trainees, sessions, existing);
  for (const item of update) item.expectedVersion = existing.find((p) => p.id === item.id).version;

  report({ label: `${project}, by ${by.email}`, season, trainees, planned: [...plannedSessions, ...plannedEvents], create, update });
  const dryRun = !flags.includes('--apply');
  await applySeason(db, by, [...plannedSessions, ...plannedEvents], create, update, dryRun);
  if (dryRun) return console.log('Dry run. Back up data and pause roster writes before --apply --confirm-writes-paused.');
  console.log('imported');
});
