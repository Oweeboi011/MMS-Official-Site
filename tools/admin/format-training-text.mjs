// One-off (owner 2026-12-05): training events typed before the rich text toolbar, reformatted for it, words unchanged.
// Bold item names and headings, one list per section. Dry run by default. Usage: node tools/admin/format-training-text.mjs [--project <id>] [--apply] [field ...]
import { args, connect, main } from './firebaseAdmin.mjs';

const FIELDS = ['activities', 'expectations', 'needs'];
const ITEM = /^(- )?(\*\*)?([^*–]{2,60}?)(\*\*)? – (.+)$/; // "Name – what it is", listed or not
const heading = (s, next) => s && !s.startsWith('- ') && !s.startsWith('**') && s.length <= 40 && !/[.:!?]$/.test(s) && next;

export function format(text) {
  const lines = [];
  for (const raw of text.replace(/\r/g, '').split('\n').map((l) => l.trim())) {
    if (raw.startsWith('– ') && lines.length) lines[lines.length - 1] += ` ${raw}`; // "Item" / "– what it is" on two lines
    else lines.push(raw);
  }
  const out = [];
  lines.forEach((s, i) => {
    const next = lines.slice(i + 1).find(Boolean) ?? '';
    const item = ITEM.exec(s);
    if (s.startsWith('## ')) s = `**${s.slice(3).trim()}**`;
    else if (item && !/[.:]$/.test(item[3])) {
      s = `- **${item[3].trim()}** – ${item[5]}`;
      if (out.at(-1) === '' && out.at(-2)?.startsWith('- ')) out.pop(); // keep the items one list
    } else if (heading(s, next)) {
      s = `**${s}**`;
      if (out.length && out.at(-1) !== '') out.push('');
    }
    out.push(s);
  });
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

await main(async () => {
  const { project, flags, positional } = args();
  const fields = positional.length ? FIELDS.filter((k) => positional.includes(k)) : FIELDS;
  const apply = flags.includes('--apply');
  const { db } = connect(project);
  const snap = await db.collection('contentEntries').where('page', '==', 'calendar').get();
  let changed = 0;
  for (const d of snap.docs) {
    const data = d.data().data ?? {};
    if (!data.course) continue;
    const update = Object.fromEntries(fields.filter((k) => typeof data[k] === 'string' && format(data[k]) !== data[k]).map((k) => [`data.${k}`, format(data[k])]));
    if (!Object.keys(update).length) continue;
    changed += 1;
    console.log(`\n=== ${d.id} ${data.title ?? ''}: ${Object.keys(update).join(', ')}`);
    for (const [k, v] of Object.entries(update)) console.log(`--- ${k}\n${v}`);
    if (apply) await d.ref.update(update);
  }
  console.log(`\n${project}: ${apply ? 'reformatted' : 'would reformat'} ${changed} training events`);
  if (!apply) console.log('Dry run. Add --apply to write.');
});
