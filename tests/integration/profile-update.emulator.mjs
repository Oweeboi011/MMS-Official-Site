import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { adminAuth, db } from '../../src/backend/functions/src/shared/admin.js';
import { deleteUserAccount, updateUserProfile } from '../../src/backend/functions/src/callables/users.js';
import { beginProfileCorrection, discardProfileCorrection, recoverProfileCorrection } from '../../src/backend/functions/src/shared/profileCorrections.js';
import { beginAccountDeletion, prepareAccountDeletion, recoverAccountDeletion } from '../../src/backend/functions/src/shared/accountDeletion.js';
import { onRegistrationDetailsWritten } from '../../src/backend/functions/src/triggers/memberDetails.js';

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error('Run only with the Auth and Firestore emulators.');
const tool = 'tools/admin/recover-profile-correction.mjs';
const runTool = (uid, ...flags) => execFileSync(process.execPath, [tool, uid, '--project', 'demo-profile', ...flags], { encoding: 'utf8' });
assert.throws(() => execFileSync(process.execPath, ['tools/admin/swap-account.mjs', '--project', 'demo-profile', '--apply']), /confirm-writes-paused/);
for (const legacy of ['move-account-data', 'copy-old-data']) {
  assert.throws(() => execFileSync(process.execPath, [`tools/admin/${legacy}.mjs`, '--project', 'demo-profile', '--apply']), /This tool is read-only/);
}
await db.doc('users/admin').set({ role: 'admin' });
await adminAuth.createUser({ uid: 'member', email: 'member@example.test', displayName: 'Old Name' });
await db.doc('users/member').set({ name: 'Old Name', role: 'member' });
await db.doc('groupMembers/member').set({ name: 'Old Name', groups: ['tcom'] });
await updateUserProfile.run({ auth: { uid: 'admin' }, data: { uid: 'member', displayName: 'New Name' } });
assert.equal((await adminAuth.getUser('member')).displayName, 'New Name');
assert.equal((await db.doc('users/member').get()).get('name'), 'New Name');
assert.equal((await db.doc('memberDetails/member').get()).get('fullName'), 'New Name');
assert.equal((await db.doc('groupMembers/member').get()).get('name'), 'New Name');
const audits = await db.collection('auditLog').where('targetId', '==', 'member').get();
assert.equal(audits.size, 1);
assert.equal(audits.docs[0].get('action'), 'profile corrected');
assert.equal(audits.docs[0].get('targetLabel'), undefined);

await adminAuth.createUser({ uid: 'locked', email: 'locked@example.test' });
await db.doc('users/locked').set({ role: 'member' });
await beginProfileCorrection(db, 'locked', { displayName: 'New Name' }, 'admin', 'locked-correction');
await assert.rejects(deleteUserAccount.run({ auth: { uid: 'admin' }, data: { uid: 'locked' } }), /progress|reconcil/i);
assert.equal((await adminAuth.getUser('locked')).uid, 'locked');
await discardProfileCorrection(db, 'locked', 'locked-correction');

await db.doc('users/backfill').set({ role: 'member', name: 'Example', groups: ['tcom'] });
await beginProfileCorrection(db, 'backfill', { displayName: 'New Name' }, 'admin', 'backfill-correction');
const runBackfill = () => execFileSync(process.execPath, ['tools/admin/backfill-group-members.mjs', '--project', 'demo-profile'], { encoding: 'utf8' });
assert.throws(runBackfill, /in progress|reconcil/i);
assert.equal((await db.doc('groupMembers/backfill').get()).exists, false);
await discardProfileCorrection(db, 'backfill', 'backfill-correction');
runBackfill();
assert.equal((await db.doc('groupMembers/backfill').get()).get('name'), 'Example');

await db.doc('users/trigger-user').set({ role: 'member' });
await beginAccountDeletion(db, 'trigger-user', 'admin', 'trigger-deletion');
const lateRegistration = { params: { regId: 'old-registration' }, data: { after: { data: () => ({ userId: 'trigger-user', mobile: '123' }) } } };
await onRegistrationDetailsWritten.run(lateRegistration);
assert.equal((await db.doc('memberDetails/trigger-user').get()).exists, false);
assert.equal(await recoverAccountDeletion(db, adminAuth, 'trigger-user'), 'unchanged');
await db.doc('users/trigger-user').delete();
await onRegistrationDetailsWritten.run(lateRegistration);
assert.equal((await db.doc('memberDetails/trigger-user').get()).exists, false);

