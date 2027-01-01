import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar';
import AdminStats from '../components/admin/AdminStats';
import TraineeDetail from '../components/admin/TraineeDetail';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PageHero from '../components/PageHero';
import { canManageClimb, rightsFor } from '../data/contentRights';
import { dateLabel } from '../data/entryBlocks';
import { eventId } from '../data/eventRsvp';
import { subpageContent } from '../data/subpages';
import { eventPath } from '../data/eventPaths';
import { filterTrainees, recordIds, sessionTotals, trackerCsvRows, trainees, viewTrainees, unclearBalance, withDues, yearSessions, type Attendance, type TraineeFilter, type TraineeRecord, type TraineeRow, type TraineeSort } from '../data/traineeTracker';
import { csvRows } from '../lib/csv';
import { downloadCsv } from '../lib/download';
import { peso } from '../lib/peso';
import type { CalendarEvent } from '../lib/monthGrid';
import type { Account } from '../services/auth';
import { nicknames } from '../services/memberDetails';
import InductionList from '../components/admin/InductionList';
import StageUpdates from '../components/admin/StageUpdates';
import { loadAttendance, loadDues, loadRecords, saveRecord, setAttended, type Balances } from '../services/traineeTracker';
import { useAccount } from '../services/useAccount';
import { useCalendarEvents } from '../services/useCalendarEvents';
import { useLiveBlocks } from '../services/useSiteData';

const CALENDAR = '/activities/calendar';
const HERO_IMAGE = '/images/section-training.webp';
const OATH = /oath|induct/i;
const short = (e: CalendarEvent) => dateLabel(e.start, e.end);

// The oath-taking events TCom can pick: this year's and next year's, oath or induction first.
function oathChoices(events: CalendarEvent[], year: string): CalendarEvent[] {
  const next = String(Number(year) + 1);
  const pool = events.filter((e) => !e.removed && !e.climbId && (e.start.startsWith(year) || e.start.startsWith(next)));
  const oath = pool.filter((e) => OATH.test(e.title));
  return oath.length ? oath : pool;
}

interface Data { rows: Attendance[]; records: TraineeRecord[] }

function useTracker(sessions: CalendarEvent[], year: string) {
  const [data, setData] = useState<(Data & { key: string }) | null>(null);
  const [error, setError] = useState('');
  const ids = sessions.map(eventId).join('|');
  const key = `${year}|${ids}`;
  const latest = useRef(0); // only the newest load may land (fast year switches)
  const reload = useCallback(() => {
    const ticket = ++latest.current;
    return Promise.all([ids ? loadAttendance(ids.split('|')) : [], loadRecords(year)]).then(
      ([rows, records]) => { if (ticket === latest.current) { setData({ rows, records, key }); setError(''); } },
      () => { if (ticket === latest.current) setError('Could not load the trainees.'); },
    );
  }, [ids, year, key]);
  useEffect(() => { void reload(); }, [reload]);
  return { data: data?.key === key ? data : null, error, setError, reload }; // another year's data never shows
}

const NO_BALANCES: Balances = { dues: [], loaded: 0, failed: [] };

// What trainees still owe on the batch's Training records. Only people who may read those payments load them.
function useDues(sessions: CalendarEvent[], year: string, account: Account) {
  const allowed = canManageClimb({ role: account.role, groups: account.groups ?? [] }, true);
  const linked = recordIds(sessions).join('|');
  const key = allowed && year ? `${year}|${linked}` : '';
  const [state, setState] = useState<{ key: string; balances: Balances; problem: string } | null>(null);
  useEffect(() => {
    if (!key) return;
    let live = true;
    const done = (balances: Balances, problem: string) => { if (live) setState({ key, balances, problem }); };
    loadDues(year, linked ? linked.split('|') : []).then(
      (b) => done(b, b.failed.length ? `Balances leave out ${b.failed.join(', ')}: payments or fees could not be read.` : ''),
      () => done(NO_BALANCES, 'Could not load balances. Reload the page to try again.'),
    );
    return () => { live = false; };
  }, [key, year, linked]);
  const { balances, problem } = key && state?.key === key ? state : { balances: NO_BALANCES, problem: '' };
  const money = balances.loaded > 0;
  const title = problem ? 'Balance (incomplete)' : 'Balance';
  return { dues: balances.dues, money, problem, loading: key !== '' && state?.key !== key, heading: money ? title : '' };
}

