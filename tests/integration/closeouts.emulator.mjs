import assert from 'node:assert/strict';
import { db } from '../../src/backend/functions/src/shared/admin.js';
import { recordClimbCloseout, reviewClimbCloseout } from '../../src/backend/functions/src/callables/closeouts.js';
import { remindOpenClimbCloseouts } from '../../src/backend/functions/src/scheduled/closeouts.js';
import { onClimbCompletedForCloseout } from '../../src/backend/functions/src/triggers/closeouts.js';

if (!process.env.FIRESTORE_EMULATOR_HOST || process.env.GCLOUD_PROJECT !== 'demo-closeout') {
  throw new Error('Run only with the Firestore emulator and demo-closeout project.');
}

const climbId = 'closeout-emulator';
const climb = db.doc(`climbs/${climbId}`);
const report = db.doc(`climbCloseouts/${climbId}`);
const now = Date.UTC(2026, 0, 12);
const batch = db.batch();
batch.set(db.doc('users/closeout-admin'), { role: 'admin' });
batch.set(db.doc('users/closeout-reviewer'), { role: 'member', groups: ['execom'] });
batch.set(climb, { title: 'Test climb', type: 'minor', status: 'open', officers: [{ userId: 'closeout-admin' }] });
await batch.commit();

const before = await climb.get();
await climb.update({ status: 'completed' });
const after = await climb.get();
const completion = { params: { climbId }, time: new Date(now - 8 * 86400000).toISOString(), data: { before, after } };
await onClimbCompletedForCloseout.run(completion);
assert.equal((await report.get()).get('status'), 'missing');
const required = db.doc(`notifications/closeout_required_${climbId}_closeout-admin`);
assert.equal((await required.get()).get('link'), `/admin/climbs/${climbId}`);
await required.update({ read: true });
await onClimbCompletedForCloseout.run(completion);
assert.equal((await required.get()).get('read'), true);

const notice = db.doc(`notifications/closeout_overdue_${climbId}_closeout-admin_0`);
assert.deepEqual(await remindOpenClimbCloseouts(now), { overdue: 1, notifications: 1 });
await notice.update({ read: true });
assert.deepEqual(await remindOpenClimbCloseouts(now), { overdue: 1, notifications: 0 });
assert.equal((await notice.get()).get('read'), true);

const file = (data) => recordClimbCloseout.run({ auth: { uid: 'closeout-admin' }, data: { climbId, ...data } });
const review = (data) => reviewClimbCloseout.run({ auth: { uid: 'closeout-reviewer' }, data: { climbId, ...data } });
const draft = { status: 'draft', requestId: 'draft-1', expectedRevision: 0, narrative: 'First draft' };
await file(draft);
await file(draft);
assert.equal((await report.get()).get('revision'), 1);

const submission = {
  status: 'submitted', requestId: 'submit-1', expectedRevision: 1, narrative: 'First filed report',
  actualDates: '2026-01-01', actualLocation: 'Test trail', actualItinerary: 'Day hike', attendanceConfirmed: true,
};
await file(submission);
await file(submission);
assert.deepEqual(await remindOpenClimbCloseouts(now), { overdue: 0, notifications: 0 });
await assert.rejects(file({ ...draft, requestId: 'late-draft' }), { code: 'failed-precondition' });
await review({ submissionVersion: 1, outcome: 'changes_requested', note: 'Clarify the itinerary.' });
await file({ ...submission, requestId: 'submit-2', expectedRevision: 2, narrative: 'Corrected report' });
await assert.rejects(review({ submissionVersion: 1, outcome: 'approved' }), { code: 'failed-precondition' });
await review({ submissionVersion: 2, outcome: 'approved' });

assert.equal((await report.get()).get('review.status'), 'approved');
assert.equal((await report.collection('versions').get()).size, 2);
assert.equal((await report.collection('versions').doc('1').get()).get('postClimb.narrative'), 'First filed report');
console.log('Closeout completion, notification retries, revisions, immutable filings, review and reminders passed against Firestore.');
