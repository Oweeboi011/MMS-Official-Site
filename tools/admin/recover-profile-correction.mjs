import { args, connect, main } from './firebaseAdmin.mjs';
import { recoverProfileCorrection } from '../../src/backend/functions/src/shared/profileCorrections.js';
import { recoverAccountDeletion } from '../../src/backend/functions/src/shared/accountDeletion.js';

function validateArgs(flags, positional) {
  const allowed = ['--apply', '--confirm-worker-drained', '--confirm-auth-writes-paused', '--confirm-original-account'];
  if (flags.some((flag) => !allowed.includes(flag)) || positional.length !== 1 ||
      !positional[0] || positional[0].length > 128 || positional[0].includes('/')) {
    throw new Error('Provide one account UID and optional --project <id>, --apply, --confirm-worker-drained, --confirm-auth-writes-paused and --confirm-original-account.');
  }
}

await main(async () => {
  const { project, flags, positional } = args();
  validateArgs(flags, positional);
  const apply = flags.includes('--apply');
  if (apply && (!flags.includes('--confirm-worker-drained') || !flags.includes('--confirm-auth-writes-paused'))) {
    throw new Error('Apply requires --confirm-worker-drained and --confirm-auth-writes-paused.');
  }
  const { db, auth } = connect(project);
  const snap = await db.doc(`profileCorrections/${positional[0]}`).get();
  if (!snap.exists) throw new Error('No pending profile correction.');
  const stage = snap.get('stage');
  const deletion = ['deletion-starting', 'deletion-prepared'].includes(stage);
  if (!apply) {
    console.log(`Dry run: pending account operation at stage ${['starting', 'prepared', 'deletion-starting', 'deletion-prepared'].includes(stage) ? stage : 'unrecognized'}; no changes made.`);
    return;
  }
  const result = deletion
    ? await recoverAccountDeletion(db, auth, positional[0], undefined, flags.includes('--confirm-original-account'))
    : await recoverProfileCorrection(db, auth, positional[0]);
  console.log(`Account operation ${result}.`);
});
