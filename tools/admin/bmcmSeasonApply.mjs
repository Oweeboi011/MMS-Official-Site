import { FieldValue } from './firebaseAdmin.mjs';

const entryDoc = (w, by) => ({
  page: 'calendar', title: w.title, status: 'published', submittedBy: by.uid, submittedByName: by.displayName || by.email,
  data: Object.fromEntries(Object.entries({ date: w.date, endDate: w.endDate, place: w.place, kind: w.kind, course: w.course, rosterId: w.eventId }).filter(([, v]) => v)),
  createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), publishedAt: FieldValue.serverTimestamp(),
});

function refsFor(db, planned, participants) {
  const refs = new Map();
  const add = (path) => refs.set(path, db.doc(path));
  for (const p of planned) {
    add(`eventRosterOwners/${p.eventId}`);
    if (!p.climbOnly) add(`contentEntries/${p.entry?.id ?? p.entryId}`);
    if (p.climbOnly) add(`climbs/${p.climb}`);
  }
  for (const p of participants) add(`eventParticipants/${p.id}`);
  return [...refs.values()];
}

function verifyExistingEvent(p, docs) {
  const current = p.climbOnly ? docs.get(`climbs/${p.climb}`) : docs.get(`contentEntries/${p.entry.id}`);
  const version = p.climbOnly ? p.climbVersion : p.entry.version;
  if (!current.exists || !version || !current.updateTime.isEqual(version) ||
      current.get(p.climbOnly ? 'rosterId' : 'data.rosterId') !== p.eventId) {
    throw new Error(`Event ${p.title} changed since planning; rerun the dry run.`);
  }
}

function verifyEvent(p, docs) {
  const owner = docs.get(`eventRosterOwners/${p.eventId}`);
  if (!p.entry && !p.climbOnly) {
    if (owner.exists) throw new Error(`Roster ${p.eventId} is already claimed.`);
    if (docs.get(`contentEntries/${p.entryId}`).exists) throw new Error(`Calendar entry ${p.entryId} already exists; rerun the dry run.`);
    return;
  }
  const expected = p.climbOnly ? '' : p.entry.id;
  if (!owner.exists || owner.get('entryId') !== expected || owner.get('retired') === true ||
      (p.climbOnly && owner.get('climbId') !== p.climb)) {
    throw new Error(`Roster ${p.eventId} has no verified active owner; run the roster migration or resolve the conflict.`);
  }
  verifyExistingEvent(p, docs);
}

function verifyParticipants(create, update, docs) {
  for (const p of create) {
    if (docs.get(`eventParticipants/${p.id}`).exists) throw new Error(`Participant ${p.id} already exists; rerun the dry run.`);
  }
  for (const p of update) {
    const existing = docs.get(`eventParticipants/${p.id}`);
    if (!existing.exists || existing.get('eventId') !== p.eventId || !p.expectedVersion || !existing.updateTime.isEqual(p.expectedVersion)) {
      throw new Error(`Attendance ${p.id} changed since planning; rerun the dry run.`);
    }
  }
}

function writeSeason(tx, db, by, entries, create, update) {
  for (const p of entries) {
    tx.create(db.doc(`contentEntries/${p.entryId}`), entryDoc(p, by));
    tx.create(db.doc(`eventRosterOwners/${p.eventId}`), { entryId: p.entryId });
  }
  for (const p of create) tx.create(db.doc(`eventParticipants/${p.id}`), { eventId: p.eventId, uid: p.uid, name: p.name, attended: p.attended, addedBy: by.uid, updatedAt: FieldValue.serverTimestamp() });
  for (const p of update) tx.update(db.doc(`eventParticipants/${p.id}`), { attended: p.attended, updatedAt: FieldValue.serverTimestamp() });
}

export async function applySeason(db, by, planned, create, update, dryRun = false) {
  const ids = planned.map((p) => p.eventId);
  if (new Set(ids).size !== ids.length) throw new Error('Multiple events use the same roster ID; resolve the collision before importing.');
  const participantIds = [...create, ...update].map((p) => p.id);
  if (new Set(participantIds).size !== participantIds.length) throw new Error('Multiple trainees map to one participant; resolve the duplicate before importing.');
  const newEntries = planned.filter((p) => !p.entry && !p.climbOnly);
  if (newEntries.length * 2 + create.length + update.length > 500) throw new Error('Import exceeds the atomic write limit; split the season into smaller imports.');
  if ([...create, ...update].some((p) => !ids.includes(p.eventId))) throw new Error('A participant refers to an unplanned roster.');
  if (!planned.length) return;

  await db.runTransaction(async (tx) => {
    const snapshots = await tx.getAll(...refsFor(db, planned, [...create, ...update]));
    const docs = new Map(snapshots.map((s) => [s.ref.path, s]));
    for (const p of planned) verifyEvent(p, docs);
    verifyParticipants(create, update, docs);
    if (dryRun) return;
    writeSeason(tx, db, by, newEntries, create, update);
  });
}
