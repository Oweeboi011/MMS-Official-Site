// Climb expense editor rows → stored lines. A line needs a spent amount, a budget (Finance #12), or both.
import type { Expense } from './adminRegistrations';
import { parseAmount } from './requiredDocs';
import type { RecordRow } from './records';

const PESOS = /^₱?\s*(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/;
// '' → 0 (not given); a malformed or zero amount → null.
function money(text: string): number | null {
  if (!text) return 0;
  const n = parseAmount(text);
  return PESOS.test(text) && n > 0 ? n : null;
}

const field = (r: RecordRow, key: string) => String(r[key] ?? '').trim();

// One row → a line, null for a bad amount; undefined for a blank row.
function lineOf(r: RecordRow): Expense | null | undefined {
  const label = field(r, 'label');
  if (!label) return undefined;
  const amount = money(field(r, 'amount'));
  const budget = money(field(r, 'budget'));
  if (amount === null || budget === null || (!amount && !budget)) return null;
  const session = field(r, 'session');
  return { label, amount, ...(session && { session }), ...(budget && { budget }) };
}

export function expenseItems(rows: RecordRow[]): { items: Expense[]; problem: string } {
  const items: Expense[] = [];
  for (const [index, r] of rows.entries()) {
    const line = lineOf(r);
    if (line === null) return { items: [], problem: `Expenses, row ${index + 1}: enter the amount spent or the budget in pesos (positive, at most two decimal places).` };
    if (line) items.push(line);
  }
  return { items, problem: '' };
}
