// Sets each climb officer's name from their linked account (owner 2026-12-03: picking the account fills the name).
// Entries with no account, or an account with no name, stay as they are. Dry run by default; --apply writes.
// Usage: node tools/admin/fill-officer-names.mjs [--project <id>] [--apply]
import { args, connect, main } from './firebaseAdmin.mjs';

const text = (v) => (typeof v === 'string' ? v.trim() : '');

await main(async () => {
  const { project, flags } = args();
  const apply = flags.includes('--apply');
  const { db } = connect(project);
  const names = new Map((await db.collection('users').get()).docs.map((u) => [u.id, text(u.data().name) || text(u.data().displayName)]));
  let filled = 0;
  let climbs = 0;
  const noName = new Set();
  for (const c of (await db.collection('climbs').get()).docs) {
    const officers = Array.isArray(c.data().officers) ? c.data().officers : [];
    let changed = false;
    const next = officers.map((o) => {
      const name = o && o.uid ? names.get(o.uid) : '';
      if (o && o.uid && !name) noName.add(o.uid);
      if (!name || text(o.name) === name) return o;
      changed = true; filled += 1;
      console.log(`  ${c.data().title ?? c.id}: ${o.role ?? 'Officer'} "${text(o.name)}" -> "${name}"`);
      return { ...o, name };
    });
    if (changed) climbs += 1;
    if (changed && apply) await c.ref.update({ officers: next });
  }
  console.log(`${project}: ${apply ? 'filled' : 'would fill'} ${filled} officer names on ${climbs} climbs`);
  if (noName.size) console.log(`  ${noName.size} linked account(s) have no name: left as typed`);
  if (!apply) console.log('Dry run. Add --apply to write.');
});
