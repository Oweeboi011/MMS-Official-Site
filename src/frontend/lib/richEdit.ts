// Toolbar edits for RichDoc text: each takes the text and selection, returns the new text and selection.
export interface Edit { text: string; start: number; end: number }

export const BULLET = /^\s*[-•]\s+/; // a list line, as RichDoc reads it

// Marks of exactly `mark` right before i (for '*', not the end of a '**').
function marked(text: string, i: number, mark: string, side: -1 | 1): boolean {
  const at = side < 0 ? i - mark.length : i;
  if (text.slice(at, at + mark.length) !== mark) return false;
  const beyond = side < 0 ? text[at - 1] : text[at + mark.length];
  return mark.length === 2 || beyond !== '*';
}

// **bold** / *italic* around the selection (trimmed; each line on its own, as RichDoc reads lines). A placeholder
// word when nothing is selected; again on wrapped text unwraps it.
export function wrap(text: string, start: number, end: number, mark: string, placeholder: string): Edit {
  while (start < end && /\s/.test(text[start])) start += 1;
  while (end > start && /\s/.test(text[end - 1])) end -= 1;
  if (start !== end && marked(text, start, mark, -1) && marked(text, end, mark, 1)) {
    return { text: text.slice(0, start - mark.length) + text.slice(start, end) + text.slice(end + mark.length), start: start - mark.length, end: end - mark.length };
  }
  const inner = (text.slice(start, end) || placeholder).split('\n').map((l) => (l.trim() ? `${mark}${l}${mark}` : l)).join('\n');
  const body = text.slice(start, end) ? inner : `${mark}${placeholder}${mark}`;
  return { text: text.slice(0, start) + body + text.slice(end), start: start + mark.length, end: start + body.length - mark.length };
}

// "- " on every selected non-blank line, or off when all have a bullet. Blank lines around it keep it a list.
export function toggleList(text: string, start: number, end: number): Edit {
  if (end > start && text[end - 1] === '\n') end -= 1; // a selection ending at a line start stops on the line above
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const nl = text.indexOf('\n', end);
  const to = nl < 0 ? text.length : nl;
  const lines = text.slice(from, to).split('\n');
  const filled = lines.filter((l) => l.trim());
  const on = filled.length > 0 && filled.every((l) => BULLET.test(l));
  const flip = (l: string) => (on ? l.replace(BULLET, '') : `- ${l}`);
  const block = lines.map((l) => (l.trim() ? flip(l) : l)).join('\n');
  return { text: text.slice(0, from) + block + text.slice(to), start: from, end: from + block.length };
}

// [selection](https://) with the address selected, ready to paste over.
export function link(text: string, start: number, end: number): Edit {
  const label = text.slice(start, end).trim() || 'link text';
  const url = 'https://';
  const head = `${text.slice(0, start)}[${label}](`;
  return { text: `${head}${url})${text.slice(end)}`, start: head.length, end: head.length + url.length };
}
