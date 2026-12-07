import { useEffect, useState } from 'react';
import AccountGate from '../components/AccountGate';
import AccountTabs from '../components/AccountTabs';
import AdminStats from '../components/admin/AdminStats';
import DataTable from '../components/DataTable';
import PageHero from '../components/PageHero';
import { canSeeFinance, financeFlags, financeYears, totalsOf, type Finance } from '../data/finance';
import { manilaToday } from '../data/tasks';
import { loadFinance } from '../services/finance';

const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;
const when = (ms: number) => (ms ? new Date(ms).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' }) : 'not yet');

function Report() {
  const [data, setData] = useState<Finance | null>(null);
  const [error, setError] = useState('');
  const [year, setYear] = useState('');
  useEffect(() => { loadFinance().then(setData, (e: Error) => setError(e.message)); }, []);
  if (error) return <p role="alert">Couldn’t load the report: {error}</p>;
  if (!data) return <p role="status">Loading…</p>;
  if (!data.climbs.length) return <p>No money recorded yet. The report updates every night.</p>;
  const years = financeYears(data);
  const shown = year || years[0] || '';
  const rows = data.climbs.filter((c) => !shown || c.date.startsWith(shown));
  const t = totalsOf(rows);
  const today = manilaToday();
  return (
    <>
      <p className="climb-muted">Updated {when(data.updatedAt)}, every night. Totals only: payments are checked by the treasurer and admins.</p>
      {years.length > 1 && (
        <div className="editor-field"><label htmlFor="fin-year">Year</label>
          <select id="fin-year" value={shown} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
        </div>
      )}
      <AdminStats items={[
        ['Collected (verified)', peso(t.verified)], ['Waiting for review', peso(t.inReview), t.inReview > 0], ['Outstanding', peso(t.outstanding), t.outstanding > 0],
        ['Refunds', peso(t.refunds)], ['Expenses', peso(t.expenses)], ['Net funds', peso(t.net), t.net < 0],
      ]} />
      <DataTable caption="Money per climb" head={['Climb', 'People', 'Expected', 'Collected', 'In review', 'Outstanding', 'Refunds', 'Expenses', 'Net', 'Needs a look']}>
        {rows.map((c) => (
          <tr key={c.climbId}>
            <th scope="row">{c.title}<small className="cell-note">{c.date}{c.cancelled && ' · cancelled'}</small></th>
            <td className="num">{c.people}</td>
            <td className="num">{peso(c.expected)}</td>
            <td className="num">{peso(c.verified)}</td>
            <td className="num">{peso(c.inReview)}</td>
            <td className="num">{peso(c.outstanding)}</td>
            <td className="num">{peso(c.refunds)}</td>
            <td className="num">{peso(c.expenses)}</td>
            <td className="num"><strong>{peso(c.net)}</strong></td>
            <td>{financeFlags(c, today).join(' · ') || '—'}</td>
          </tr>
        ))}
      </DataTable>
      <p className="climb-muted">Net = collected − refunds − expenses. Donation pledges sent with fees are in Expected; they belong to the drive’s beneficiary.</p>
    </>
  );
}

// BOT, ExeCom and TCom watch club money here; the per-person detail stays with admins (/admin/treasurer).
export default function FinancePage() {
  return (
    <>
      <PageHero compact eyebrow="Account" title="Financial report" intro="Money in and out per climb, for BOT, ExeCom and TCom." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell register-shell"><AccountTabs />
        <AccountGate allow={canSeeFinance} what="the financial report" who="admins and BOT, ExeCom and TCom members">{() => <Report />}</AccountGate>
      </div></section></main>
    </>
  );
}
