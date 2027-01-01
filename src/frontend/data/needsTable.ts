// "What trainees need" as a table, from the lines officers already type: "- " items under plain heading lines, or one
// item per line. "Backpack (30–40L)" and "Medication, if applicable" put the condition in a Note column.
import { BULLET } from '../lib/richEdit';

const PROSE = 80; // a longer line, or a full sentence, is an instruction and not an item or a heading
const isProse = (l: string) => l.length > PROSE || /[.:!?]$/.test(l);
const NOTE = /^(.*\S)\s*\(([^()]+)\)$|^(.+?),\s+((?:if|as|when)\s.+)$/i;
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface Need { group: string; item: string; note: string }
export interface NeedsTable { intro?: string; columns: string[]; rows: string[][] }

function needOf(text: string, group: string): Need {
  const m = NOTE.exec(text);
  return { group, item: upper(m?.[1] ?? m?.[3] ?? text), note: upper(m?.[2] ?? m?.[4] ?? '') };
}

// Heading lines may be bold or end with a colon; null when there is no item, or other formatting only RichDoc can show.
export function needsTable(text?: string): NeedsTable | null {
  const lines = (text ?? '').split('\n').map((l) => l.trim().replace(/^\*\*([^*]+)\*\*$/, '$1')).filter(Boolean);
  if (lines.some((l) => l.includes('*') || l.includes(']('))) return null;
  const intro: string[] = [];
  const needs: Need[] = [];
  let group = '';
  lines.forEach((line, i) => {
    const next = lines.slice(i + 1).find((l) => !isProse(l) || BULLET.test(l)) ?? '';
    const heads = !BULLET.test(line) && BULLET.test(next) && (/:$/.test(line) ? BULLET.test(lines[i + 1]) : !isProse(line));
    if (BULLET.test(line)) needs.push(needOf(line.replace(BULLET, ''), group));
    else if (heads) group = line.replace(/:$/, '');
    else if (isProse(line)) intro.push(group && needs.at(-1)?.group !== group ? `${group}: ${line}` : line);
    else needs.push(needOf(line, group));
  });
  if (!needs.length) return null;
  const grouped = needs.some((n) => n.group);
  const noted = needs.some((n) => n.note);
  const category = (i: number) => (needs[i - 1]?.group === needs[i].group ? '' : needs[i].group); // named once
  const rows = needs.map((n, i) => [grouped ? category(i) : String(i + 1), n.item, ...(noted ? [n.note] : [])]);
  return { ...(intro.length && { intro: intro.join(' ') }), columns: [grouped ? 'Category' : 'No.', 'Item', ...(noted ? ['Note'] : [])], rows };
}
