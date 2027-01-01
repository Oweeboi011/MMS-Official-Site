// Gear from a spreadsheet: checked and shown before anything is saved. Only adds; gear already listed is never changed.
import { parseCsv } from '../lib/csvParse';
import { gearSpec } from './gear';
import { toForm, validate, type FormValues } from './siteSchemas';

const MAX_LISTED = 200; // the gear list shows this many (siteData MAX_ROWS)
export const IMPORT_TEMPLATE = [['Gear', 'Total owned', 'Category', 'Stored at', 'Tags', 'Notes'], ['4-person tent', '3', 'Tents', '', '', 'Example row: replace it']];

export interface GearPlan { add: FormValues[]; skipped: string[]; ignored: string[]; problems: string[] }

const HEADS: Record<string, string> = { gear: 'name', name: 'name', item: 'name', 'total owned': 'total', owned: 'total', total: 'total', notes: 'notes', category: 'category', 'stored at': 'location', location: 'location', tags: 'tags' };
const fieldOf = (head: string) => HEADS[head.toLowerCase().replace(/\s+/g, ' ')];
const nameKey = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const stop = (problem: string): GearPlan => ({ add: [], skipped: [], ignored: [], problems: [problem] });

function headProblem(fields: (string | undefined)[]): string | null {
  if (!fields.includes('name') || !fields.includes('total')) return 'The first row needs the headings Gear and Total owned.';
  const used = fields.filter(Boolean);
  return new Set(used).size === used.length ? null : 'Two columns have the same meaning (e.g. Owned and Total). Keep one.';
}

export function planGearImport(text: string, listed: string[]): GearPlan {
  if (text.includes('\uFFFD')) return stop('Some letters can’t be read. In Excel, save as “CSV UTF-8”, then try again.');
  const [head = [], ...rows] = parseCsv(text);
  const fields = head.map(fieldOf);
  const problem = headProblem(fields);
  if (problem) return stop(problem);
  if (!rows.length) return stop('No gear below the headings.');
  const plan: GearPlan = { add: [], skipped: [], ignored: head.filter((h, i) => h && !fields[i]), problems: [] };
  const existing = new Set(listed.map(nameKey));
  const seen = new Set<string>();
  for (const [i, row] of rows.entries()) {
    const values: FormValues = { ...toForm(gearSpec), ...Object.fromEntries(fields.flatMap((f, c) => (f ? [[f, row[c] ?? '']] : []))) };
    const key = nameKey(values.name);
    const wrong = validate(gearSpec, values) ?? (seen.has(key) ? 'is in the file twice.' : null);
    seen.add(key);
    if (wrong) plan.problems.push(`Item ${i + 1}, ${String(values.name) || 'no name'}: ${wrong}`);
    else if (existing.has(key)) plan.skipped.push(String(values.name));
    else plan.add.push(values);
  }
  if (listed.length + plan.add.length > MAX_LISTED) plan.problems.push(`The gear list holds ${MAX_LISTED} items: ${listed.length} now, ${plan.add.length} in the file.`);
  return plan;
}
