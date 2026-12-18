import assert from 'node:assert/strict';
import { db } from '../../src/backend/functions/src/shared/admin.js';
import { getProfileClimbs } from '../../src/backend/functions/src/callables/profileClimbs.js';

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run only with the Firestore emulator.');

const batch = db.batch();
for (let i = 0; i < 100; i++) {
  batch.set(db.doc(`climbs/timestamp-${i}`), {
    startDate: new Date(Date.UTC(2020, 0, 31 - Math.floor(i / 4))),
    status: 'completed',
    officers: [{ uid: 'member', role: 'Leader' }],
  });
}
batch.set(db.doc('climbs/newer-string'), {
  startDate: '2021-01-01',
  status: 'completed',
  officers: [{ uid: 'member', role: 'Leader' }],
});
await batch.commit();

const result = await getProfileClimbs.run({ auth: { uid: 'viewer' }, data: { uid: 'member' } });
assert.equal(result.climbs.length, 10);
assert.equal(result.climbs[0].id, 'newer-string');
console.log('Profile history includes newer legacy dates across Firestore pages.');
