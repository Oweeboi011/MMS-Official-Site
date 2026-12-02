// Normalises migrated climb fields to what the Edit climb form accepts (see check-climbs.ts). Nothing is shortened.
// Elevations "1,408" / "150 m" → numbers; blank or non-numeric elevations and blank/invalid "Postponed?" removed.
// Dry run by default; --apply writes. Usage: node tools/admin/fix-climb-fields.mjs [--project <id>] [--apply]
import { FieldValue, args, connect, main } from './firebaseAdmin.mjs';

const toInt = (v) => {
  const bare = String(v).replaceAll(',', '').trim().replace(/ ?(m|masl)$/i, '').trim();
  return /^\d+$/.test(bare) ? Number(bare) : null;
};

// Field → new value (FieldValue.delete() removes it) for one climb.
function fixesFor(d) {
  const update = {};
  for (const k of ['elevation', 'jumpOffElevation']) {
    if (d[k] === undefined || Number.isInteger(d[k])) continue;
    const n = toInt(d[k]);
    update[k] = n === null ? FieldValue.delete() : n;
  }
  if (d.cancellationStatus !== undefined && d.cancellationStatus !== 'postponed') update.cancellationStatus = FieldValue.delete();
  return update;
}

await main(async () => {
  const { project, flags } = args();
  const apply = flags.includes('--apply');
  const { db } = connect(project);
  let changed = 0;
  for (const c of (await db.collection('climbs').get()).docs) {
    const d = c.data();
    const update = fixesFor(d);
    if (!Object.keys(update).length) continue;
    changed += 1;
    const show = Object.entries(update).map(([k, v]) => `${k}: ${JSON.stringify(d[k])} → ${typeof v === 'number' ? v : '(removed)'}`);
    console.log(`${c.id} ${d.title} [status ${d.status}]\n  ${show.join('\n  ')}`);
    if (apply) await c.ref.update(update);
  }
  console.log(`${project}: ${apply ? 'fixed' : 'would fix'} ${changed} climbs`);
  if (!apply) console.log('Dry run. Add --apply to write.');
});
