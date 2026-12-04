// Training text typed before the rich text toolbar → its format, words unchanged (format-training-text.mjs).
const ITEM = /^(- )?(\*\*)?([^*–—]{2,60}?)(\*\*)? [–—] (.+)$/; // "Name – what it is", listed or not
const isList = (s) => s.startsWith('- ') || ITEM.test(s);
const heading = (s, next, alone) => !s.startsWith('- ') && !s.startsWith('**') && s.length <= 40 && !/[.:!?]$/.test(s) && (isList(next) || alone);

// Plain one-per-line lists (no "- " lines, under two "Name – what" items) stay as typed: they show as a checklist.
export function format(text) {
  const lines = [];
  for (const raw of text.replace(/\r/g, '').split('\n').map((l) => l.trim())) {
    if (/^[–—] /.test(raw) && lines.at(-1)) lines[lines.length - 1] += ` ${raw}`; // "Item" / "– what it is" on two lines
    else lines.push(raw);
  }
  if (!lines.some((l) => l.startsWith('- ') || l.startsWith('## ')) && lines.filter((l) => ITEM.test(l)).length < 2) return text;
  const out = [];
  lines.forEach((s, i) => out.push(...line(s, lines.slice(i + 1).find(Boolean) ?? '', lines[i + 1] === '', out)));
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// One line as formatted; may drop the blank before it (items stay one list) or add one (before a heading).
function line(s, next, alone, out) {
  const item = ITEM.exec(s);
  if (s.startsWith('## ')) return [`**${s.slice(3).trim()}**`];
  if (item && !/[.:]$/.test(item[3])) {
    if (out.at(-1) === '' && out.at(-2)?.startsWith('- ')) out.pop();
    return [`- **${item[3].trim()}** – ${item[5]}`];
  }
  if (!s || !next || !heading(s, next, alone)) return [s];
  return out.length && out.at(-1) !== '' ? ['', `**${s}**`] : [`**${s}**`];
}
