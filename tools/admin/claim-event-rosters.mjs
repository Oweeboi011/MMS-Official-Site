// Dry run by default. Pause calendar, climb, RSVP and attendance writes before --apply.
import { createServer } from 'vite';
import { createHash } from 'node:crypto';
import { args, connect, main } from './firebaseAdmin.mjs';
import { isValidRosterId, planRosterOwners } from './eventRosterPlan.mjs';

async function siteData() {
  const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
  try {
    const [{ PLANNED_EVENTS }, { eventId }, { mapClimb, climbEvents, isPublic }] = await Promise.all([
      server.ssrLoadModule('/src/frontend/data/plannedEvents.ts'),
      server.ssrLoadModule('/src/frontend/data/eventRsvp.ts'),
      server.ssrLoadModule('/src/frontend/data/climbs.ts'),
    ]);
    return { PLANNED_EVENTS, eventId, mapClimb, climbEvents, isPublic };
  } finally {
    await server.close();
  }
}

function climbRosterEvents(d, site) {
  const raw = d.data();
  const data = { ...raw, id: d.id, startDate: raw.startDate?.toDate?.() ?? raw.startDate, endDate: raw.endDate?.toDate?.() ?? raw.endDate };
  const mapped = site.mapClimb(data, new Date());
  const events = site.climbEvents([mapped]);
  if (events.length) return events.map((event) => ({ ...event, published: site.isPublic(data) }));
  if (raw.startDate != null && raw.startDate !== '') throw new Error(`Climb ${d.id} has an invalid start date; resolve it before migration.`);
  const hash = createHash('sha256').update(d.id).digest('hex').slice(0, 32);
  const prefix = mapped.type === 'Training' ? 'm--' : '';
  return [{
    climbId: d.id, rosterId: mapped.rosterId, start: '0000-00-00', title: mapped.title,
    proposedRosterId: mapped.rosterId ? undefined : `0000-00-00-${prefix}climb--${hash}`,
    published: site.isPublic(data),
  }];
}

function findStaleSamples(owners, ids, entries) {
  const stale = owners.filter((d) => d.get('entryId') === `sample--${d.id}` && d.get('retired') !== true && !ids.has(d.id));
  for (const owner of stale) {
    if (entries.some((entry) => entry.id === owner.get('entryId'))) {
      throw new Error(`Sample roster ${owner.id} no longer matches its calendar entry; resolve it before migration.`);
    }
  }
  return stale;
}

async function currentPlan(db, site) {
  const [entries, climbs, participants, rsvps, owners] = await Promise.all([
    db.collection('contentEntries').where('page', '==', 'calendar').get(),
    db.collection('climbs').get(),
    db.collection('eventParticipants').select('eventId', 'uid').get(),
    db.collection('eventRsvps').select('eventId').get(),
    db.collection('eventRosterOwners').get(),
  ]);
  const calendar = entries.docs.map((d) => ({ ...d.data(), id: d.id }));
  const climbEvents = climbs.docs.flatMap((d) => climbRosterEvents(d, site));
  const plan = planRosterOwners(calendar, climbEvents, site.PLANNED_EVENTS, site.eventId);
  const ids = new Set(plan.map((p) => p.rosterId));
  const existing = new Map(owners.docs.map((d) => [d.id, d.data()]));
  const staleSamples = findStaleSamples(owners.docs, ids, entries.docs);
  const mismatchedParticipants = participants.docs.filter((d) => {
    const uid = d.get('uid');
    return uid !== undefined && uid !== '' && (typeof uid !== 'string' || d.id !== `${d.get('eventId')}__${uid}`);
  }).length;
  for (const d of [...participants.docs, ...rsvps.docs]) {
    const rosterId = d.get('eventId');
    if (!isValidRosterId(rosterId)) {
      throw new Error('An attendance or RSVP record has an invalid event ID; investigate before migration.');
    }
    if (!ids.has(rosterId) && !existing.has(rosterId)) {
      ids.add(rosterId);
      plan.push({ rosterId, entryId: '', updateEntry: false });
    }
  }
  for (const p of plan) {
    if (existing.has(p.rosterId) && (existing.get(p.rosterId).entryId !== p.entryId || existing.get(p.rosterId).retired === true ||
        (existing.get(p.rosterId).climbId && existing.get(p.rosterId).climbId !== p.climbId))) {
      throw new Error(`Roster ID ${p.rosterId} already has a different owner; resolve it before migration.`);
    }
  }
  const unverifiedClimbs = plan.filter((p) => p.climbId && existing.get(p.rosterId)?.climbId !== p.climbId);
  return { plan, entries: new Map(entries.docs.map((d) => [d.id, d])), climbs: new Map(climbs.docs.map((d) => [d.id, d])), unverifiedClimbs, staleSamples, mismatchedParticipants };
}