const code = (sessions: CalendarEvent[], e: CalendarEvent) => `S${sessions.indexOf(e) + 1}`;
const FILTERS: [TraineeFilter, string][] = [['all', 'All'], ['behind', 'Behind'], ['on-track', 'On track'], ['complete', 'Graduated']];
const OWING: [TraineeFilter, string] = ['owing', 'With balance'];
// With balance falls back to All when balances are not loaded (another batch, or a failed read).
const activeFilter = (f: TraineeFilter, money: boolean): TraineeFilter => (f === 'owing' && !money ? 'all' : f);

// Complete / Behind (names the required sessions already missed) / On track (only future required sessions left).
function Status({ row, sessions }: { row: TraineeRow; sessions: CalendarEvent[] }) {
  const unclear = unclearBalance(row);
  return <>{badge(row, sessions)} <span className="climb-muted">{row.attended.length}/{sessions.length}</span>{row.balance > 0 && <> <span className="trainee-badge is-behind" title={row.dues.map((d) => `${d.record}: ${peso(d.amount)}`).join(', ')}>⚠ {peso(row.balance)} balance</span></>}{unclear && <> <span className="climb-muted">{unclear}</span></>}</>;
}

function badge(row: TraineeRow, sessions: CalendarEvent[]) {
  if (row.oathTaken) return <span className="trainee-badge is-done">✓ Oath taken</span>;
  if (row.inducted) return <span className="trainee-badge is-done">✓ Inducted · for oath taking</span>;
  if (row.status === 'complete') return <span className="trainee-badge is-done">✓ Graduated</span>;
  if (row.status === 'behind') {
    return (
      <span className="trainee-badge is-behind" title={row.missed.map((m) => m.title).join(', ')}>
        ⚠ Missed {row.missed.map((m) => code(sessions, m)).join(', ')}
      </span>
    );
  }
  if (!row.missing.length) return <span className="trainee-badge">In progress</span>;
  return <span className="trainee-badge" title={row.missing.map((m) => m.title).join(', ')}>{row.missing.length} required to go: {row.missing.map((m) => code(sessions, m)).join(', ')}</span>;
}

function Cell({ row, s, busy, onTick }: { row: TraineeRow; s: CalendarEvent; busy: boolean; onTick: (entry: string, on: boolean) => void }) {
  const id = eventId(s);
  const entry = row.entries[id];
  const done = row.attended.includes(id);
  const missed = row.missed.includes(s);
  let tone: string | undefined;
  if (done) tone = 'is-done';
  else if (missed) tone = 'is-missed';
  return (
    <td className={tone}>
      {entry
        ? <input type="checkbox" aria-label={`${row.name} attended ${s.title}`} checked={done} disabled={busy} onChange={(e) => onTick(entry, e.target.checked)} />
        : <span className={missed ? 'tracker-gap' : 'climb-muted'} aria-label={missed ? `Not on ${s.title}, required` : 'Not on this session'}>{missed ? '!' : '·'}</span>}
    </td>
  );
}

function Row({ row, nick, sessions, oaths, busy, onTick, onRecord, onOpen }: {
  row: TraineeRow; nick: string; sessions: CalendarEvent[]; oaths: CalendarEvent[]; busy: boolean;
  onTick: (entry: string, on: boolean) => void; onRecord: (r: TraineeRecord) => void; onOpen: () => void;
}) {
  const record = { key: row.key, ready: row.marked, oathEventId: row.oathEventId, oathTaken: row.oathTaken, inducted: row.inducted, inductedAt: row.inductedAt };
  return (
    <tr className={`is-${row.status}`}>
      <th scope="row"><div className="tracker-who"><Avatar uid={row.uid} name={row.name} photo={Boolean(row.uid)} /><span><button type="button" className="link-button" onClick={onOpen}>{row.name}</button>{nick && <span className="climb-muted"> “{nick}”</span>}{!row.uid && <span className="climb-muted"> · no account</span>}</span><span><Status row={row} sessions={sessions} /></span></div></th>
      {sessions.map((s) => <Cell key={eventId(s)} row={row} s={s} busy={busy} onTick={onTick} />)}
      <td><input type="checkbox" aria-label={`Mark ${row.name} graduated`} checked={row.marked} disabled={busy || (row.ready && !row.overridden)} onChange={(e) => onRecord({ ...record, ready: e.target.checked })} /></td>
      <td>
        <select aria-label={`Oath taking for ${row.name}`} value={row.oathEventId} disabled={busy || !row.ready} onChange={(e) => onRecord({ ...record, oathEventId: e.target.value })}>
          <option value="">—</option>
          {oaths.map((o) => <option key={eventId(o)} value={eventId(o)}>{`${short(o)}, ${o.start.slice(0, 4)} · ${o.title}`}</option>)}
        </select>
        <label className="tracker-override"><input type="checkbox" checked={row.oathTaken} disabled={busy || !row.ready} onChange={(e) => onRecord({ ...record, oathTaken: e.target.checked })} /> Taken</label>
      </td>
    </tr>
  );
}

