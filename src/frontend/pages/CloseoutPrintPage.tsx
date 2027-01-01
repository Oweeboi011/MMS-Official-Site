import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdminGate } from '../components/admin/RegistrationTable';
import { CloseoutTotals } from '../components/admin/CloseoutForm';
import { useAdminList } from '../components/admin/useAdminList';
import type { CloseoutReport } from '../data/climbCloseout';
import type { ClimbDetail } from '../data/climbDetail';
import { attendanceSheet, feedbackTables, statementTotals, trailLine } from '../data/closeoutPrint';
import { autoCloseout } from '../data/closeoutAuto';
import { climbRegistrations } from '../services/adminRegistrations';
import { loadExpenses } from '../services/expenses';
import { loadCloseout } from '../services/climbCloseouts';
import { loadContacts } from '../services/climbContacts';
import { useClimb } from '../services/useClimb';
import { peso } from '../lib/peso';

type Row = (string | number)[];

function Table({ caption, head, rows, empty = 'None recorded.' }: { caption: string; head: string[]; rows: Row[]; empty?: string }) {
  return (
    <>
      <h2 className="finance-heading">{caption}</h2>
      {rows.length ? (
        <div className="admin-table">
          <table>
            <caption className="sr-only">{caption}</caption>
            <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : <p className="climb-muted">{empty}</p>}
    </>
  );
}

function Header({ r }: { r: CloseoutReport }) {
  const d = r.details;
  const filed = r.submittedAt ? new Date(r.submittedAt).toLocaleDateString('en-PH', { timeZone: 'Asia/Manila' }) : 'Not yet submitted';
  return (
    <>
      <p className="climb-muted">Metropolitan Mountaineering Society · www.metropolitanms.org</p>
      <h1>Post Climb Report: {r.title}</h1>
      <dl>
        <dt>Destination</dt><dd>{r.actualLocation || '—'}</dd>
        <dt>Date of activity</dt><dd>{r.actualDates || '—'}</dd>
        <dt>Classification / category</dt><dd>{[d.classification, d.category].filter(Boolean).join(' · ') || '—'}</dd>
        <dt>Report filed by</dt><dd>{r.filedByName || '—'} · {filed}</dd>
        <dt>Trail</dt><dd>{[d.trailName, trailLine(d)].filter(Boolean).join(' · ') || '—'}</dd>
      </dl>
    </>
  );
}

function ClimbReport({ r }: { r: CloseoutReport }) {
  const d = r.details;
  const fb = feedbackTables(d.people);
  return (
    <>
      <Table caption="Climb officials" head={['Role', 'Name']} rows={d.officials.map((o) => [o.role, o.name])} />
      <Table caption="Pertinent contacts" head={['Role', 'Name', 'Contact number', 'Notes']} rows={r.contacts.map((c) => [c.role, c.name, c.mobile, c.notes])} />
      <h2 className="finance-heading">Report</h2>
      <p>{r.narrative || '—'}</p>
      <Table caption="Attendance sheet" head={['#', 'Name', 'Pre-climb', 'Climb proper']} rows={attendanceSheet(r).map((a) => [a.n, a.name, a.preClimb ? 'P' : '', a.proper ? 'P' : ''])} />
      <Table caption="Actual itinerary" head={['Day', 'Time', 'Activity', 'MASL']} rows={d.itinerary.map((i) => [i.day, i.time, i.activity, i.masl])} empty={r.actualItinerary || 'None recorded.'} />
      {d.itinerary.length > 0 && r.actualItinerary && <p>{r.actualItinerary}</p>}
      <h2 className="finance-heading">Feedback</h2>
      <dl><dt>Positive points</dt><dd>{d.positivePoints || '—'}</dd><dt>Negative points</dt><dd>{d.negativePoints || '—'}</dd><dt>Lessons</dt><dd>{r.feedback || '—'}</dd></dl>
      <Table caption="Guests, trainees and make-ups" head={['Name', 'Type', 'Positive', 'Negative']} rows={fb.others.map((p) => [p.name, p.type, p.positive, p.negative])} />
      <Table caption="Members" head={['Name', 'Positive', 'Negative']} rows={fb.members.map((p) => [p.name, p.positive, p.negative])} />
      <h2 className="finance-heading">Photos</h2>
      <p>{d.stravaLink ? <a href={d.stravaLink} rel="noreferrer" target="_blank">Strava / Garmin</a> : 'No Strava link.'} · {d.photosLink ? <a href={d.photosLink} rel="noreferrer" target="_blank">Photo album</a> : 'No photo album.'}</p>
    </>
  );
}

function Statement({ r }: { r: CloseoutReport }) {
  const f = r.financial;
  const t = statementTotals(r);
  if (!f || !t) return <p className="climb-muted">No financial statement yet: save a draft to calculate it.</p>;
  const labels = f.feeLines.map((l) => l.label);
  return (
    <>
      <Table caption="Financial statement" head={['Name', ...labels]} rows={[...f.participants.map((p) => [p.name, ...p.amounts.map(peso)]), ['Total', ...t.columns.map(peso)]]} />
      <Table caption="Collected per fee" head={['Fee', 'Expected', 'Collected']} rows={f.feeLines.map((l) => [l.label, peso(l.expected), peso(l.collected)])} />
      <Table caption="Actual expenses" head={['Expense', 'Amount']} rows={[...f.expenseLines.map((e) => [e.label, peso(e.amount)]), ['Total', peso(t.expenses)]]} />
      <CloseoutTotals financial={f} />
      {f.handoverAmount > 0 && <p>Remitted to MMS (ExeCom): {peso(f.handoverAmount)}{f.handoverDate && ` on ${f.handoverDate}`}{f.recipient && `, received by ${f.recipient}`}.</p>}
    </>
  );
}

// No filed report yet: build one from the climb, roster, contacts, payments and expenses already on the site.
async function reportOrDraft(climbId: string, climb: ClimbDetail | null) {
  const saved = await loadCloseout(climbId);
  if (saved) return saved;
  const [regs, contacts, expenses] = await Promise.all([climbRegistrations(climbId), loadContacts(climbId), loadExpenses(climbId)]);
  return autoCloseout({ climbId, climb, regs, contacts: contacts.rows, expenses });
}

function Report({ climbId, climb }: { climbId: string; climb: ClimbDetail | null }) {
  const load = useCallback(async () => [await reportOrDraft(climbId, climb)], [climbId, climb]);
  const { rows, message } = useAdminList(load);
  if (!rows) return <p role="status">{message || 'Loading…'}</p>;
  const r = rows[0];
  const draft = r.status === 'auto';
  return (
    <>
      <p className="no-print"><button type="button" className="btn btn-primary" onClick={() => window.print()}>Print or save as PDF</button> <Link to={`/admin/climbs/${climbId}`}>Back to the climb</Link></p>
      {draft && <p className="climb-notice" role="note">Automatic draft from the site’s records (plan, officers, contacts, confirmed roster, verified payments, expenses). Not filed or reviewed: officers add attendance, feedback, photos and the handover in the climb’s post-climb report, then file it.</p>}
      <Header r={r} />
      <ClimbReport r={r} />
      <Statement r={r} />
      {!draft && <p className="climb-muted">Filed online by a signed-in officer: no signature needed; the filer attests the report is accurate.</p>}
    </>
  );
}

function ClimbReportLoader({ climbId }: { climbId: string }) {
  const climb = useClimb(climbId);
  if (climb === undefined) return <p role="status">Loading…</p>;
  return <Report climbId={climbId} climb={climb} />;
}

// The filed report (or an automatic draft) in the layout of the MMS Post Climb Report spreadsheet, for printing or the archive.
export default function CloseoutPrintPage() {
  const { climbId = '' } = useParams();
  return (
    <main className="section page-section finance-page"><div className="shell">
      <AdminGate allow={(a) => a.role === 'admin' || a.role === 'contributor' || (a.groups ?? []).includes('execom')}>{() => <ClimbReportLoader climbId={climbId} />}</AdminGate>
    </div></main>
  );
}
