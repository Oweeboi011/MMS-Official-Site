import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AccountGate from '../components/AccountGate';
import AdminStats from '../components/admin/AdminStats';
import DataTable from '../components/DataTable';
import PageHero from '../components/PageHero';
import { eventCosts, eventOverBudget, type EventFinance, ALL_YEARS, CLIMB_COLUMNS, CLIMB_SORTS, canSeeFinance, compareYears, monthsCsv, notHandedOverCount, refreshTooSoon, sortClimbs, type ClimbSort, financeCsv, financeFlags, financeYears, isStale, monthly, shownColumns, totalsOf, type ClimbFinance, type Finance, type MerchFinance, sessionDates, sessionKey, type SessionDates } from '../data/finance';
import { subpageContent } from '../data/subpages';
import { useCalendarEvents } from '../services/useCalendarEvents';
import { useLiveBlocks } from '../services/useSiteData';
import { peso } from '../lib/peso';
import { manilaToday } from '../data/tasks';
import { downloadCsv } from '../lib/download';
import { loadFinance, refreshFinance } from '../services/finance';
import { manilaStamp } from '../lib/manila';

const when = (ms: number) => manilaStamp(ms, 'not yet');
const monthName = (m: string) => (m.length === 7 ? new Date(`${m}-01T12:00:00+08:00`).toLocaleString('en-PH', { month: 'long', timeZone: 'Asia/Manila' }) : m);

function Refresh({ updatedAt, onDone }: { updatedAt: number; onDone: () => void }) {
  const [state, setState] = useState({ busy: false, message: '' });
  const [now] = useState(() => Date.now()); // remounted after each refresh (key), so this is fresh
  if (refreshTooSoon(updatedAt, now)) return <span className="climb-muted">Updated in the last 5 minutes; refresh again later.</span>;
  const run = () => {
    setState({ busy: true, message: '' });
    refreshFinance().then(() => { setState({ busy: false, message: '' }); onDone(); }, (e: Error) => setState({ busy: false, message: `Not refreshed: ${e.message}` }));
  };
  return (
    <>
      <button type="button" className="chip" disabled={state.busy} onClick={run}>{state.busy ? 'Refreshing…' : 'Refresh now'}</button>
      {state.message && <span role="alert"> {state.message}</span>}
    </>
  );
}

const MERCH_HEAD = ['Item', 'Orders', 'Pieces', 'Expected', 'Collected', 'In review', 'Outstanding', 'Costs', 'Net'];
const MONTH_HEAD = ['Month', 'Collected', 'Refunds', 'Expenses', 'Net', 'Running balance'];

function cell(c: ClimbFinance, key: (typeof CLIMB_COLUMNS)[number]['key']) {
  if (key === 'people') return c.people;
  return key === 'net' ? <strong>{peso(c.net)}</strong> : peso(c[key]);
}

function ClimbTable({ rows: all, admin, flaggedOnly, sort, caption = 'Money per climb' }: { rows: ClimbFinance[]; admin: boolean; flaggedOnly: boolean; sort: ClimbSort; caption?: string }) {
  const today = manilaToday();
  const listed = flaggedOnly ? all.filter((c) => financeFlags(c, today).length > 0) : all;
  const rows = sortClimbs(listed, sort); // cancelled last, muted
  if (flaggedOnly && !rows.length) return <p className="climb-muted">Nothing needs a look in {caption.toLowerCase()}.</p>;
  const cols = shownColumns(rows);
  return (
    <DataTable caption={caption} className="finance-table finance-climbs" head={[caption === 'Money per climb' ? 'Climb' : 'Training', 'Team leader', ...cols.map((c) => c.label), 'Needs a look']} num={cols.map((c) => c.label)}>
      {rows.map((c) => (
        <tr key={c.climbId} className={c.cancelled ? 'climb-muted' : undefined}>
          <th scope="row">{admin ? <Link to={`/admin/climbs/${c.climbId}`}>{c.title}</Link> : c.title}<small className="cell-note">{c.date}{c.cancelled && ' · cancelled'}{admin && !c.training && !c.cancelled && c.date < today && <> · <Link to={`/admin/closeouts/${c.climbId}/print`}>Post-climb report</Link></>}</small></th>
          <td>{c.teamLeader || '—'}{c.handover && !c.training && <small className="cell-note">{c.handover}</small>}</td>
          {cols.map((col) => <td key={col.key} className="num">{cell(c, col.key)}</td>)}
          <td>{financeFlags(c, today).join(' · ') || '—'}</td>
        </tr>
      ))}
    </DataTable>
  );
}

