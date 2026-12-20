import { isDeepStrictEqual } from 'node:util';
import { args, connect, FieldValue, main } from './firebaseAdmin.mjs';

function sourceOf(doc, collection, field) {
  return { doc, collection, field, id: doc.id, fees: doc.get(field) };
}

async function publicSources(db) {
  const [climbs, entries] = await Promise.all([
    db.collection('climbs').where('type', '==', 'training').get(),
    db.collection('contentEntries').where('page', '==', 'calendar').get(),
  ]);
  const sessions = entries.docs.filter((doc) => doc.get('data.fees') !== undefined);
  for (const doc of sessions) {
    const course = doc.get('data.course');
    if (doc.get('data.kind') !== 'training' && !(typeof course === 'string' && course)) {
      throw new Error(`Calendar entry ${doc.id} has fees but is not marked as Training; resolve it before migrating.`);
    }
  }
  return [
    ...climbs.docs.map((doc) => sourceOf(doc, 'trainingClimbFees', 'fees')),
    ...sessions.map((doc) => sourceOf(doc, 'trainingSessionFees', 'data.fees')),
  ];
}

function isValid(value, standalone, minimum = 0) {
  return standalone ? Array.isArray(value) : typeof value === 'string' && value.length >= minimum && value.length <= 4000;
}

function migrationOf(source, target) {
  const { fees, collection, id } = source;
  const standalone = collection === 'trainingClimbFees';
  const value = fees === undefined && standalone ? [] : fees;
  const saved = target.get('fees');
  if (!isValid(value, standalone) || (target.exists && !isValid(saved, standalone, 1))) {
    throw new Error(`Invalid fee schedule for ${collection}/${id}; resolve it before migrating.`);
  }
  if (target.exists) {
    if (fees === undefined) return null;
    if (!isDeepStrictEqual(value, saved)) {
      throw new Error(`Found conflicting fee schedules for ${collection}/${id}; resolve them before migrating.`);
    }
  }
  return { source, target, value, writePrivate: !target.exists && value !== '' };
}

async function readPlan(db) {
  const sources = await publicSources(db);
  if (!sources.length) return [];
  const targets = await db.getAll(...sources.map(({ collection, id }) => db.doc(`${collection}/${id}`)));
  return sources.map((source, i) => migrationOf(source, targets[i])).filter(Boolean);
}

function unchanged(before, after) {
  return before.exists === after.exists && (!before.exists || before.updateTime.isEqual(after.updateTime));
}

async function migrate(db, { source, target, value, writePrivate }) {
  await db.runTransaction(async (tx) => {
    const [currentSource, currentTarget] = await tx.getAll(source.doc.ref, target.ref);
    if (!unchanged(source.doc, currentSource) || !unchanged(target, currentTarget)) {
      throw new Error(`Training fee source or destination changed for ${source.collection}/${source.id}; pause writes and rerun the dry run.`);
    }
    if (writePrivate) tx.create(target.ref, { fees: value });
    if (source.fees !== undefined) tx.update(source.doc.ref, { [source.field]: FieldValue.delete() });
  });
}

await main(async () => {
  const { project, flags } = args();
  if (!process.argv.includes('--project') || !project) throw new Error('Pass an explicit --project <project-id>.');
  const apply = flags.includes('--apply');
  const required = ['--confirm-writes-paused', '--confirm-backup-verified', '--confirm-private-readers-ready'];
  if (apply && !required.every((flag) => flags.includes(flag))) {
    throw new Error(`Apply requires ${required.join(', ')}.`);
  }
  const { db } = connect(project);
  const plan = await readPlan(db);
  const climbCount = plan.filter(({ source }) => source.collection === 'trainingClimbFees').length;
  const sessionCount = plan.length - climbCount;
  console.log(`${climbCount} standalone Training schedules and ${sessionCount} calendar ${sessionCount === 1 ? 'session' : 'sessions'} need migration.`);
  if (!apply) return console.log('Dry run only. Review the migration, verify a private backup and pause all affected writers before applying.');
  for (const item of plan) await migrate(db, item);
  console.log('Training fee migration complete. Rerun the dry run before resuming writes.');
});
