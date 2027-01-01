// lib/csv puts a ' before text that a spreadsheet would run as a formula; take it off again.
const cellText = (s: string) => s.trim().replace(/^'(?=[=+\-@])/, '');

// CSV text → rows of trimmed cells. Cut at each ": the odd pieces are inside quotes, where commas and line breaks are text.
export function parseCsv(text: string): string[][] {
  const pieces = text.replace(/^\uFEFF/, '').split('"');
  if (pieces.length % 2 === 0) throw new Error('a quotation mark (") is not closed.');
  const rows = [['']];
  const add = (s: string) => { const row = rows[rows.length - 1]; row[row.length - 1] += s; };
  const plain = (piece: string) => {
    for (const part of piece.split(/(,|\r\n|\n|\r)/)) {
      if (part === ',') rows[rows.length - 1].push('');
      else if (/^[\r\n]/.test(part)) rows.push(['']);
      else add(part);
    }
  };
  for (const [i, piece] of pieces.entries()) {
    if (i % 2) add(piece);
    else if (!piece && i > 0 && i < pieces.length - 1) add('"'); // "" inside a quoted cell
    else plain(piece);
  }
  return rows.map((r) => r.map(cellText)).filter((r) => r.some(Boolean));
}