// Session key under the table: code, date, title, linked to the session's own page (its trainees and attendance).
function SessionKey({ sessions }: { sessions: CalendarEvent[] }) {
  return (
    <ol className="tracker-key">
      {sessions.map((s) => <li key={eventId(s)}><strong>{code(sessions, s)}</strong> <Link to={eventPath(s)}>{s.title}</Link> <span className="climb-muted">{short(s)}{s.required ? ' · ★ required' : ''}</span></li>)}
    </ol>
  );
}

// Attended per session; ⚠ when a session was held but nobody is ticked yet (attendance not recorded).
function Totals({ sessions, rows }: { sessions: CalendarEvent[]; rows: TraineeRow[] }) {
  return (
    <tfoot><tr>
      <th scope="row">Attended</th>
      {sessionTotals(sessions, rows).map((t) => <td key={t.id} className={t.unrecorded ? 'is-missed' : undefined} title={t.unrecorded ? 'Held, but no attendance ticked yet' : undefined}>{t.unrecorded ? '⚠ ' : ''}{t.attended}/{t.enrolled}</td>)}
      <td /><td />
    </tr></tfoot>
  );
}

function Table({ rows, nicks, sessions, oaths, busy, onTick, onRecord, onOpen }: {
  rows: TraineeRow[]; nicks: Record<string, string>; sessions: CalendarEvent[]; oaths: CalendarEvent[]; busy: boolean;
  onTick: (entry: string, on: boolean) => void; onRecord: (row: TraineeRow) => (r: TraineeRecord) => void; onOpen: (row: TraineeRow) => void;
}) {
  return (
    <div className="table-wrap admin-table">
      <table className="data-table tracker">
        <thead><tr>
          <th scope="col">Trainee · status</th>
          {sessions.map((s) => <th scope="col" key={eventId(s)} title={`${s.title}, ${short(s)}`}><Link to={eventPath(s)} aria-label={s.title}>{code(sessions, s)}{s.required ? '★' : ''}</Link><small>{short(s)}</small></th>)}
          <th scope="col">Graduated</th><th scope="col">Oath taking</th>
        </tr></thead>
        <Totals sessions={sessions} rows={rows} />
        <tbody>{rows.map((r) => <Row key={r.key} row={r} nick={nicks[r.uid] ?? ''} sessions={sessions} oaths={oaths} busy={busy} onTick={onTick} onRecord={onRecord(r)} onOpen={() => onOpen(r)} />)}</tbody>
      </table>
    </div>
  );
}

function Tools({ q, sort, money, loading, onQ, onSort, onCsv }: { q: string; sort: TraineeSort; money: boolean; loading: boolean; onQ: (v: string) => void; onSort: (v: TraineeSort) => void; onCsv: () => void }) {
  return (
    <div className="editor-actions">
      <input type="search" aria-label="Search trainees" placeholder="Search a name" value={q} onChange={(e) => onQ(e.target.value)} />
      <label>Sort{' '}<select value={sort} onChange={(e) => onSort(e.target.value as TraineeSort)}><option value="name">Name</option><option value="status">Behind first</option><option value="attended">Most attended</option>{money && <option value="balance">Biggest balance</option>}</select></label>
      <button type="button" className="btn" disabled={loading} onClick={onCsv}>Download CSV</button>
    </div>
  );
}

