import { useEffect, useState } from 'react';
import { expensesBySession, expensesTotal, receiptTotal, refundedTotal, type AdminReg, type Expense } from '../../data/adminRegistrations';
import { rowsFromForm, rowsProblem, rowsToForm, type Column } from '../../data/records';
import { parseAmount } from '../../data/requiredDocs';
import { loadExpenses, saveExpenses } from '../../services/adminRegistrations';
import RecordsInput from '../RecordsInput';
import { peso } from '../../lib/peso';

const columns: Column[] = [
  { key: 'label', label: 'Cost (permit, guide, van…)', required: true, max: 120 }, { key: 'amount', label: 'Amount (₱)', required: true, max: 12 },
  { key: 'session', label: 'Training session (trainings only)', max: 80 },
];

type ExpenseLoad = { status: 'loading' } | { status: 'failed'; message: string } | { status: 'ready'; value: string; saved: Expense[] };
const expenseForm = (items: Expense[]) => rowsToForm(items.map((i) => ({ label: i.label, amount: String(i.amount), session: i.session ?? '' })));

// #80 / #153: post-climb expenses and net funds = verified payments − refunds − expenses (admin-only climbExpenses).
export default function ExpensesPanel({ climbId, regs, run, busy }: { climbId: string; regs: AdminReg[]; run: (a: () => Promise<void>) => Promise<boolean>; busy: boolean }) {
  const [load, setLoad] = useState<ExpenseLoad>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    let live = true;
    loadExpenses(climbId).then((items) => {
      if (live) setLoad({ status: 'ready', value: expenseForm(items), saved: items });
    }, (error: Error) => {
      if (live) setLoad({ status: 'failed', message: `Could not load expenses: ${error.message}` });
    });
    return () => { live = false; };
  }, [climbId, attempt]);
  if (load.status !== 'ready') return (
    <details className="register-section">
      <summary><strong>Expenses and net funds</strong></summary>
      {load.status === 'loading' ? <p role="status">Loading expenses…</p> : (
        <>
          <p role="alert">{load.message}</p>
          <button type="button" className="btn" onClick={() => { setLoad({ status: 'loading' }); setAttempt((n) => n + 1); }}>Retry loading expenses</button>
        </>
      )}
    </details>
  );
  const { value, saved } = load;
  const collected = regs.reduce((t, r) => t + receiptTotal(r, 'verified'), 0);
  const refunds = regs.reduce((t, r) => t + refundedTotal(r), 0);
  const costs = expensesTotal(saved);
  const perSession = expensesBySession(saved);
  const save = () => {
    const rows = rowsFromForm(value);
    const issue = rowsProblem('Expenses', columns, rows);
    if (issue) { setProblem(issue); return; }
    const items: Expense[] = [];
    for (const [index, r] of rows.entries()) {
      const label = String(r.label ?? '').trim();
      if (!label) continue;
      const text = String(r.amount ?? '').trim();
      const amount = parseAmount(text);
      if (!/^₱?\s*(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text) || amount <= 0) {
        setProblem(`Expenses, row ${index + 1}: enter a positive amount in pesos, with at most two decimal places.`);
        return;
      }
      const session = String(r.session ?? '').trim();
      items.push({ label, amount, ...(session && { session }) });
    }
    setProblem('');
    void run(async () => { await saveExpenses(climbId, items); setLoad({ status: 'ready', value: expenseForm(items), saved: items }); });
  };
  return (
    <details className="register-section">
      <summary><strong>Expenses and net funds</strong> · net {peso(collected - refunds - costs)}</summary>
      <p>Verified payments {peso(collected)} − refunds {peso(refunds)} − expenses {peso(costs)} = <strong>{peso(collected - refunds - costs)}</strong></p>
      {perSession.length > 0 && <ul className="climb-muted">{perSession.map((s) => <li key={s.session}>{s.session}: {peso(s.total)}</li>)}</ul>}
      <RecordsInput id="expenses" label="Expenses" columns={columns} value={value} disabled={busy} onChange={(next) => { setProblem(''); setLoad({ ...load, value: next }); }} />
      {problem && <p role="alert">{problem}</p>}
      <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>Save expenses</button>
    </details>
  );
}
