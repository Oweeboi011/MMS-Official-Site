// Fill groupMembers (the task owner list, ADR 0012) for everyone who already holds a group. Safe to rerun.
// Usage: node tools/admin/backfill-group-members.mjs [--project <id>]
import { FieldValue, args, connect, main } from './firebaseAdmin.mjs';

await main(async () => {
  const { project } = args();
  const { db } = connect(project);
  const users = await db.collection('users').get();
  let written = 0;
  for (const d of users.docs) {
    const saved = await db.runTransaction(async (tx) => {
      const [user, operation] = await Promise.all([tx.get(d.ref), tx.get(db.doc(`profileCorrections/${d.id}`))]);
      if (operation.exists) return 'pending';
      if (!user.exists) return 'skipped';
      const { groups, name, displayName } = user.data();
      if (!Array.isArray(groups) || groups.length === 0) return 'skipped';
      tx.set(db.doc(`groupMembers/${d.id}`), { name: String(name || displayName || 'Unnamed member'), groups, updatedAt: FieldValue.serverTimestamp() });
      return 'saved';
    });
    if (saved === 'pending') throw new Error('An account operation is in progress or needs reconciliation; stop and retry after it is resolved.');
    if (saved === 'saved') written += 1;
  }
  console.log(`groupMembers written for ${written} of ${users.size} users.`);
});
