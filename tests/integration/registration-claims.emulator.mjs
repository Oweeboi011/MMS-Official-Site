import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { db } from '../../src/backend/functions/src/shared/admin.js';

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run only with the Firestore emulator.');
const run = (...flags) => execFileSync(process.execPath, ['tools/admin/claim-registrations.mjs', '--project', 'demo-registration-claims', ...flags], { encoding: 'utf8' });
await db.doc('registrations/a').set({ userId: 'member', climbId: 'climb', status: 'confirmed' });
await db.doc('registrations/walkin').set({ userId: null, climbId: 'climb' });
await db.doc('climbs/climb').set({ registeredUserIds: ['member'] });
await db.doc('climbInternal/climb').set({ registeredUserIds: ['member'] });
assert.match(run(), /dry run: 1 registration claims/i);
assert.throws(() => run('--apply'), /confirm-writes-paused/);
assert.equal((await db.doc('registrationClaims/member/climbs/climb').get()).exists, false);

await db.doc('registrations/duplicate').set({ userId: 'member', climbId: 'climb', status: 'cancelled' });
assert.throws(() => run('--apply', '--confirm-writes-paused'), /share an account and climb/i);
assert.equal((await db.doc('registrationClaims/member/climbs/climb').get()).exists, false);
await db.doc('registrations/duplicate').delete();

await db.doc('registrationClaims/member/climbs/climb').set({ registrationId: 'other' });
assert.throws(run, /no matching registration/i);
await db.doc('registrationClaims/member/climbs/climb').delete();
await db.doc('climbInternal/climb').update({ registeredUserIds: ['member', 'unverified'] });
assert.throws(run, /roster.*active registration/i);
await db.doc('climbInternal/climb').update({ registeredUserIds: ['member'] });
await db.doc('registrations/a').update({ status: 'cancelled' });
assert.throws(run, /roster.*active registration/i);
await db.doc('registrations/a').update({ status: 'confirmed' });
assert.match(run('--apply', '--confirm-writes-paused'), /claims applied/i);
assert.equal((await db.doc('registrationClaims/member/climbs/climb').get()).get('registrationId'), 'a');
assert.match(run(), /dry run: 0 registration claims/i);
console.log('Registration claim migration rejects collisions and reruns safely.');