// Training batches (ADR 0020): fees trainees picked per session and that session's expenses; payments aren't split.
function Trainings({ rows, admin, flaggedOnly, sort, dated }: { rows: ClimbFinance[]; admin: boolean; flaggedOnly: boolean; sort: ClimbSort; dated: SessionDates }) {
  if (!rows.length) return null;
  const lines = rows.flatMap((t) => t.sessions.map((s) => ({ ...s, title: t.title, key: `${t.climbId}|${s.session}`, day: dated.get(sessionKey(t.climbId, s.session)) })));
  return (
    <>
      <h2 className="finance-heading">Trainings</h2>
      <ClimbTable rows={rows} admin={admin} flaggedOnly={flaggedOnly} sort={sort} caption="Money per training" />
      {lines.length > 0 && (
        <DataTable caption="Money per training session" className="finance-table" head={['Session', 'Session fees picked', 'Expenses']} num={['Session fees picked', 'Expenses']}>
          {lines.map((l) => (
            <tr key={l.key}><th scope="row">{l.session}<small className="cell-note">{l.title}{l.day && ` · ${l.day}`}</small></th><td className="num">{peso(l.fees)}</td><td className="num">{peso(l.expenses)}</td></tr>
          ))}
        </DataTable>
      )}
    </>
  );
}

