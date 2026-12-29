import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { budgetTotal, expensesTotal, type Expense } from '../data/adminRegistrations';
import { EXPENSE_LINE_COLUMNS, expenseForm, parseExpenses, sessionExpenses } from '../data/expenseRows';
import { feeTotals, type Finance } from '../data/finance';
import { peso } from '../lib/peso';
import { loadFinance } from '../services/finance';
import { loadExpenses, saveExpenses, type ExpenseStore } from '../services/expenses';
import DataTable from './DataTable';
import Modal from './Modal';
import RecordsInput from './RecordsInput';

const PLAIN_COLUMNS = EXPENSE_LINE_COLUMNS.filter((c) => c.key !== 'session'); // sessions only mean something on a Training
const MAX_LINES = 200; // firestore.rules eventExpenses
const reason = (e: unknown) => (e instanceof Error ? e.message : 'Request failed.');

function Lines({ items }: { items: Expense[] }) {
  const budget = budgetTotal(items);
  return (
    <>
      <DataTable caption="Expenses" head={['Expense', 'Spent']} num={['Spent']}>
        {items.map((e, n) => (
          <tr key={`${e.label}-${n}`}>
            <th scope="row">{e.label}{e.session && <small className="cell-note">Session: {e.session}</small>}{e.budget && <small className="cell-note">Budget {peso(e.budget)}</small>}{e.note && <small className="cell-note">{e.note}</small>}</th>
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

interface Target { id: string; store: ExpenseStore; training?: boolean }

function EditForm({ id, store, training, items, busy, onBusy, onDone }: Target & { items: Expense[]; busy: boolean; onBusy: (busy: boolean) => void; onDone: () => void }) {
  const columns = training ? EXPENSE_LINE_COLUMNS : PLAIN_COLUMNS;
  const [value, setValue] = useState(() => expenseForm(items));
  const [problem, setProblem] = useState('');
  const save = async () => {
    const { items: next, problem: bad } = parseExpenses(value, columns);
    const issue = bad || (next.length > MAX_LINES ? `Expenses: at most ${MAX_LINES} lines.` : '');
    setProblem(issue);
    if (issue) return;
    onBusy(true);
    try {
      await saveExpenses(id, next, items, store);
      window.dispatchEvent(new CustomEvent<Saved>(SAVED, { detail: { id, store, items: next } }));
      onDone();
    } catch (e) {
      setProblem(`Not saved: ${reason(e)}`);
    } finally {
      onBusy(false);
    }
  };
  return (
    <>
      <RecordsInput id="event-expenses" label="Expenses" columns={columns} value={value} disabled={busy} onChange={(next) => { setProblem(''); setValue(next); }} />
      {problem && <p role="alert">{problem}</p>}
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save expenses'}</button>
    </>
  );
}

// The same list can be on screen twice (page and edit form): a save updates both.
const SAVED = 'expenses-saved';
interface Saved { id: string; store: ExpenseStore; items: Expense[] }

type Result = { items: Expense[] } | { error: string };

const itemsOf = (result: Result | undefined) => (result && 'items' in result ? result.items : undefined);

function useExpenses(id: string, store: ExpenseStore) {
  const [result, setResult] = useState<Result>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadExpenses(id, store).then((items) => { if (live) setResult({ items }); }, (e: unknown) => { if (live) setResult({ error: reason(e) }); });
    const saved = (e: Event) => {
      const { detail } = e as CustomEvent<Saved>;
      if (detail.id === id && detail.store === store) setResult({ items: detail.items });
    };
    window.addEventListener(SAVED, saved);
    return () => { live = false; window.removeEventListener(SAVED, saved); };
  }, [id, store, attempt]);
  return { result, retry: () => { setResult(undefined); setAttempt(attempt + 1); } };
}

function Body({ result, session, retry }: { result: Result | undefined; session?: string; retry: () => void }) {
  if (!result) return <p role="status">Loading expenses…</p>;
  if ('error' in result) return <><p role="alert">Could not load expenses: {result.error}</p><button type="button" className="btn" onClick={retry}>Retry expenses</button></>;
  const items = session ? sessionExpenses(result.items, session) : result.items;
  return items.length ? <Lines items={items} /> : <p className="climb-muted">No expenses recorded yet.</p>;
}

// Outside the page's own form (portal), so Enter in a row never submits the event.
function EditButton({ items, ...target }: Target & { items: Expense[] }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setOpen(true)}>{items.length ? 'Edit expenses' : 'Add expenses'}</button>
      {open && createPortal(<Modal title="Edit expenses" onClose={close} busy={busy} wide><EditForm {...target} items={items} busy={busy} onBusy={setBusy} onDone={close} /></Modal>, document.body)}
    </>
  );
}

// What the officers spent on the event, line by line: committees only (the caller checks, the rules enforce it), never printed.
// `session`: only a Training record's lines for that session, edited on the record. `onlyIfAny`: no card when it loads empty.
export default function ExpensesCard({ id, store, training, session, onlyIfAny }: Target & { session?: string; onlyIfAny?: boolean }) {
  const { result, retry } = useExpenses(id, store);
  const title = useId();
  const saved = itemsOf(result);
  if (onlyIfAny && (!result || saved?.length === 0)) return null;
  return (
    <section className="aside-card no-print" aria-labelledby={title}>
      <h2 id={title}>{onlyIfAny ? 'Other expenses' : 'Expenses'}</h2>
      <Body result={result} session={session} retry={retry} />
      {store === 'climbExpenses' && <FeeTotals climbId={id} session={session} />}
      <p className="fee-help">{session && 'From the linked Training record, tagged with this session. '}Only BOT, ExeCom and TCom see this here.</p>
      {session && <Link className="btn" to={`/admin/climbs/${encodeURIComponent(id)}`}>Record session expenses</Link>}
      {!session && saved && <EditButton id={id} store={store} training={training} items={saved} />}
    </section>
  );
}