// Statuses need ★ sessions: without any, nobody can be Behind or Graduated on attendance.
function RequiredHint({ sessions }: { sessions: CalendarEvent[] }) {
  if (!sessions.length || sessions.some((s) => s.required)) return null;
  return <p role="note" className="dupe-tag">⚠ No session is marked Required to graduate this batch. Set it on each required session in the calendar editor.</p>;
}

function Detail({ row, nick, sessions, admin, onClose }: { row: TraineeRow | undefined; nick: string; sessions: CalendarEvent[]; admin: boolean; onClose: () => void }) {
  return row ? <TraineeDetail row={row} nick={nick} sessions={sessions} status={<Status row={row} sessions={sessions} />} admin={admin} onClose={onClose} /> : null;
}

function Filters({ filter, money, count, onPick }: { filter: TraineeFilter; money: boolean; count: (f: TraineeFilter) => number; onPick: (f: TraineeFilter) => void }) {
  return <div className="chips trail-tabs" role="group" aria-label="Show">{(money ? [...FILTERS, OWING] : FILTERS).map(([f, label]) => <button key={f} type="button" className={`chip${filter === f ? ' is-active' : ''}`} aria-pressed={filter === f} onClick={() => onPick(f)}>{label} ({count(f)})</button>)}</div>;
}

function Stats({ rows, money, count }: { rows: TraineeRow[]; money: boolean; count: (f: TraineeFilter) => number }) {
  const owing: [string, string, boolean][] = money ? [['With balance', String(count('owing')), count('owing') > 0]] : [];
  return <AdminStats items={[['Trainees', String(rows.length)], ['Graduated', String(count('complete'))], ['Behind', String(count('behind')), count('behind') > 0], ['On track', String(count('on-track'))], ['Oath taken', String(rows.filter((r) => r.oathTaken).length)], ...owing]} />;
}

// Admins only (nicknames sit with private details): one load per batch.
function useNicknames(rows: TraineeRow[], admin: boolean, year: string) {
  const [nicks, setNicks] = useState<Record<string, string>>({});
  const uids = admin ? [...new Set(rows.map((r) => r.uid).filter(Boolean))].sort().join('|') : '';
  useEffect(() => {
    if (!uids) return;
    let live = true;
    nicknames(uids.split('|'), `trainees ${year}`).then((n) => { if (live) setNicks(n); }, () => undefined); // names still show
    return () => { live = false; };
  }, [uids, year]);
  return nicks;
}

// Batch years with sessions; default the latest one not in the future (events may arrive after mount).
function useBatchYear(events: CalendarEvent[]) {
  const years = useMemo(() => [...new Set(yearSessions(events, '').map((e) => e.start.slice(0, 4)))].sort().reverse(), [events]);
  const [picked, setYear] = useState('');
  const year = picked || (years.find((y) => y <= new Date().getFullYear().toString()) ?? years[0] ?? '');
  return { years, year, setYear };
}

// Search, sort, CSV, the table and the trainee window.
function Roster({ rows, all, year, admin, loading, balanceHeading, sessions, oaths, busy, onTick, onRecord }: {
  rows: TraineeRow[]; all: TraineeRow[]; year: string; admin: boolean; loading: boolean; balanceHeading: string; sessions: CalendarEvent[]; oaths: CalendarEvent[]; busy: boolean;
  onTick: (entry: string, on: boolean) => void; onRecord: (row: TraineeRow) => (r: TraineeRecord) => void;
}) {
  const [openKey, setOpenKey] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<TraineeSort>('name');
  const nicks = useNicknames(all, admin, year);
  const open = all.find((r) => r.key === openKey);
  return (
    <>
      <Tools q={q} sort={sort} money={Boolean(balanceHeading)} loading={loading} onQ={setQ} onSort={setSort} onCsv={() => downloadCsv(`trainees-${year}`, csvRows(trackerCsvRows(sessions, viewTrainees(all, '', 'name'), balanceHeading)))} />
      <Table rows={viewTrainees(rows, q, sort, nicks)} nicks={nicks} sessions={sessions} oaths={oaths} busy={busy} onTick={onTick} onRecord={onRecord} onOpen={(r) => setOpenKey(r.key)} />
      <Detail row={open} nick={open ? nicks[open.uid] ?? '' : ''} sessions={sessions} admin={admin} onClose={() => setOpenKey('')} />
    </>
  );
}

