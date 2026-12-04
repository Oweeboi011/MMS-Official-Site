// Lists members who pressed Going on a BMCM session before the trainee list existed (owner 2026-12-04).
// Names from their accounts. Dry run by default; --apply writes. Usage: node tools/admin/backfill-trainees.mjs [--project <id>] [--apply]
import { FieldValue, args, connect, main } from './firebaseAdmin.mjs';

const text = (v) => (typeof v === 'string' ? v.trim() : '');

await main(async () => {
  const { project, flags } = args();
  const apply = flags.includes('--apply');
  const { db } = connect(project);
  const going = (await db.collection('eventRsvps').where('status', '==', 'going').get()).docs.filter((d) => String(d.data().eventId).includes('-m--'));
  let added = 0;
  for (const r of going) {
    const { eventId, uid } = r.data();
    const ref = db.doc(`eventParticipants/${eventId}__${uid}`);
    if ((await ref.get()).exists) continue;
    const u = (await db.doc(`users/${uid}`).get()).data() ?? {};
    const name = (text(u.name) || text(u.displayName) || 'Member').slice(0, 120);
    console.log(`  ${eventId}: ${name}`);
    added += 1;
    if (apply) await ref.set({ eventId, uid, name, addedBy: uid, updatedAt: FieldValue.serverTimestamp() });
  }
  console.log(`${project}: ${apply ? 'added' : 'would add'} ${added} trainees`);
  if (!apply) console.log('Dry run. Add --apply to write.');
});