function verifyMigrationOwner(owner, item) {
  if (owner.exists && (owner.get('entryId') !== item.entryId || owner.get('retired') === true ||
      (owner.get('climbId') && owner.get('climbId') !== item.climbId))) {
    throw new Error(`Roster ID ${item.rosterId} changed owner or was retired; stop and investigate.`);
  }
}

function verifyMigrationSource(original, current, kind) {
  if (original && (!current.exists || !current.updateTime.isEqual(original.updateTime))) {
    throw new Error(`${kind} ${original.id} changed during migration; rerun the dry run.`);
  }
}

async function apply(db, { plan, entries, climbs, staleSamples }) {
  for (const item of plan) {
    const ownerRef = db.doc(`eventRosterOwners/${item.rosterId}`);
    const entry = entries.get(item.entryId);
    const climb = climbs.get(item.climbId);
    await db.runTransaction(async (tx) => {
      const owner = await tx.get(ownerRef);
      const current = entry ? await tx.get(entry.ref) : null;
      const currentClimb = climb ? await tx.get(climb.ref) : null;
      verifyMigrationOwner(owner, item);
      verifyMigrationSource(entry, current, 'Calendar entry');
      verifyMigrationSource(climb, currentClimb, 'Climb');
      if (!owner.exists) tx.create(ownerRef, { entryId: item.entryId, ...(item.climbId ? { climbId: item.climbId } : {}) });
      else if (item.climbId && !owner.get('climbId')) tx.update(ownerRef, { climbId: item.climbId });
      if (item.updateEntry) tx.update(entry.ref, { 'data.rosterId': item.rosterId });
      if (item.updateClimb) tx.update(climb.ref, { rosterId: item.rosterId });
    });
  }
  for (const original of staleSamples) {
    await db.runTransaction(async (tx) => {
      const owner = await tx.get(original.ref);
      const entry = await tx.get(db.doc(`contentEntries/${original.get('entryId')}`));
      verifyMigrationSource(original, owner, 'Sample roster');
      if (entry.exists) throw new Error(`Sample roster ${original.id} gained an entry during migration; rerun the dry run.`);
      tx.update(original.ref, { retired: true });
    });
  }
}

await main(async () => {
  const { project, flags } = args();
  if (flags.includes('--apply') && !flags.includes('--confirm-writes-paused')) {
    throw new Error('Back up the data and pause calendar, climb, RSVP and attendance writes before --apply --confirm-writes-paused.');
  }
  const { db } = connect(project);
  const result = await currentPlan(db, await siteData());
  console.log(`${result.plan.length} roster owners; ${result.plan.filter((p) => p.updateEntry).length} calendar entries and ${result.plan.filter((p) => p.updateClimb).length} climbs need a stable ID.`);
  if (result.mismatchedParticipants) {
    const suffix = result.mismatchedParticipants === 1 ? 'record needs' : 'records need';
    console.log(`${result.mismatchedParticipants} account-linked attendance ${suffix} identity reconciliation.`);
  }
  for (const p of result.unverifiedClimbs) console.log(`  verify climb ${p.climbId} owns ${p.rosterId}`);
  for (const sample of result.staleSamples) console.log(`  retire removed sample ${sample.id}`);
  if (!flags.includes('--apply')) return console.log('Dry run only. Pause writes, back up data and review conflicts before --apply.');
  if (result.mismatchedParticipants) throw new Error('Account-linked attendance records need identity reconciliation before migration.');
  if (result.unverifiedClimbs.length && !flags.includes('--confirm-climb-owners')) throw new Error('Review every climb roster against its historical attendance, then add --confirm-climb-owners.');
  await apply(db, result);
  console.log('Roster owners and stable IDs saved.');
});
