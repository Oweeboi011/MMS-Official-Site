// One-off (owner 2026-12-05): training events typed before the rich text toolbar, reformatted for it, words unchanged.
// Bold item names and headings, one list per section. Dry run by default. Usage: node tools/admin/format-training-text.mjs [--project <id>] [--apply] [field ...]
import { FieldValue, args, connect, main } from './firebaseAdmin.mjs';
import { format } from './trainingText.mjs';

const FIELDS = ['activities', 'expectations', 'needs'];
const MAX = 2000; // the calendar fields' max (contentEntries.ts)

// The fields of one entry that change, and those skipped as too long once formatted.
function plan(data, fields) {
  const changes = fields.filter((k) => typeof data[k] === 'string' && format(data[k]) !== data[k]);
  const long = changes.filter((k) => format(data[k]).length > MAX);
  return { long, update: Object.fromEntries(changes.filter((k) => !long.includes(k)).map((k) => [`data.${k}`, format(data[k])])) };
}

function fieldsFrom(positional) {
  const unknown = positional.filter((k) => !FIELDS.includes(k));
  if (unknown.length) throw new Error(`Unknown field ${unknown.join(', ')}: use ${FIELDS.join(', ')}.`);
  return positional.length ? positional : FIELDS;
}

await main(async () => {
  const { project, flags, positional } = args();
  const fields = fieldsFrom(positional);
  const apply = flags.includes('--apply');
  const { db } = connect(project);
  const snap = await db.collection('contentEntries').where('page', '==', 'calendar').get();
  let changed = 0;
  for (const d of snap.docs) {
    const data = d.data().data ?? {};
    if (!data.course) continue;
    const { long, update } = plan(data, fields);
    if (long.length) console.log(`  skipped ${d.id} ${long.join(', ')}: over ${MAX} characters once formatted`);
    if (!Object.keys(update).length) continue;
    changed += 1;
    console.log(`\n=== ${d.id} ${data.title ?? ''}: ${Object.keys(update).join(', ')}`);
    for (const [k, v] of Object.entries(update)) console.log(`--- ${k}\n${v}`);
    if (!apply) continue;
    await d.ref.update({ ...update, updatedAt: FieldValue.serverTimestamp() });
    await db.collection('auditLog').add({ actorUid: null, actorName: 'format-training-text (admin tool)', action: 'content edited (published)', targetType: 'content',
      targetId: d.id, targetLabel: String(data.title ?? '').slice(0, 200), details: `calendar: formatted ${Object.keys(update).join(', ')}`, createdAt: FieldValue.serverTimestamp() });
  }
  console.log(`\n${project}: ${apply ? 'reformatted' : 'would reformat'} ${changed} training events`);
  if (!apply) console.log('Dry run. Add --apply to write.');
});
