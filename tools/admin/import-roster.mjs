// Loads the MMS member directory (owner 2026-12-21): fills membership on matched accounts, creates the rest on a
// placeholder email (reserved .invalid domain, flagged as missing). Dry run by default; --apply writes.
// Usage: node tools/admin/import-roster.mjs <plan.json> [--project <id>] [--apply]
// plan.json (kept out of the repo): { merge: [{ uid, memberNo, batch }], create: [{ memberNo, name, batch }] }
import { readFileSync } from 'node:fs';
import { FieldValue, args, connect, main } from './firebaseAdmin.mjs';
import { createPatch, mergePatch } from './rosterPlan.mjs';

const nameOf = (u, uid) => u?.displayName ?? u?.name ?? uid;

async function mergeAll(rows, { db, users, taken, year, apply }) {
  const done = { merged: 0, skipped: 0 };
  for (const row of rows) {
    const { patch, notes } = mergePatch(users.get(row.uid), row, taken, year);
    const label = `${row.memberNo} → ${nameOf(users.get(row.uid), row.uid)}`;
    const why = notes.join('; ');
    if (!Object.keys(patch).length) {
      done.skipped += 1;
      console.log(`  skip merge ${label}: ${why || 'nothing to fill'}`);
      continue;
    }
    console.log(`  merge ${label}: ${JSON.stringify(patch)} ${why}`);
    done.merged += 1;
    if (apply) await db.doc(`users/${row.uid}`).update(patch);
  }
  return done;
}

async function createAll(rows, { db, auth, taken, year, apply }) {
  const done = { created: 0, skipped: 0 };
  for (const row of rows) {
    const doc = createPatch(row, taken, year);
    if (!doc) {
      done.skipped += 1;
      console.log(`  skip create ${row.memberNo} ${row.name}: number already on an account`);
      continue;
    }
    console.log(`  create ${row.memberNo} ${doc.displayName} <${doc.email}>${doc.memberSince ? '' : ' (no batch)'}`);
    done.created += 1;
    if (!apply) continue;
    const user = await auth.createUser({ email: doc.email, displayName: doc.displayName, emailVerified: false });
    await db.doc(`users/${user.uid}`).set({ ...doc, createdAt: FieldValue.serverTimestamp() });
  }
  return done;
}

await main(async () => {
  const { project, flags, positional: [file] } = args();
  if (!file) throw new Error('Usage: node tools/admin/import-roster.mjs <plan.json> [--project <id>] [--apply]');
  const apply = flags.includes('--apply');
  const plan = JSON.parse(readFileSync(file, 'utf8'));
  const { db, auth } = connect(project);
  const users = new Map((await db.collection('users').get()).docs.map((d) => [d.id, d.data()]));
  const ctx = { db, auth, users, apply, year: new Date().getFullYear(), taken: new Map([...users].filter(([, u]) => u.memberNo).map(([uid, u]) => [u.memberNo, uid])) };
  const m = await mergeAll(plan.merge ?? [], ctx);
  const c = await createAll(plan.create ?? [], ctx);
  const verb = apply ? 'did' : 'would';
  console.log(`${project}: ${verb} merge ${m.merged}, create ${c.created}, skip ${m.skipped + c.skipped}${apply ? '' : ' (dry run; --apply writes)'}`);
});
