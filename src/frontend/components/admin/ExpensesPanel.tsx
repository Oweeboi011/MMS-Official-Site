import { useEffect, useState } from 'react';
import { budgetTotal, expensesBySession, expensesTotal, receiptTotal, refundedTotal, type AdminReg, type Expense } from '../../data/adminRegistrations';
import { EXPENSE_LINE_COLUMNS as columns, expenseForm, parseExpenses } from '../../data/expenseRows';
import { announceExpenses, onExpensesSaved } from '../../data/expensesSaved';
import { loadExpenses, saveExpenses } from '../../services/expenses';
import RecordsInput from '../RecordsInput';
import { peso } from '../../lib/peso';

type ExpenseLoad = { status: 'loading' } | { status: 'failed'; message: string } | { status: 'ready'; value: string; saved: Expense[] };

// #80 / #153: post-climb expenses and net funds = verified payments − refunds − expenses (admin-only climbExpenses).
export default function ExpensesPanel({ climbId, regs, run, busy, training = true }: { climbId: string; regs: AdminReg[]; run: (a: () => Promise<void>) => Promise<boolean>; busy: boolean; training?: boolean }) {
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
    const stop = onExpensesSaved('climbExpenses', climbId, (items) => setLoad((now) => (
      // Rows being typed stay; saving them then reports the conflict.
      now.status === 'ready' && now.value !== expenseForm(now.saved) && now.value !== expenseForm(items) ? now : { status: 'ready', value: expenseForm(items), saved: items })));
    return () => { live = false; stop(); };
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
  const budget = budgetTotal(saved);
  const perSession = expensesBySession(saved);
  const save = () => {
    const { items, problem: bad } = parseExpenses(value, columns);
    setProblem(bad);
    if (bad) return;
    void run(async () => { await saveExpenses(climbId, items, saved); setLoad({ status: 'ready', value: expenseForm(items), saved: items }); announceExpenses('climbExpenses', climbId, items); });
  };
  return (
    <details className="register-section">
      <summary><strong>Expenses and net funds</strong> · net {peso(collected - refunds - costs)}</summary>
      <p>Verified payments {peso(collected)} − refunds {peso(refunds)} − expenses {peso(costs)} = <strong>{peso(collected - refunds - costs)}</strong></p>
      {budget > 0 && <p className="climb-muted">Budget {peso(budget)} · spent {peso(costs)} · {costs > budget ? `over by ${peso(costs - budget)}` : `${peso(budget - costs)} left`}</p>}
      {perSession.length > 0 && <ul className="climb-muted">{perSession.map((s) => <li key={s.session}>{s.session}: {peso(s.total)}</li>)}</ul>}
      <RecordsInput id="expenses" label="Expenses" columns={training ? columns : columns.filter((c) => c.key !== 'session') /* the session column only means something on a Training */} value={value} disabled={busy} onChange={(next) => { setProblem(''); setLoad({ ...load, value: next }); }} />
      {problem && <p role="alert">{problem}</p>}
      <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>Save expenses</button>
    </details>
  );
}
