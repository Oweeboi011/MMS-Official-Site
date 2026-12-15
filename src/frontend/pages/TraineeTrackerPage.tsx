import Avatar from '../components/Avatar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PageHero from '../components/PageHero';
import { rightsFor } from '../data/contentRights';
import { dateLabel } from '../data/entryBlocks';
import { eventId } from '../data/eventRsvp';
import { subpageContent } from '../data/subpages';
import { trainees, yearSessions, type Attendance, type TraineeRecord, type TraineeRow } from '../data/traineeTracker';
import type { CalendarEvent } from '../lib/monthGrid';
import type { Account } from '../services/auth';
import { loadAttendance, loadRecords, saveRecord, setAttended } from '../services/traineeTracker';
import { useAccount } from '../services/useAccount';
import { useCalendarEvents, useLiveBlocks } from '../services/useSiteData';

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

function Row({ row, sessions, oaths, busy, onTick, onRecord }: {
  row: TraineeRow; sessions: CalendarEvent[]; oaths: CalendarEvent[]; busy: boolean;
  onTick: (entry: string, on: boolean) => void; onRecord: (r: TraineeRecord) => void;
}) {
  const record = { key: row.key, ready: row.marked, oathEventId: row.oathEventId };
  return (
    <tr>
      <th scope="row"><Avatar uid={row.uid} name={row.name} photo={Boolean(row.uid)} /> {row.name}{!row.uid && <small className="climb-muted"> · no account</small>}</th>
      {sessions.map((s) => {
        const id = eventId(s);
        const entry = row.entries[id];
        return (
          <td key={id}>
            {entry
              ? <input type="checkbox" aria-label={`${row.name} attended ${s.title}`} checked={row.attended.includes(id)} disabled={busy} onChange={(e) => onTick(entry, e.target.checked)} />
              : <span aria-label="Not on this session">—</span>}
          </td>
        );
      })}
      <td>
        {row.ready ? <strong>Ready</strong> : <span title={row.missing.map((m) => m.title).join(', ')}>{row.missing.length} required left</span>}
        <label className="tracker-override"><input type="checkbox" checked={row.marked} disabled={busy || (row.ready && !row.overridden)} onChange={(e) => onRecord({ ...record, ready: e.target.checked })} /> Mark ready</label>
      </td>
      <td>
        <select aria-label={`Oath taking for ${row.name}`} value={row.oathEventId} disabled={busy || !row.ready} onChange={(e) => onRecord({ ...record, oathEventId: e.target.value })}>
          <option value="">Not scheduled</option>
          {oaths.map((o) => <option key={eventId(o)} value={eventId(o)}>{`${short(o)}, ${o.start.slice(0, 4)} · ${o.title}`}</option>)}
        </select>
      </td>
    </tr>
  );
}

function Tracker({ account, events }: { account: Account; events: CalendarEvent[] }) {
  const years = useMemo(() => [...new Set(yearSessions(events, '').map((e) => e.start.slice(0, 4)))].sort().reverse(), [events]);
  const [picked, setYear] = useState('');
  const year = picked || (years.find((y) => y <= new Date().getFullYear().toString()) ?? years[0] ?? ''); // events may arrive after mount
  const sessions = useMemo(() => yearSessions(events, year), [events, year]);
  const { data, error, setError, reload } = useTracker(sessions, year);
  const [busy, setBusy] = useState(false);
  const rows = data ? trainees(sessions, data.rows, data.records) : [];
  const run = (job: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    job().then(reload, () => setError('Could not save. Try again.')).finally(() => setBusy(false));
  };
  const record = (row: TraineeRow) => (r: TraineeRecord) => run(() => saveRecord(year, account.uid, { ...r, name: row.name }));
  const oaths = oathChoices(events, year);
  return (
    <section className="section page-section"><div className="shell">
      <label className="tracker-year">Batch year{' '}
        <select value={year} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</select>
      </label>
      <p className="climb-muted">Tick who attended each BMCM session (★ = required to graduate; set it on the session with <strong>Required to graduate</strong>). Ready = every required session attended, or <strong>Mark ready</strong>. Then pick their oath taking.</p>
      {data && <p role="status">{rows.length} trainees · {rows.filter((r) => r.ready).length} ready · {rows.filter((r) => r.oathEventId).length} scheduled for oath taking</p>}
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading…</p>}
      {data && rows.length === 0 && <p>No trainees on {year} sessions yet. Organizers add trainees on each session’s page.</p>}
      {rows.length > 0 && (
        <div className="table-wrap admin-table">
          <table className="data-table tracker">
            <thead><tr><th scope="col">Trainee</th>{sessions.map((s) => <th scope="col" key={eventId(s)} title={s.title}>{short(s)}{s.required ? ' ★' : ''}<br /><small>{s.title}</small></th>)}<th scope="col">Graduation</th><th scope="col">Oath taking</th></tr></thead>
            <tbody>{rows.map((r) => <Row key={r.key} row={r} sessions={sessions} oaths={oaths} busy={busy} onTick={(entry, on) => run(() => setAttended(entry, on))} onRecord={record(r)} />)}</tbody>
          </table>
        </div>
      )}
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
  else if (account && blocks) return <><PageHero eyebrow="Training · TCom" title="Trainee tracker" intro="This year’s BMCM trainees, the sessions they attended, and who is ready for oath taking." image={HERO_IMAGE} /><main><Tracker account={account} events={events} /></main></>;
  return <><PageHero eyebrow="Training · TCom" title="Trainee tracker" intro="" image={HERO_IMAGE} /><main><section className="section"><div className="shell">{body}</div></section></main></>;
}
