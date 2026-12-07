// Links climb officers to accounts by name, so their profile photos show on climb pages.
// Dry run by default; --apply writes. Only exact, unique name matches; ambiguous or unknown names are listed.
// Usage: node tools/admin/link-climb-officers.mjs [--project <id>] [--apply]
import { args, connect, main } from './firebaseAdmin.mjs';

const key = (s) => (typeof s === 'string' ? s.trim().toLowerCase().replace(/\s+/g, ' ') : '');

await main(async () => {
  const { project, flags } = args();
  const apply = flags.includes('--apply');
  const { db } = connect(project);
  const byName = new Map();
  for (const u of (await db.collection('users').get()).docs) {
    const d = u.data();
    for (const n of new Set([key(d.profileName), key(d.displayName), key(d.name)].filter(Boolean))) byName.set(n, [...(byName.get(n) ?? []), u.id]);
  }
  let linked = 0;
  const missing = new Map();
  for (const c of (await db.collection('climbs').get()).docs) {
    const officers = Array.isArray(c.data().officers) ? c.data().officers : [];
    let changed = false;
    const next = officers.map((o) => {
      if (o.uid || !o.name) return o;
      const ids = [...new Set(byName.get(key(o.name)) ?? [])];
      if (ids.length !== 1) { missing.set(o.name, ids.length ? 'several accounts' : 'no account'); return o; }
      changed = true; linked += 1;
      return { ...o, uid: ids[0] };
    });
    if (changed && apply) await c.ref.update({ officers: next });
  }
  console.log(`${project}: ${apply ? 'linked' : 'would link'} ${linked} officer entries`);
  for (const [n, why] of missing) console.log(`  not linked: ${n} (${why})`);
  if (!apply) console.log('Dry run. Add --apply to write.');
});
