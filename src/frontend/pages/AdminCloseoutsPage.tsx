import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminGate } from '../components/admin/RegistrationTable';
import PageHero from '../components/PageHero';
import { closeoutsCsv, type CloseoutReport } from '../data/climbCloseout';
import { STAGE_LABEL, closeoutStage, filterQueue, queueCounts } from '../data/closeoutQueue';
import AdminStats from '../components/admin/AdminStats';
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
  const body = (
    <>
      <p>Status: {STAGE_LABEL[closeoutStage(report)]} ({report.status}{report.reviewStatus ? ` · review ${report.reviewStatus}` : ''})</p>
      {report.historical && <p role="status">Historical completed climb: this follow-up is manual; no historical alert is sent automatically.</p>}
      {report.officerAssignmentMissing && <p role="alert">Admin follow-up required: check officer account links and filing access.</p>}
      <p><Link to={`/admin/climbs/${report.climbId}`}>Open climb detail</Link> · <Link to={`/admin/closeouts/${report.climbId}/print`}>Printable report</Link></p>
      <ReportDetails report={report} />
      <FinancialDetails report={report} />
      {awaitingReview && <ReviewActions report={report} note={note} setNote={setNote} busy={busy} needsHandover={needsHandover} confirmHandover={confirmHandover} setConfirmHandover={setConfirmHandover} onDecision={decision} />}
    </>
  );
  // Approved reports fold away so the ones needing action stay on top.
  if (closeoutStage(report) === 'approved') return <details className="panel"><summary><strong>{report.title}</strong> · Approved</summary>{body}</details>;
  return <article className="panel"><h2>{report.title}</h2>{body}</article>;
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

function QueueFilters({ stage, setStage, text, setText }: { stage: string; setStage: (v: string) => void; text: string; setText: (v: string) => void }) {
  return (
    <div className="admin-filterbar">
      <div className="editor-field filter-wide"><label htmlFor="closeout-search">Search climb</label><input id="closeout-search" type="search" value={text} onChange={(e) => setText(e.target.value)} /></div>
      <div className="editor-field">
        <label htmlFor="closeout-stage">Show</label>
        <select id="closeout-stage" value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">All reports</option>
          {Object.entries(STAGE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
    </div>
  );
}

function Queue() {
  const load = useCallback(() => loadCloseouts(), []);
  const { rows, message, busy, run } = useAdminList(load);
  const [stage, setStage] = useState('');
  const [text, setText] = useState('');
  if (!rows) return <p role="status">{message || 'Loading post-climb reports…'}</p>;
  if (!rows.length) return <p>No post-climb reports yet.</p>;
  const priority = [...rows].sort((a, b) =>
    Number(b.officerAssignmentMissing) - Number(a.officerAssignmentMissing) ||
    Number(b.status === 'missing' || b.status === 'draft') - Number(a.status === 'missing' || a.status === 'draft') ||
    b.completedAt - a.completedAt,
  );
  const c = queueCounts(rows);
  const shown = filterQueue(priority, stage, text);
  return (
    <>
      <AdminStats items={[['Awaiting review', String(c.review), c.review > 0], ['Corrections requested', String(c.corrections), c.corrections > 0], ['Not filed', String(c.unfiled), c.unfiled > 0], ['Overdue', String(c.overdue), c.overdue > 0], ['No officer link', String(c.noOfficer), c.noOfficer > 0], ['Approved', String(c.approved)]]} />
      <QueueFilters stage={stage} setStage={setStage} text={text} setText={setText} />
      <div className="editor-actions">
        <button type="button" className="btn" onClick={() => downloadCsv('Post-climb_reports', closeoutsCsv(priority))}>Download post-climb report summary CSV</button>
      </div>
      <p className="climb-muted">Private internal summary. Excludes participant contact details, receipt links and roster identifiers.</p>
      {message && <p role={message.startsWith('Not saved') || message.startsWith('Couldn’t load') ? 'alert' : 'status'}>{message}</p>}
      <p className="climb-muted">Showing {shown.length} of {rows.length} reports.</p>
      {shown.map((report) => <ReviewCard key={`${report.climbId}:${report.submissionVersion}`} report={report} run={run} busy={busy} />)}
    </>
  );
}

export default function AdminCloseoutsPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin · ExeCom" title="Post-climb reports" intro="Review filed post-climb and financial reports; follow up on overdue reports and missing officer links." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate allow={(account) => account.role === 'admin' || (account.groups ?? []).includes('execom')}>
          {() => <Queue />}
        </AdminGate>
      </div></section></main>
    </>
  );
}
