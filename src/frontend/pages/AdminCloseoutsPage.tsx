import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminGate } from '../components/admin/RegistrationTable';
import PageHero from '../components/PageHero';
import { closeoutsCsv, type CloseoutReport } from '../data/climbCloseout';
import { downloadCsv } from '../lib/download';
import { peso } from '../lib/peso';
import { loadCloseouts, reviewCloseout } from '../services/climbCloseouts';
import { useAdminList } from '../components/admin/useAdminList';

function ReportDetails({ report }: { report: CloseoutReport }) {
  return (
    <>
      {report.narrative && <p>{report.narrative}</p>}
      <p>Actual dates: {report.actualDates || 'Not recorded'} · Actual location: {report.actualLocation || 'Not recorded'}</p>
      {report.actualItinerary && <p><strong>Actual itinerary:</strong> {report.actualItinerary}</p>}
      {report.feedback && <p><strong>Feedback and lessons:</strong> {report.feedback}</p>}
      {report.attendanceConfirmed && <p>{report.attendance.length} rostered people marked present.</p>}
    </>
  );
}

function FinancialDetails({ report }: { report: CloseoutReport }) {
  const financial = report.financial;
  if (!financial) return null;
  const unresolved = financial.outstandingBalances > 0 ||
    financial.unverifiedPayments > 0 || financial.unpricedRegistrations > 0;
  return (
    <>
      <dl>
        <dt>Verified collections</dt><dd>{peso(financial.verifiedCollections)}</dd>
        <dt>Refunds</dt><dd>{peso(financial.refunds)}</dd>
        <dt>Actual expenses</dt><dd>{peso(financial.actualExpenses)}</dd>
        <dt>Outstanding balances</dt><dd>{peso(financial.outstandingBalances)}</dd>
        <dt>Payments under review</dt><dd>{peso(financial.unverifiedPayments)}</dd>
        <dt>Registrations without a usable fee schedule</dt><dd>{financial.unpricedRegistrations}</dd>
        <dt>Surplus / shortfall</dt><dd>{financial.shortfall > 0 ? `Shortfall ${peso(financial.shortfall)}` : `Surplus ${peso(financial.surplus)}`}</dd>
        <dt>Handover</dt><dd>{peso(financial.handoverAmount)}{financial.handoverDate ? ` · ${financial.handoverDate} · ${financial.recipient}` : ''}</dd>
      </dl>
      {unresolved && <p role="alert">Outstanding balances, unverified payments and unpriced registrations remain separate from verified collections.</p>}
    </>
  );
}

function ReviewCard({ report, run, busy }: {
  report: CloseoutReport;
  run: (action: () => Promise<void>) => Promise<boolean>;
  busy: boolean;
}) {
  const [note, setNote] = useState('');
  const [confirmHandover, setConfirmHandover] = useState(false);
  const awaitingReview = report.status === 'submitted' && report.reviewStatus === 'pending';
  const needsHandover = report.financial ? report.financial.handoverAmount > 0 : false;
  const decision = (outcome: 'approved' | 'changes_requested') => void run(async () => {
    await reviewCloseout({ climbId: report.climbId, submissionVersion: report.submissionVersion, outcome, note, confirmHandover });
    setNote('');
    setConfirmHandover(false);
  });
  return (
    <article className="panel">
      <h2>{report.title}</h2>
      <p>Status: {report.status}{report.reviewStatus ? ` · review ${report.reviewStatus}` : ''}</p>
      {report.historical && <p role="status">Historical completed climb: this follow-up is manual; no historical alert is sent automatically.</p>}
      {report.officerAssignmentMissing && <p role="alert">Admin follow-up required: check officer account links and filing access.</p>}
      <p><Link to={`/admin/climbs/${report.climbId}`}>Open climb detail</Link> · <Link to={`/admin/closeouts/${report.climbId}/print`}>Printable report</Link></p>
      <ReportDetails report={report} />
      <FinancialDetails report={report} />
      {awaitingReview && <ReviewActions report={report} note={note} setNote={setNote} busy={busy} needsHandover={needsHandover} confirmHandover={confirmHandover} setConfirmHandover={setConfirmHandover} onDecision={decision} />}
    </article>
  );
}

function ReviewActions({ report, note, setNote, busy, needsHandover, confirmHandover, setConfirmHandover, onDecision }: {
  report: CloseoutReport;
  note: string;
  setNote: (value: string) => void;
  busy: boolean;
  needsHandover: boolean;
  confirmHandover: boolean;
  setConfirmHandover: (value: boolean) => void;
  onDecision: (outcome: 'approved' | 'changes_requested') => void;
}) {
  return (
    <>
      <label htmlFor={`closeout-review-note-${report.climbId}`}>Review note</label>
      <textarea id={`closeout-review-note-${report.climbId}`} maxLength={1000} rows={3} value={note} disabled={busy} onChange={(event) => setNote(event.target.value)} />
      {needsHandover && (
        <label>
          <input type="checkbox" checked={confirmHandover} disabled={busy} onChange={(event) => setConfirmHandover(event.target.checked)} />
          I confirm ExeCom received the recorded handover.
        </label>
      )}
      <div className="editor-actions">
        <button type="button" className="btn" disabled={busy || !note.trim()} onClick={() => onDecision('changes_requested')}>Request corrections</button>
        <button type="button" className="btn btn-primary" disabled={busy || (needsHandover && !confirmHandover)} onClick={() => onDecision('approved')}>Approve report</button>
      </div>
    </>
  );
}

function Queue() {
  const load = useCallback(() => loadCloseouts(), []);
  const { rows, message, busy, run } = useAdminList(load);
  if (!rows) return <p role="status">{message || 'Loading closeouts…'}</p>;
  if (!rows.length) return <p>No completed Open Climb closeouts yet.</p>;
  const priority = [...rows].sort((a, b) =>
    Number(b.officerAssignmentMissing) - Number(a.officerAssignmentMissing) ||
    Number(b.status === 'missing' || b.status === 'draft') - Number(a.status === 'missing' || a.status === 'draft') ||
    b.completedAt - a.completedAt,
  );
  return (
    <>
      <div className="editor-actions">
        <button type="button" className="btn" onClick={() => downloadCsv('Open_Climb_closeouts', closeoutsCsv(priority))}>Download closeout summary CSV</button>
      </div>
      <p className="climb-muted">Private internal summary. Excludes participant contact details, receipt links and roster identifiers.</p>
      {message && <p role={message.startsWith('Not saved') || message.startsWith('Couldn’t load') ? 'alert' : 'status'}>{message}</p>}
      {priority.map((report) => <ReviewCard key={`${report.climbId}:${report.submissionVersion}`} report={report} run={run} busy={busy} />)}
    </>
  );
}

export default function AdminCloseoutsPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin · ExeCom" title="Open Climb closeouts" intro="Review filed post-climb and financial reports; follow up on overdue reports and missing officer links." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate allow={(account) => account.role === 'admin' || (account.groups ?? []).includes('execom')}>
          {() => <Queue />}
        </AdminGate>
      </div></section></main>
    </>
  );
}
