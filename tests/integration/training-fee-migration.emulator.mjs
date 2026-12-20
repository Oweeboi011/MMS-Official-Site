import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { connect } from '../../tools/admin/firebaseAdmin.mjs';

const project = 'demo-training-fees';
if (!process.env.FIRESTORE_EMULATOR_HOST || process.env.GCLOUD_PROJECT !== project) {
  throw new Error('Run only with the Firestore emulator and demo-training-fees project.');
}

const { db } = connect(project);
const script = 'tools/admin/move-training-fees.mjs';
function run(...flags) {
  const result = spawnSync(process.execPath, [script, '--project', project, ...flags], { encoding: 'utf8' });
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}

const apply = ['--apply', '--confirm-writes-paused', '--confirm-backup-verified', '--confirm-private-readers-ready'];
const fees = [{ label: 'Shared gear', amount: '150', optional: true, shareable: true, session: 'Practical' }];
const sessionFees = 'Session kit | 80';
const climb = db.doc('climbs/training-course');
const schedule = db.doc('trainingClimbFees/training-course');
const empty = db.doc('climbs/unpriced-training');
const event = db.doc('contentEntries/training-session');
const eventSchedule = db.doc('trainingSessionFees/training-session');
const open = db.doc('climbs/open-climb');
const reg = db.doc('registrations/registered-trainee');
const savedRegistration = { climbId: climb.id, feeBreakdown: fees, amountPaid: 150 };
const batch = db.batch();
batch.set(climb, { type: 'training', fees, rosterId: 'training-roster' });
batch.set(empty, { type: 'training' });
batch.set(event, { page: 'calendar', status: 'published', data: { course: 'bmcm', fees: sessionFees, expenses: 'Transport' } });
batch.set(open, { type: 'minor', fees });
batch.set(reg, savedRegistration);
await batch.commit();

assert.deepEqual((await climb.get()).get('fees'), fees);
const dryRun = run();
assert.equal(dryRun.status, 0, dryRun.output);
assert.match(dryRun.output, /2 standalone Training schedules and 1 calendar session need migration/);
assert.equal((await schedule.get()).exists, false);

const missingConfirmation = run('--apply', '--confirm-writes-paused');
assert.notEqual(missingConfirmation.status, 0);
assert.match(missingConfirmation.output, /confirm-backup-verified/);
assert.notEqual(run(...apply.slice(0, -1)).status, 0);
await schedule.set({ fees: [] });
const conflict = run(...apply);
assert.notEqual(conflict.status, 0);
assert.match(conflict.output, /conflicting fee schedules/);
assert.equal((await event.get()).get('data.fees'), sessionFees);
assert.deepEqual((await climb.get()).get('fees'), fees);
await schedule.set({ fees });

const migrated = run(...apply);
assert.equal(migrated.status, 0, migrated.output);
assert.equal((await climb.get()).get('fees'), undefined);
assert.equal((await climb.get()).get('rosterId'), 'training-roster');
assert.deepEqual((await schedule.get()).get('fees'), fees);
assert.deepEqual((await db.doc(`trainingClimbFees/${empty.id}`).get()).get('fees'), []);
assert.equal((await event.get()).get('data.fees'), undefined);
assert.equal((await event.get()).get('data.expenses'), 'Transport');
assert.equal((await eventSchedule.get()).get('fees'), sessionFees);
assert.deepEqual((await open.get()).get('fees'), fees);
assert.deepEqual((await reg.get()).data(), savedRegistration);

const rerun = run(...apply);
assert.equal(rerun.status, 0, rerun.output);
assert.match(rerun.output, /0 standalone Training schedules and 0 calendar sessions need migration/);
console.log('Training fee migration preserved schedules, expenses and registrations; conflicts and idempotent retries passed.');
