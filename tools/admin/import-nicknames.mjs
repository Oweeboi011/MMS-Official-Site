// Fills account nicknames from the MMS member directory's Nick Name column (owner 2026-12-21), matched by
// membership number; never overwrites one already set. Dry run by default; --apply writes.
// Usage: node tools/admin/import-nicknames.mjs <nicknames.json> [--project <id>] [--apply]
// nicknames.json (kept out of the repo): [{ memberNo, nickname }]
import { readFileSync } from 'node:fs';
import { args, connect, main } from './firebaseAdmin.mjs';
import { nicknamePatch } from './rosterPlan.mjs';

await main(async () => {
  const { project, flags, positional: [file] } = args();
  if (!file) throw new Error('Usage: node tools/admin/import-nicknames.mjs <nicknames.json> [--project <id>] [--apply]');
  const apply = flags.includes('--apply');
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  const { db } = connect(project);
  const byNo = new Map((await db.collection('users').get()).docs.filter((d) => d.data().memberNo).map((d) => [d.data().memberNo, d]));
  const done = { set: 0, kept: 0, missing: 0 };
  for (const { memberNo, nickname } of rows) {
    const doc = byNo.get(memberNo);
    const patch = nicknamePatch(doc?.data(), nickname);
    if (!doc) {
      done.missing += 1;
      console.log(`  no account ${memberNo}`);
      continue;
    }
    if (!patch?.nickname) {
      done.kept += 1;
      if (patch?.keep) console.log(`  keep ${memberNo}: "${patch.keep}" (directory "${nickname}")`);
      continue;
    }
    done.set += 1;
    if (apply) await doc.ref.update(patch);
  }
  console.log(`${project}: ${apply ? 'did' : 'would'} set ${done.set}, keep ${done.kept}, no account ${done.missing}${apply ? '' : ' (dry run; --apply writes)'}`);
});