await adminAuth.createUser({ uid: 'deleting', email: 'deleting@example.test' });
await db.doc('users/deleting').set({ role: 'member' });
const deleteUser = adminAuth.deleteUser.bind(adminAuth);
let releaseDelete;
let deletionStarted;
const deleteStarted = new Promise((resolve) => { deletionStarted = resolve; });
const deleteGate = new Promise((resolve) => { releaseDelete = resolve; });
adminAuth.deleteUser = async () => {
  deletionStarted();
  await deleteGate;
  throw Object.assign(new Error('network failure'), { code: 'auth/internal-error' });
};
try {
  const deleting = deleteUserAccount.run({ auth: { uid: 'admin' }, data: { uid: 'deleting' } });
  await deleteStarted;
  await assert.rejects(updateUserProfile.run({ auth: { uid: 'admin' }, data: { uid: 'deleting', displayName: 'New Name' } }), /progress|reconcil/i);
  releaseDelete();
  await assert.rejects(deleting, /reconcil/i);
} finally {
  releaseDelete();
  adminAuth.deleteUser = deleteUser;
}
assert.equal((await db.doc('profileCorrections/deleting').get()).get('stage'), 'deletion-prepared');
assert.throws(() => runTool('deleting', '--apply', '--confirm-worker-drained', '--confirm-auth-writes-paused'), /verify.*original/i);
assert.match(runTool('deleting', '--apply', '--confirm-worker-drained', '--confirm-auth-writes-paused', '--confirm-original-account'), /unchanged/);
assert.equal((await adminAuth.getUser('deleting')).uid, 'deleting');

await adminAuth.createUser({ uid: 'delete-recover', email: 'delete-recover@example.test' });
await db.doc('users/delete-recover').set({ role: 'member' });
await db.doc('memberDetails/delete-recover').set({ fullName: 'Example' });
await beginAccountDeletion(db, 'delete-recover', 'admin', 'deletion-operation');
await prepareAccountDeletion(db, 'delete-recover', 'deletion-operation', (await adminAuth.getUser('delete-recover')).metadata.creationTime);
await deleteUser('delete-recover');
await assert.rejects(recoverAccountDeletion(db, adminAuth, 'delete-recover', async () => { throw new Error('purge unavailable'); }), /purge unavailable/);
assert.equal((await db.doc('profileCorrections/delete-recover').get()).exists, true);
assert.equal(await recoverAccountDeletion(db, adminAuth, 'delete-recover', async (database, uid) => database.doc(`memberDetails/${uid}`).delete()), 'completed');
assert.equal((await db.doc('memberDetails/delete-recover').get()).exists, false);
assert.equal((await db.doc('auditLog/account-deletion-deletion-operation').get()).get('action'), 'account deletion reconciled');

await adminAuth.createUser({ uid: 'orphan', email: 'orphan@example.test', displayName: 'Old Name' });
await db.doc('groupMembers/orphan').set({ name: 'Old Name' });
await assert.rejects(
  updateUserProfile.run({ auth: { uid: 'admin' }, data: { uid: 'orphan', displayName: 'New Name' } }),
  /account records.*missing/i,
);
assert.equal((await adminAuth.getUser('orphan')).displayName, 'Old Name');
assert.equal((await db.doc('memberDetails/orphan').get()).exists, false);
assert.equal((await db.doc('groupMembers/orphan').get()).get('name'), 'Old Name');