function MerchTable({ rows }: { rows: MerchFinance[] }) {
  if (!rows.length) return null;
  return (
    <>
      <h2 className="finance-heading">Merch</h2>
      <DataTable caption="Money per merch item" className="finance-table" head={MERCH_HEAD} num={MERCH_HEAD.slice(1)}>
        {rows.map((m) => (
          <tr key={m.merchId}>
            <th scope="row">{m.title}<small className="cell-note">{m.date ? `Order by ${m.date}` : 'No deadline'}</small></th>
            <td className="num">{m.orders}</td><td className="num">{m.pieces}</td><td className="num">{peso(m.expected)}</td>
            <td className="num"><strong>{peso(m.verified)}</strong></td><td className="num">{peso(m.inReview)}</td><td className="num">{peso(m.outstanding)}</td>
            <td className="num">{peso(m.costs)}</td><td className="num"><strong>{peso(m.net)}</strong></td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}

// Calendar events that aren't climbs: costs entered on the event's own page.
function EventTable({ rows: all, flaggedOnly }: { rows: EventFinance[]; flaggedOnly: boolean }) {
  const rows = flaggedOnly ? all.filter(eventOverBudget) : all;
  if (!rows.length) return null;
  return (
    <>
      <h2 className="finance-heading">Other events</h2>
      <DataTable caption="Expenses per event" className="finance-table" head={['Event', 'Expenses', 'Budget', 'Needs a look']} num={['Expenses', 'Budget']}>
        {rows.map((e) => (
          <tr key={e.entryId}>
            <th scope="row">{e.live ? <Link to={`/events/${e.entryId}?own=1`} /* its expenses live there, even when a climb took its place */>{e.title}</Link> : e.title}<small className="cell-note">{e.date}</small></th>
            <td className="num">{peso(e.expenses)}</td><td className="num">{e.budget ? peso(e.budget) : '—'}</td><td>{eventOverBudget(e) ? 'Over budget' : '—'}</td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}

function MonthTable({ climbs, merch, events, dated }: { climbs: ClimbFinance[]; merch: MerchFinance[]; events: EventFinance[]; dated: SessionDates }) {
  const months = monthly(climbs, merch, dated, events);
  if (months.length < 2) return null;
  return (
    <>
      <h2 className="finance-heading">Per month</h2>
      <div className="editor-actions"><button type="button" className="btn" onClick={() => downloadCsv('finance per month', monthsCsv(months))}>Download months CSV</button></div>
      <DataTable caption="Money per month" className="finance-table" head={MONTH_HEAD} num={MONTH_HEAD.slice(1)}>
        {months.map((m) => (
          <tr key={m.month}>
            <th scope="row">{monthName(m.month)}</th>
            <td className="num">{peso(m.collected)}</td><td className="num">{peso(m.refunds)}</td><td className="num">{peso(m.expenses)}</td><td className="num"><strong>{peso(m.net)}</strong></td><td className="num">{peso(m.balance)}</td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}

function Totals({ climbs, merch, events }: { climbs: ClimbFinance[]; merch: MerchFinance[]; events: EventFinance[] }) {
  const t = totalsOf(climbs);
  const m = merch.reduce((s, x) => ({ verified: s.verified + x.verified, inReview: s.inReview + x.inReview, outstanding: s.outstanding + x.outstanding, costs: s.costs + x.costs }), { verified: 0, inReview: 0, outstanding: 0, costs: 0 });
  const handover = notHandedOverCount(climbs, manilaToday());
  const review = t.inReview + m.inReview;
  const owed = t.outstanding + m.outstanding;
  const other = m.costs + eventCosts(events); // merch supplier costs and event costs
  const net = t.net + m.verified - other;
  return (
    <AdminStats items={[
      ['Collected (verified)', peso(t.verified + m.verified)], ['Waiting for review', peso(review), review > 0], ['Outstanding', peso(owed), owed > 0],
      ['Refunds', peso(t.refunds)], ['Expenses', peso(t.expenses + other)], ['Net funds', peso(net), net < 0], ['Donations pledged', peso(t.donations)],
      ...(t.mmsIncome ? [['MMS income', peso(t.mmsIncome)] as [string, string]] : []),
      ...(handover ? [['Not handed over', String(handover), true] as [string, string, boolean]] : []),
    ]} />
  );
}

const COUNTS = new Set(['Climbs and trainings', 'People']);
const amount = (label: string, n: number) => (COUNTS.has(label) ? String(n) : peso(n));
function change(label: string, n: number): string {
  if (n === 0) return '—';
  const sign = n > 0 ? '+' : '−';
  return `${sign}${amount(label, Math.abs(n))}`;
}

function YearCompare({ data, year }: { data: Finance; year: string }) {
  const c = year ? compareYears(data, year, manilaToday()) : null;
  if (!c) return null;
  return (
    <details className="register-section">
      <summary><strong>Compared with {c.before}</strong>{c.sameDay ? ' (to the same day)' : ''}</summary>
      <DataTable caption={`${year} against ${c.before}`} head={['', year, c.before, 'Change']} num={[year, c.before, 'Change']}>
        {c.lines.map((l) => <tr key={l.label}><th scope="row">{l.label}</th><td className="num">{amount(l.label, l.now)}</td><td className="num">{amount(l.label, l.before)}</td><td className="num">{change(l.label, l.now - l.before)}</td></tr>)}
      </DataTable>
    </details>
  );
}

function StaleNote({ updatedAt, admin }: { updatedAt: number; admin: boolean }) {
  const [now] = useState(() => Date.now());
  if (!isStale(updatedAt, now)) return null;
  return <p role="note" className="climb-notice">This report is more than a day old: last night’s update didn’t run.{admin ? ' Use Refresh now, and tell the developer if it keeps happening.' : ' Tell an admin.'}</p>;
}

const CALENDAR = '/activities/calendar';
// Calendar sessions linked to training records date their session money (Finance #4).
function useSessionDates(): SessionDates {
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  return sessionDates(useCalendarEvents(blocks?.flatMap((b) => (b.type === 'calendar' ? b.events : [])) ?? []));
}

function Report({ admin }: { admin: boolean }) {
  const dated = useSessionDates();
  const [data, setData] = useState<Finance | null>(null);
  const [error, setError] = useState('');
  const [year, setYear] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [sort, setSort] = useState<ClimbSort>('date');
  const [round, setRound] = useState(0);
  useEffect(() => { loadFinance().then(setData, (e: Error) => setError(e.message)); }, [round]);
  if (error) return <p role="alert">Couldn’t load the report: {error}</p>;
  if (!data) return <p role="status">Loading…</p>;
  const refresh = admin && <Refresh key={round} updatedAt={data.updatedAt} onDone={() => setRound((n) => n + 1)} />;
  if ([data.climbs, data.merch, data.events].every((rows) => !rows.length)) return <><p>No money recorded yet. The report updates every night.</p>{refresh}</>;
  const years = financeYears(data);
  const shown = year === ALL_YEARS ? '' : year || years[0] || '';
  const inYear = <T extends { date: string }>(rows: T[]) => rows.filter((c) => !shown || c.date.startsWith(shown));
  const climbs = inYear(data.climbs);
  const merch = inYear(data.merch);
  const events = inYear(data.events);
  return (
    <>
      <p className="climb-muted">Updated {when(data.updatedAt)}, every night. Totals only: payments are checked by the treasurer and admins. Showing {shown || 'all years'}.</p>
      <StaleNote updatedAt={data.updatedAt} admin={admin} />
      <div className="finance-actions no-print">
        {years.length > 1 && (
          <label className="finance-year">Year <select value={shown || ALL_YEARS} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y} value={y}>{y}</option>)}<option value={ALL_YEARS}>All years</option></select></label>
        )}
        <label className="finance-year">Sort <select value={sort} onChange={(e) => setSort(e.target.value as ClimbSort)}>{CLIMB_SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="consent-check"><input type="checkbox" checked={flaggedOnly} onChange={(e) => setFlaggedOnly(e.target.checked)} /> Only what needs a look</label>
        <button type="button" className="chip" onClick={() => downloadCsv(`MMS finance ${shown}`.trim(), financeCsv(climbs, merch, events))}>Download CSV</button>
        <button type="button" className="chip" onClick={() => window.print()}>Print</button>
        {refresh}
      </div>
      <Totals climbs={climbs} merch={merch} events={events} />
      <YearCompare data={data} year={shown} />
      <h2 className="finance-heading">Climbs</h2>
      <ClimbTable rows={climbs.filter((c) => !c.training)} admin={admin} flaggedOnly={flaggedOnly} sort={sort} />
      <Trainings rows={climbs.filter((c) => c.training)} admin={admin} flaggedOnly={flaggedOnly} sort={sort} dated={dated} />
      <MerchTable rows={merch} />
      <EventTable rows={events} flaggedOnly={flaggedOnly} />
      <MonthTable climbs={climbs} merch={merch} events={events} dated={dated} />
      <p className="climb-muted">Net = collected − refunds − expenses − donation money paid with fees (the donation’s share of each payment, split by price as MMS income is). Merch net = collected − supplier costs. Other events only have expenses, which count in Expenses and Net funds. Donations are cash pledged to a climb’s outreach drive: they belong to its beneficiary, not the organization; any sent with fees are also in Expected and Collected. Columns that are zero for every climb are hidden.</p>
    </>
  );
}

// BOT, ExeCom and TCom watch organization money here; the per-person detail stays with admins (/admin/treasurer).
export default function FinancePage() {
  return (
    <>
      <PageHero compact eyebrow="Officers" title="Financial report" intro="Money in and out per climb, merch item and month, for BOT, ExeCom and TCom." image="/images/page-surveys.webp" />
      <main><section className="section page-section finance-page"><div className="shell">
        <AccountGate allow={canSeeFinance} what="the financial report" who="admins and BOT, ExeCom and TCom members">{(account) => <Report admin={account.role === 'admin'} />}</AccountGate>
      </div></section></main>
    </>
  );
}
