import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { budgetTotal, expensesTotal, type Expense } from '../data/adminRegistrations';
import { EXPENSE_LINE_COLUMNS, expenseForm, parseExpenses, sessionExpenses } from '../data/expenseRows';
import { feeTotals, type Finance } from '../data/finance';
import { peso } from '../lib/peso';
import { loadFinance } from '../services/finance';
import { loadExpenses, saveExpenses, type ExpenseStore } from '../services/expenses';
import DataTable from './DataTable';
import ModalButton from './ModalButton';
import RecordsInput from './RecordsInput';

const COLUMNS = EXPENSE_LINE_COLUMNS.filter((c) => c.key !== 'session');
const MAX_LINES = 200; // firestore.rules eventExpenses
const reason = (e: unknown) => (e instanceof Error ? e.message : 'Request failed.');

function Lines({ items }: { items: Expense[] }) {
  const budget = budgetTotal(items);
  return (
    <>
      <DataTable caption="Expenses" head={['Expense', 'Spent']} num={['Spent']}>
        {items.map((e, n) => (
          <tr key={`${e.label}-${n}`}>
            <th scope="row">{e.label}{e.session && <small className="cell-note">Session: {e.session}</small>}{e.budget && <small className="cell-note">Budget {peso(e.budget)}</small>}</th>
            <td className="num">{e.amount ? peso(e.amount) : 'Not yet'}</td>
          </tr>
        ))}
      </DataTable>
      <p className="fee-total"><span>Total expenses</span><strong>{peso(expensesTotal(items))}</strong></p>
      {budget > 0 && <p className="fee-total"><span>Total budget</span><strong>{peso(budget)}</strong></p>}
    </>
  );
}

const asOf = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });

// All registrations' fees, from the Finance summary (rebuilt nightly), so they can be read against the costs.
function FeeTotals({ climbId, session }: { climbId: string; session?: string }) {
  const [result, setResult] = useState<Finance | { error: string }>();
  useEffect(() => {
    let live = true;
    loadFinance().then((f) => { if (live) setResult(f); }, (e: unknown) => { if (live) setResult({ error: reason(e) }); });
    return () => { live = false; };
  }, []);
  if (!result) return <p role="status">Loading fee totals…</p>;
  if ('error' in result) return <p role="alert">Could not load fee totals: {result.error}</p>;
  if (!result.updatedAt) return <p className="fee-help">Fee totals appear after the next Finance update.</p>;
  const { fees, collected } = feeTotals(result, climbId, session);
  return (
    <>
      <p className="fee-total"><span>Total fees</span><strong>{peso(fees)}</strong></p>
      {collected !== undefined && <p className="fee-total"><span>Fees collected</span><strong>{peso(collected)}</strong></p>}
      <p className="fee-help">Fees of everyone registered, as of {asOf.format(result.updatedAt)}.</p>
    </>
  );
}

function EditForm({ id, items, busy, onBusy, onSaved }: { id: string; items: Expense[]; busy: boolean; onBusy: (busy: boolean) => void; onSaved: (items: Expense[]) => void }) {
  const [value, setValue] = useState(() => expenseForm(items));
  const [problem, setProblem] = useState('');
  const save = async () => {
    const { items: next, problem: bad } = parseExpenses(value, COLUMNS);
    const issue = bad || (next.length > MAX_LINES ? `Expenses: at most ${MAX_LINES} lines.` : '');
    setProblem(issue);
    if (issue) return;
    onBusy(true);
    try {
      await saveExpenses(id, next, items, 'eventExpenses');
      onSaved(next);
    } catch (e) {
      setProblem(`Not saved: ${reason(e)}`);
    } finally {
      onBusy(false);
    }
  };
  return (
    <>
      <RecordsInput id="event-expenses" label="Expenses" columns={COLUMNS} value={value} disabled={busy} onChange={(next) => { setProblem(''); setValue(next); }} />
      {problem && <p role="alert">{problem}</p>}
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save expenses'}</button>
    </>
  );
}

type Result = { items: Expense[] } | { error: string };

const itemsOf = (result: Result | undefined) => (result && 'items' in result ? result.items : undefined);

function useExpenses(id: string, store: ExpenseStore) {
  const [result, setResult] = useState<Result>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadExpenses(id, store).then((items) => { if (live) setResult({ items }); }, (e: unknown) => { if (live) setResult({ error: reason(e) }); });
    return () => { live = false; };
  }, [id, store, attempt]);
  return { result, setResult, retry: () => { setResult(undefined); setAttempt(attempt + 1); } };
}

function Body({ result, session, retry }: { result: Result | undefined; session?: string; retry: () => void }) {
  if (!result) return <p role="status">Loading expenses…</p>;
  if ('error' in result) return <><p role="alert">Could not load expenses: {result.error}</p><button type="button" className="btn" onClick={retry}>Retry expenses</button></>;
  const items = session ? sessionExpenses(result.items, session) : result.items;
  return items.length ? <Lines items={items} /> : <p className="climb-muted">No expenses recorded yet.</p>;
}

function EditButton({ id, items, onSaved }: { id: string; items: Expense[]; onSaved: (items: Expense[]) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <ModalButton label="Edit expenses" title="Edit expenses" wide busy={busy}>
      {(close) => <EditForm id={id} items={items} busy={busy} onBusy={setBusy} onSaved={(next) => { onSaved(next); close(); }} />}
    </ModalButton>
  );
}

// What the event cost, line by line: committees only (the caller checks, the rules enforce it), and never printed.
// `session`: only a Training record's lines for that session. `onlyIfAny`: no card when it loads empty.
export default function ExpensesCard({ id, store, session, onlyIfAny }: { id: string; store: ExpenseStore; session?: string; onlyIfAny?: boolean }) {
  const { result, setResult, retry } = useExpenses(id, store);
  const saved = itemsOf(result);
  if (onlyIfAny && (!result || saved?.length === 0)) return null;
  const title = `expenses-${store}`;
  return (
    <section className="aside-card no-print" aria-labelledby={title}>
      <h2 id={title}>{onlyIfAny ? 'Other expenses' : 'Expenses'}</h2>
      <Body result={result} session={session} retry={retry} />
      {store === 'climbExpenses' && <FeeTotals climbId={id} session={session} />}
      {session && <p className="fee-help">From the linked Training record, tagged with this session.</p>}
      <p className="fee-help">Only BOT, ExeCom and TCom see this here.</p>
      {store === 'climbExpenses' && !session && <Link className="btn" to={`/admin/climbs/${encodeURIComponent(id)}`}>Record expenses</Link>}
      {store === 'eventExpenses' && saved && <EditButton id={id} items={saved} onSaved={(items) => setResult({ items })} />}
    </section>
  );
}
