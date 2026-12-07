// Lists climbs whose stored data the Edit climb form would reject (field rules + climb checks), so fixes come first.
// Read-only. Usage: npx tsx tools/admin/check-climbs.ts [--project <id>]
import { climbsSpec } from '../../src/frontend/data/climbSchema.ts';
import { lockedKeys, toForm, validate } from '../../src/frontend/data/siteSchemas.ts';
import { args, connect, main } from './firebaseAdmin.mjs';

await main(async () => {
  const { project } = args();
  const { db } = connect(project);
  let bad = 0;
  const snap = await db.collection('climbs').get();
  for (const c of snap.docs) {
    const doc = c.data();
    const values = toForm(climbsSpec, doc);
    const locked = lockedKeys(climbsSpec, doc);
    const problems = [
      ...climbsSpec.fields.map((f) => validate({ ...climbsSpec, fields: [f], check: undefined }, values, locked)),
      climbsSpec.check?.(values) ?? null,
      ...locked.map((k) => `${k}: stored shape the form can't edit (locked)`),
    ].filter(Boolean);
    if (!problems.length) continue;
    bad += 1;
    console.log(`${c.id} ${String(doc.title ?? '')}`);
    for (const p of problems) console.log(`  - ${p}`);
  }
  console.log(`${project}: ${snap.size} climbs, ${bad} with problems`);
});
