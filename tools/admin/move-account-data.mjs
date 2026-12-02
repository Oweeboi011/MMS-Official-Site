// Moves a person's records from one account id to another (e.g. a migrated id → the account they now sign in with):
// registrations, climb registrant lists, climb officer entries. Logs (auditLog, failedRequests) stay as history.
// Uploaded files keep their old paths (admins still open them). Dry run unless --apply.
//   node tools/admin/move-account-data.mjs <old uid> <new account email> [--apply]
import { createRequire } from 'node:module';
import { args, connect, main } from './firebaseAdmin.mjs';

const adminRequire = createRequire(new URL('../../src/backend/functions/package.json', import.meta.url));
const { getAuth } = adminRequire('firebase-admin/auth');
const COLLECTIONS = ['registrations', 'climbs', 'climbInternal', 'climbPrivate', 'eventRsvps', 'groupMembers', 'tasks'];

// Exact id values swapped anywhere in the doc; officer entries also get the new email. Returns [next, changed paths].
function swap(v, from, to, email, path = '') {
  if (v === from) return [to, [path]];
  if (Array.isArray(v)) {
    const parts = v.map((x, i) => swap(x, from, to, email, `${path}[${i}]`));
    return [parts.map(([x]) => x), parts.flatMap(([, p]) => p)];
  }
  if (!v || typeof v !== 'object' || v.constructor !== Object) return [v, []];
  const out = {}; const changed = [];
  for (const [k, x] of Object.entries(v)) {
    const [nx, p] = swap(x, from, to, email, path ? `${path}.${k}` : k);
    out[k] = nx; changed.push(...p);
  }
  if (v.userId === from && 'email' in v) out.email = email;
  return [out, changed];
}

await main(async () => {
  const { project, flags, positional: [from, toEmail] } = args();
  const apply = flags.includes('--apply');
  const { db } = connect(project);
  const target = await getAuth().getUserByEmail(toEmail);
  let docs = 0;
  for (const col of COLLECTIONS) {
    for (const d of (await db.collection(col).get()).docs) {
      if (d.id === from) { console.log(`  skip ${col}/${d.id}: doc keyed by the old id (merge by hand)`); continue; }
      const [next, changed] = swap(d.data(), from, target.uid, target.email);
      if (!changed.length) continue;
      docs += 1;
      console.log(`${col}/${d.id}: ${changed.join(', ')}`);
      if (apply) await d.ref.set(next);
    }
  }
  console.log(`${project}: ${apply ? 'moved' : 'would move'} ${docs} docs from ${from.slice(0, 6)}… to ${target.email}`);
  if (!apply) console.log('Dry run. Add --apply to write.');
});
