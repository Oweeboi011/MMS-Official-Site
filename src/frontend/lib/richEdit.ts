// Toolbar edits for RichDoc text: each takes the text and selection, returns the new text and selection.
export interface Edit { text: string; start: number; end: number }

// **bold** / *italic* around the selection (a placeholder word when nothing is selected); again on a wrapped one unwraps.
export function wrap(text: string, start: number, end: number, mark: string, placeholder: string): Edit {
  const before = text.slice(start - mark.length, start);
  const after = text.slice(end, end + mark.length);
  if (start !== end && before === mark && after === mark) {
    return { text: text.slice(0, start - mark.length) + text.slice(start, end) + text.slice(end + mark.length), start: start - mark.length, end: end - mark.length };
  }
  const inner = text.slice(start, end) || placeholder;
  return { text: text.slice(0, start) + mark + inner + mark + text.slice(end), start: start + mark.length, end: start + mark.length + inner.length };
}

// "- " on every selected line, or off when all already have it.
export function toggleList(text: string, start: number, end: number): Edit {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const nl = text.indexOf('\n', end);
  const to = nl < 0 ? text.length : nl;
  const lines = text.slice(from, to).split('\n');
  const on = lines.every((l) => l.startsWith('- '));
  const block = lines.map((l) => (on ? l.slice(2) : `- ${l}`)).join('\n');
  return { text: text.slice(0, from) + block + text.slice(to), start: from, end: from + block.length };
}

// [selection](https://) with the address selected, ready to paste over.
export function link(text: string, start: number, end: number): Edit {
  const label = text.slice(start, end) || 'link text';
  const url = 'https://';
  const head = `${text.slice(0, start)}[${label}](`;
  return { text: `${head}${url})${text.slice(end)}`, start: head.length, end: head.length + url.length };
}