await adminAuth.createUser({ uid: 'concurrent', email: 'concurrent@example.test', displayName: 'Old Name' });
await db.doc('users/concurrent').set({ name: 'Old Name', role: 'member' });
const updateUser = adminAuth.updateUser.bind(adminAuth);
let release;
let started;
const startedPromise = new Promise((resolve) => { started = resolve; });
const gate = new Promise((resolve) => { release = resolve; });
let calls = 0;
adminAuth.updateUser = async (...args) => {
  if (++calls === 1) { started(); await gate; }
  return updateUser(...args);
};
try {
  const first = updateUserProfile.run({ auth: { uid: 'admin' }, data: { uid: 'concurrent', displayName: 'First Name' } });
  await startedPromise;
  await assert.rejects(
    updateUserProfile.run({ auth: { uid: 'admin' }, data: { uid: 'concurrent', displayName: 'Second Name' } }),
    /correction.*(progress|reconcil)/i,
  );
  release();
  await first;
  assert.equal((await adminAuth.getUser('concurrent')).displayName, 'First Name');
  assert.equal((await db.doc('users/concurrent').get()).get('name'), 'First Name');
} finally {
  release();
  adminAuth.updateUser = updateUser;
}

await adminAuth.createUser({ uid: 'recover', email: 'recover@example.test', displayName: 'Old Name' });
await db.doc('users/recover').set({ name: 'Old Name', role: 'member' });
adminAuth.updateUser = async (...args) => { await updateUser(...args); throw Object.assign(new Error('network failure'), { code: 'auth/internal-error' }); };
try {
  await assert.rejects(updateUserProfile.run({ auth: { uid: 'admin' }, data: { uid: 'recover', displayName: 'New Name' } }), /reconcil/i);
} finally {
  adminAuth.updateUser = updateUser;
}
assert.equal((await db.doc('profileCorrections/recover').get()).get('stage'), 'prepared');
assert.equal((await db.doc('users/recover').get()).get('name'), 'Old Name');
await assert.rejects(updateUserProfile.run({ auth: { uid: 'admin' }, data: { uid: 'recover', displayName: 'Other Name' } }), /reconcil/i);
assert.match(runTool('recover'), /dry run.*prepared/i);
assert.throws(() => runTool('recover', '--apply', '--confirm-worker-drained'), /confirm-auth-writes-paused/);
assert.equal((await db.doc('profileCorrections/recover').get()).exists, true);
assert.match(runTool('recover', '--apply', '--confirm-worker-drained', '--confirm-auth-writes-paused'), /completed/);
assert.equal((await db.doc('users/recover').get()).get('name'), 'New Name');
assert.equal((await db.doc('profileCorrections/recover').get()).exists, false);
const recoveredAudits = await db.collection('auditLog').where('targetId', '==', 'recover').get();
assert.equal(recoveredAudits.docs[0].get('action'), 'profile correction reconciled');

adminAuth.updateUser = async () => { throw Object.assign(new Error('network failure'), { code: 'auth/internal-error' }); };
try {
  await assert.rejects(updateUserProfile.run({ auth: { uid: 'admin' }, data: { uid: 'recover', displayName: 'Later Name' } }), /reconcil/i);
} finally {
  adminAuth.updateUser = updateUser;
}
assert.equal(await recoverProfileCorrection(db, adminAuth, 'recover'), 'unchanged');
assert.equal((await db.doc('users/recover').get()).get('name'), 'New Name');

adminAuth.updateUser = async () => { throw Object.assign(new Error('network failure'), { code: 'auth/internal-error' }); };
try {
  await assert.rejects(updateUserProfile.run({ auth: { uid: 'admin' }, data: { uid: 'recover', displayName: 'Later Name' } }), /reconcil/i);
} finally {
  adminAuth.updateUser = updateUser;
}
await updateUser('recover', { displayName: 'External Name' });
await assert.rejects(recoverProfileCorrection(db, adminAuth, 'recover'), /changed.*review/i);
assert.equal((await db.doc('profileCorrections/recover').get()).exists, true);
await db.doc('profileCorrections/malformed').set({ operationId: 'bad', actorUid: 'admin', changes: {}, stage: 'starting' });
await assert.rejects(recoverProfileCorrection(db, adminAuth, 'malformed'), /malformed/i);
assert.equal((await db.doc('profileCorrections/malformed').get()).exists, true);
console.log('Profile corrections are serialized and ambiguous failures require safe reconciliation.');