function BalanceNote({ loading, problem }: { loading: boolean; problem: string }) {
  if (loading) return <p role="status">Loading balances…</p>;
  return problem ? <p role="alert">{problem}</p> : null;
}

function Tracker({ account, events }: { account: Account; events: CalendarEvent[] }) {
  const { years, year, setYear } = useBatchYear(events);
  const [picked, setFilter] = useState<TraineeFilter>('all');
  const sessions = useMemo(() => yearSessions(events, year), [events, year]);
  const { data, error, setError, reload } = useTracker(sessions, year);
  const [busy, setBusy] = useState(false);
  const { dues, money, problem, loading, heading } = useDues(sessions, year, account);
  const filter = activeFilter(picked, money);
  const list = data ? trainees(sessions, data.rows, data.records) : [];
  const rows = money ? withDues(list, dues, problem !== '') : list;
  const count = (f: TraineeFilter) => filterTrainees(rows, f).length;
  const run = (job: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    job().then(reload, () => setError('Could not save. Try again.')).finally(() => setBusy(false));
  };
  const record = (row: TraineeRow) => (r: TraineeRecord) => run(() => saveRecord(year, account.uid, { ...r, name: row.name }));
  return (
    <section className="section page-section"><div className="shell">
      <div className="tracker-bar">
        <label className="tracker-year">Batch{' '}
          <select value={year} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</select>
        </label>
        {rows.length > 0 && <Filters filter={filter} money={money} count={count} onPick={setFilter} />}
      </div>
      {data && <Stats rows={rows} money={money} count={count} />}
      {error && <p role="alert">{error}</p>}
      <BalanceNote loading={loading} problem={problem} />
      {!data && !error && <p role="status">Loading…</p>}
      {data && rows.length === 0 && <p>No trainees on {year} sessions yet. Organizers add trainees on each session’s page.</p>}
      <RequiredHint sessions={sessions} />
      {sessions.length > 0 && (
        <details className="register-section" open>
          <summary><strong>What S1–S{sessions.length} mean</strong> <span className="climb-muted">(click a session for its page and attendance)</span></summary>
          <SessionKey sessions={sessions} />
        </details>
      )}
      {rows.length > 0 && <Roster rows={filterTrainees(rows, filter)} all={rows} year={year} admin={account.role === 'admin'} loading={loading} balanceHeading={heading} sessions={sessions} oaths={oathChoices(events, year)} busy={busy} onTick={(entry, on) => run(() => setAttended(entry, on))} onRecord={record} />}
      <p className="climb-muted">Tick attendance here or on each session’s page. ★ = required to graduate (set on the session). <strong>!</strong> = a required session already held that the trainee missed. Graduated = every required session attended, or tick it yourself; then pick the oath taking and tick Taken once done. Balance = still unpaid on the batch’s Training records after verified payments and refunds.</p>
      <StageUpdates admin={account.role === 'admin'} rows={rows} year={year} />
      <InductionList by={account.uid} events={events} trainees={rows} year={year} onSaved={() => void reload()} />
    </div></section>
  );
}

// TCom's trainee tracker: the year's BMCM trainees, attendance per session, ready for oath taking, and when.
export default function TraineeTrackerPage() {
  const state = useAccount();
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  const events = useCalendarEvents(blocks?.flatMap((b) => (b.type === 'calendar' ? b.events : [])) ?? []); // + this year's training climbs
  const account = state.status === 'signedIn' ? state.account : null;
  const allowed = account && rightsFor({ role: account.role, groups: account.groups ?? [] }, 'calendar').submit;
  let body = <p role="status">Loading…</p>;
  if (state.status === 'signedOut' || state.status === 'unconfigured') body = <p>Sign in as TCom, ExeCom, BOT or an admin to see the trainees.</p>;
  else if (account && !allowed) body = <p>Only TCom, ExeCom, BOT and admins can see the trainee tracker.</p>;
  else if (account && blocks) return <><PageHero eyebrow="Training · TCom" title="Trainee tracker" intro="Each batch’s BMCM trainees: sessions attended, what’s missing, who graduated and who took the oath." image={HERO_IMAGE} /><main><Tracker account={account} events={events} /></main></>;
  return <><PageHero eyebrow="Training · TCom" title="Trainee tracker" intro="" image={HERO_IMAGE} /><main><section className="section"><div className="shell">{body}</div></section></main></>;
}
