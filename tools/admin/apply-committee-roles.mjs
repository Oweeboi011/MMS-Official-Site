// One-time (ADR 0021): BOT, ExeCom and TCom members become admins; admins on no committee become contributors.
// Dry run lists the changes. Usage: node tools/admin/apply-committee-roles.mjs [<backup.json> --apply] [--project <id>]
import { writeFile } from 'node:fs/promises';
import { FieldValue, args, connect, main } from './firebaseAdmin.mjs';

const COMMITTEES = ['bot', 'execom', 'tcom'];
const onCommittee = (v) => Array.isArray(v.groups) && v.groups.some((g) => COMMITTEES.includes(g));
const target = (v) => {
  if (onCommittee(v)) return v.role === 'admin' ? null : 'admin';
  return v.role === 'admin' ? 'contributor' : null;
};

await main(async () => {
  const { project, flags, positional: [backup] } = args();
  const apply = flags.includes('--apply');
  if (apply && !backup) throw new Error('Give a backup file path to --apply.');
  const { db } = connect(project);
  const changes = (await db.collection('users').get()).docs
    .map((d) => ({ uid: d.id, name: String(d.data().name || d.data().displayName || ''), email: String(d.data().email || ''), from: d.data().role ?? '', to: target(d.data()) }))
    .filter((c) => c.to);
  for (const c of changes) console.log(`${c.from || '(none)'} → ${c.to}  ${c.name} <${c.email}>`);
  if (!apply) return console.log(`Dry run: ${changes.length} change(s). Re-run with <backup.json> --apply.`);
  await writeFile(backup, JSON.stringify(changes, null, 2)); // the old roles, to undo by hand
  // The adminClaim trigger mirrors each new role onto the sign-in claim and ends a lost admin's sessions.
  for (const c of changes) await db.doc(`users/${c.uid}`).update({ role: c.to, updatedAt: FieldValue.serverTimestamp() });
  console.log(`Applied ${changes.length} change(s); backup in ${backup}.`);
});
