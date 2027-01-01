// Climb expense editor rows → stored lines. A line needs a spent amount, a budget (Finance #12), or both.
import type { Expense } from './adminRegistrations';
import { parseAmount } from './requiredDocs';
import { rowsFromForm, rowsProblem, rowsToForm, type Column, type RecordRow } from './records';
import { sessionKey } from './feeModel';

export const EXPENSE_LINE_COLUMNS: Column[] = [
  { key: 'label', label: 'Cost (permit, guide, van…)', required: true, max: 120 }, { key: 'amount', label: 'Spent (₱)', max: 12 },
  { key: 'budget', label: 'Budget (₱, planned)', max: 12 },
  { key: 'session', label: 'Training session (trainings only)', max: 80 }, { key: 'note', label: 'Note', max: 200 },
];
export const expenseForm = (items: Expense[]) => rowsToForm(items.map((i) => ({ label: i.label, amount: i.amount ? String(i.amount) : '', budget: i.budget ? String(i.budget) : '', session: i.session ?? '', note: i.note ?? '' })));
// Lines from the old public Expected expenses field (item, amount, note): estimates, so budgets.
export function legacyExpenses(text?: string): Expense[] {
  return rowsFromForm(text).filter((r) => field(r, 'item')).map((r) => {
    const budget = parseAmount(field(r, 'amount'));
    const note = [budget > 0 ? '' : field(r, 'amount'), field(r, 'note')].filter(Boolean).join(' · '); // "500/pax" stays readable
    return { label: field(r, 'item'), amount: 0, ...(budget > 0 && { budget }), ...(note && { note }) };
  });
}
export const sessionExpenses = (items: Expense[], session: string) => items.filter((e) => e.session && sessionKey(e.session) === sessionKey(session));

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
  const note = field(r, 'note');
  return { label, amount, ...(session && { session }), ...(budget && { budget }), ...(note && { note }) };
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

// The editor's text → lines to store, or the first problem to show.
export function parseExpenses(value: string, columns: Column[]): { items: Expense[]; problem: string } {
  const rows = rowsFromForm(value);
  const problem = rowsProblem('Expenses', columns, rows);
  return problem ? { items: [], problem } : expenseItems(rows);
}
