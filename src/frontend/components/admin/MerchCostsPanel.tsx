import { useEffect, useState } from 'react';
import { rowsFromForm, rowsToForm, type Column } from '../../data/records';
import { expenseItems } from '../../data/expenseRows';
import { expensesTotal } from '../../data/adminRegistrations';
import { peso } from '../../lib/peso';
import { loadMerchCosts, saveMerchCosts } from '../../services/merch';
import RecordsInput from '../RecordsInput';

type Run = (a: () => Promise<void>) => Promise<boolean>;
const columns: Column[] = [{ key: 'label', label: 'Cost (supplier, printing, shipping…)', required: true, max: 120 }, { key: 'amount', label: 'Amount (₱)', required: true, max: 12 }];

// Finance #13: what the item cost MMS, so Finance shows merch net (collected − costs). Admins only (merchCosts).
export default function MerchCostsPanel({ id, paid, run, busy }: { id: string; paid: number; run: Run; busy: boolean }) {
  const [value, setValue] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    let live = true;
    loadMerchCosts(id).then((items) => { if (live) setValue(rowsToForm(items.map((i) => ({ label: i.label, amount: String(i.amount) })))); }, (e: Error) => { if (live) setProblem(`Couldn’t load costs: ${e.message}`); });
    return () => { live = false; };
  }, [id]);
  if (value === null) return problem ? <p role="alert">{problem}</p> : null;
  const { items } = expenseItems(rowsFromForm(value));
  const costs = expensesTotal(items);
  const save = () => {
    const parsed = expenseItems(rowsFromForm(value));
    setProblem(parsed.problem);
    if (!parsed.problem) void run(() => saveMerchCosts(id, parsed.items.filter((i) => i.amount > 0)));
  };
  return (
    <details className="register-section">
      <summary><strong>Supplier costs and net</strong> · net {peso(paid - costs)}</summary>
      <p>Paid {peso(paid)} − costs {peso(costs)} = <strong>{peso(paid - costs)}</strong></p>
      <RecordsInput id="merch-costs" label="Costs" columns={columns} value={value} disabled={busy} onChange={(next) => { setProblem(''); setValue(next); }} />
      {problem && <p role="alert">{problem}</p>}
      <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>Save costs</button>
    </details>
  );
}
