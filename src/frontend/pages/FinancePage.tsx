import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AccountGate from '../components/AccountGate';
import AdminStats from '../components/admin/AdminStats';
import DataTable from '../components/DataTable';
import PageHero from '../components/PageHero';
import { canSeeFinance, financeFlags, financeYears, totalsOf, type Finance } from '../data/finance';
import { manilaToday } from '../data/tasks';
import { loadFinance, refreshFinance } from '../services/finance';

const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;
const when = (ms: number) => (ms ? new Date(ms).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' }) : 'not yet');

function Refresh({ onDone }: { onDone: () => void }) {
  const [state, setState] = useState({ busy: false, message: '' });
  const run = () => {
    setState({ busy: true, message: '' });
    refreshFinance().then(() => { setState({ busy: false, message: '' }); onDone(); }, (e: Error) => setState({ busy: false, message: `Not refreshed: ${e.message}` }));
  };
  return (
    <p>
      <button type="button" className="chip" disabled={state.busy} onClick={run}>{state.busy ? 'Refreshing…' : 'Refresh now'}</button>
      {state.message && <span role="alert"> {state.message}</span>}
    </p>
  );
}

function Report({ admin }: { admin: boolean }) {
  const [data, setData] = useState<Finance | null>(null);
  const [error, setError] = useState('');
  const [year, setYear] = useState('');
  const [round, setRound] = useState(0);
  useEffect(() => { loadFinance().then(setData, (e: Error) => setError(e.message)); }, [round]);
  const refresh = admin && <Refresh onDone={() => setRound((n) => n + 1)} />;
  if (error) return <p role="alert">Couldn’t load the report: {error}</p>;
  if (!data) return <p role="status">Loading…</p>;
  if (!data.climbs.length) return <><p>No money recorded yet. The report updates every night.</p>{refresh}</>;
  const years = financeYears(data);
  const shown = year || years[0] || '';
  const rows = data.climbs.filter((c) => !shown || c.date.startsWith(shown));
  const t = totalsOf(rows);
  const today = manilaToday();
  return (
    <>
      <p className="climb-muted">Updated {when(data.updatedAt)}, every night. Totals only: payments are checked by the treasurer and admins.</p>
      {refresh}
      {years.length > 1 && (
        <div className="editor-field"><label htmlFor="fin-year">Year</label>
          <select id="fin-year" value={shown} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
        </div>
      )}
      <AdminStats items={[
        ['Collected (verified)', peso(t.verified)], ['Waiting for review', peso(t.inReview), t.inReview > 0], ['Outstanding', peso(t.outstanding), t.outstanding > 0],
        ['Refunds', peso(t.refunds)], ['Expenses', peso(t.expenses)], ['Net funds', peso(t.net), t.net < 0], ['Donations pledged', peso(t.donations)],
      ]} />
      <DataTable caption="Money per climb" head={['Climb', 'Team leader', 'People', 'Expected', 'Collected', 'In review', 'Outstanding', 'Refunds', 'Expenses', 'Net', 'Donations', 'Needs a look']}>
        {rows.map((c) => (
          <tr key={c.climbId}>
            <th scope="row">{admin ? <Link to={`/admin/climbs/${c.climbId}`}>{c.title}</Link> : c.title}<small className="cell-note">{c.date}{c.cancelled && ' · cancelled'}</small></th>
            <td>{c.teamLeader || '—'}</td>
            <td className="num">{c.people}</td>
            <td className="num">{peso(c.expected)}</td>
            <td className="num">{peso(c.verified)}</td>
            <td className="num">{peso(c.inReview)}</td>
            <td className="num">{peso(c.outstanding)}</td>
            <td className="num">{peso(c.refunds)}</td>
            <td className="num">{peso(c.expenses)}</td>
            <td className="num"><strong>{peso(c.net)}</strong></td>
            <td className="num">{peso(c.donations)}</td>
            <td>{financeFlags(c, today).join(' · ') || '—'}</td>
          </tr>
        ))}
      </DataTable>
      <p className="climb-muted">Net = collected − refunds − expenses. Donations are cash pledged to a climb’s outreach drive: they belong to its beneficiary, not the organization; any sent with fees are also in Expected.</p>
    </>
  );
}

// BOT, ExeCom and TCom watch organization money here; the per-person detail stays with admins (/admin/treasurer).
export default function FinancePage() {
  return (
    <>
      <PageHero compact eyebrow="Officers" title="Financial report" intro="Money in and out per climb, for BOT, ExeCom and TCom." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell register-shell">
        <AccountGate allow={canSeeFinance} what="the financial report" who="admins and BOT, ExeCom and TCom members">{(account) => <Report admin={account.role === 'admin'} />}</AccountGate>
      </div></section></main>
    </>
  );
}
