import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { readDraft, writeDraft } from '../../lib/draftMemory';
import type { AdminReg } from '../../data/adminRegistrations';
import { closeoutWarning, type CloseoutPlanSnapshot, type CloseoutReport } from '../../data/climbCloseout';
import { loadCloseout, saveCloseout } from '../../services/climbCloseouts';
import { EMPTY_DETAILS, detailsDraft, detailsInput, itineraryText } from '../../data/closeoutTemplate';
import { useAdminList } from './useAdminList';
import GearStillOut from './GearStillOut';
import { CloseoutForm, CloseoutTotals, type CloseoutDraft } from './CloseoutForm';
import { autoCloseout, fillBlanks } from '../../data/closeoutAuto';
import type { ClimbDetail } from '../../data/climbDetail';
import { useClimb } from '../../services/useClimb';

function CloseoutAlerts({ report, warning }: { report: CloseoutReport | null; warning: string | null }) {
  return (
    <>
      {warning && <p role="alert">{warning} <a href="#closeout-report-form">{report?.status === 'draft' ? 'Continue report' : 'Start report'}</a></p>}
      {report?.officerAssignmentMissing && <p role="alert">Admin follow-up required: check officer account links and filing access.</p>}
      {report?.reviewStatus === 'changes_requested' && report.reviewNote && <p role="alert">ExeCom requested: {report.reviewNote}</p>}
    </>
  );
}

function CloseoutMessage({ message }: { message: string }) {
  if (!message) return null;
  const isError = message.startsWith('Not saved') || message.startsWith('Couldn’t load');
  return <p role={isError ? 'alert' : 'status'}>{message}</p>;
}

function FinancialSummary({ financial }: { financial: CloseoutReport['financial'] }) {
  if (!financial) return null;
  const needsFollowUp = financial.outstandingBalances > 0 ||
    financial.unverifiedPayments > 0 || financial.unpricedRegistrations > 0;
  return (
    <>
      <CloseoutTotals financial={financial} />
      {needsFollowUp && <p role="alert">Outstanding balances, payments under review and unpriced registrations remain unresolved; none are included as verified collections.</p>}
    </>
  );
}

function ReportEditor({ locked, climbId, report, value, regs, plan, busy, onChange, onSave }: {
  locked: boolean;
  climbId: string;
  report: CloseoutReport | null;
  value: CloseoutDraft;
  regs: AdminReg[];
  plan: CloseoutPlanSnapshot | null;
  busy: boolean;
  onChange: (value: CloseoutDraft) => void;
  onSave: (status: 'draft' | 'submitted') => void;
}) {
  if (locked) return <p>This report is with ExeCom for review. Further edits require a correction request.</p>;
  const financial = report ? report.financial : null;
  const needsHandover = financial ? financial.handoverAmount > 0 : false;
  return <CloseoutForm climbId={climbId} value={value} regs={regs} plan={plan} busy={busy} needsHandover={needsHandover} financialReady={Boolean(financial)} onChange={onChange} onSave={onSave} />;
}

function ReportBody({ climbId, report, value, regs, people, plan, busy, message, onChange, onSave }: {
  climbId: string;
  report: CloseoutReport | null;
  value: CloseoutDraft;
  regs: AdminReg[];
  people: string[];
  plan: CloseoutPlanSnapshot | null;
  busy: boolean;
  message: string;
  onChange: (value: CloseoutDraft) => void;
  onSave: (status: 'draft' | 'submitted') => void;
}) {
  const warning = closeoutWarning('completed', report);
  const locked = report?.status === 'submitted' && report.reviewStatus !== 'changes_requested';
  return (
    <>
      <CloseoutAlerts report={report} warning={warning} />
      <FinancialSummary financial={report?.financial ?? null} />
      {!locked && <GearStillOut people={people} />}
      <ReportEditor locked={locked} climbId={climbId} report={report} value={value} regs={regs} plan={plan} busy={busy} onChange={onChange} onSave={onSave} />
      <p className="climb-muted">Filing is separate from ExeCom review. The handover calculation subtracts refunds, saved expenses, and MMS income from verified receipts; partial payments are allocated proportionally across fee lines.</p>
      <CloseoutMessage message={message} />
    </>
  );
}

interface PanelProps { climbId: string; climbStatus: string; training: boolean; postponed: boolean; regs: AdminReg[] }

export default function CloseoutPanel(props: PanelProps) {
  const climb = useClimb(props.climbId);
  if (awaitingCompletion(props.climbStatus, props.training, props.postponed, climb)) return <p className="dupe-tag" role="note">This climb’s dates have passed. The site marks it Completed at 9 a.m. the next day; set it now (or Cancelled) to start the post-climb report sooner.</p>;
  if (!shouldShowCloseout(props.climbStatus, props.training, props.postponed)) return null;
  return <OpenClimbCloseout {...props} climb={climb} />;
}

function OpenClimbCloseout({ climbId, climbStatus, training, postponed, regs, climb }: PanelProps & { climb: ClimbDetail | null | undefined }) {
  const load = useCallback(() => loadCloseoutRows(climbId, climbStatus, training, postponed), [climbId, climbStatus, training, postponed]);
  const { rows, message, busy, run } = useAdminList(load);
  const report = rows?.[0] ?? null;
  const memoryKey = `closeout:${climbId}`;
  const [edited, setEdited] = useState<{ draft: CloseoutDraft; revision: number } | null>(() => readDraft(memoryKey));
  useEffect(() => writeDraft(memoryKey, edited), [memoryKey, edited]);
  const pending = useRef<{ id: string; payload: string } | null>(null);

  const revision = report?.revision ?? 0;
  const value = draftValue(edited?.draft ?? null, startFrom(report, autoStart(climbId, rows !== null, climb, regs), regs));
  const save = (status: 'draft' | 'submitted') => void run(async () => {
    const payload = { climbId, status, expectedRevision: edited?.revision ?? revision, ...value, actualItinerary: value.actualItinerary.trim() || itineraryText(value.details), details: detailsInput(value.details) };
    const serialized = JSON.stringify(payload);
    const request = pending.current?.payload === serialized ? pending.current : { id: crypto.randomUUID(), payload: serialized };
    pending.current = request;
    await saveCloseout({ ...payload, requestId: request.id });
    pending.current = null;
    setEdited(null);
  });
  const change = (draft: CloseoutDraft) => setEdited((previous) => ({ draft, revision: previous?.revision ?? revision }));
  const discard = staleEdit(edited, revision) ? () => { pending.current = null; setEdited(null); } : undefined;
  return <CloseoutPanelContent climbId={climbId} regs={regs} people={climbPeople(regs, climb)} rows={rows} message={message} busy={busy} report={report} value={value} plan={report?.planSnapshot ?? null} onChange={change} onSave={save} onDiscard={discard} />;
}

// Accounts of the confirmed climbers and the climb's officers; none until the climb has loaded.
function climbPeople(regs: AdminReg[], climb: ClimbDetail | null | undefined): string[] {
  if (climb === undefined) return [];
  const climbers = regs.filter((r) => r.status === 'confirmed').map((r) => String(r.raw.userId ?? ''));
  return [...new Set([...climbers, ...(climb?.officers ?? []).map((o) => o.uid)].filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

const staleEdit = (edited: { revision: number } | null, revision: number) => Boolean(edited && edited.revision !== revision);

// Nothing saved yet: start from what the site already knows (plan, officers, confirmed roster).
function autoStart(climbId: string, loaded: boolean, climb: ClimbDetail | null | undefined, regs: AdminReg[]) {
  return loaded && climb !== undefined ? autoCloseout({ climbId, climb, regs, contacts: [], expenses: [] }) : null;
}

const startFrom = (report: CloseoutReport | null, auto: CloseoutReport | null, regs: AdminReg[]) => (report && auto ? fillBlanks(report, auto, regs) : report ?? auto);

function awaitingCompletion(climbStatus: string, training: boolean, postponed: boolean, climb: ClimbDetail | null | undefined) {
  return Boolean(climb?.over) && !training && !postponed && !['completed', 'cancelled'].includes(climbStatus);
}

function shouldShowCloseout(climbStatus: string, training: boolean, postponed: boolean) {
  return climbStatus === 'completed' && !training && !postponed;
}

async function loadCloseoutRows(climbId: string, climbStatus: string, training: boolean, postponed: boolean) {
  if (!shouldShowCloseout(climbStatus, training, postponed)) return [];
  const report = await loadCloseout(climbId);
  return report ? [report] : [];
}

function draftValue(edited: CloseoutDraft | null, report: CloseoutReport | null): CloseoutDraft {
  if (edited) return edited;
  if (!report) return EMPTY_DRAFT;
  return {
    narrative: report.narrative,
    actualDates: report.actualDates,
    actualLocation: report.actualLocation,
    actualItinerary: report.actualItinerary,
    feedback: report.feedback,
    attendance: report.attendance,
    attendanceConfirmed: report.attendanceConfirmed,
    details: detailsDraft(report.details),
    handoverDate: report.financial ? report.financial.handoverDate : '',
    recipient: report.financial ? report.financial.recipient : '',
  };
}

const EMPTY_DRAFT: CloseoutDraft = {
  narrative: '',
  actualDates: '',
  actualLocation: '',
  actualItinerary: '',
  feedback: '',
  attendance: [],
  attendanceConfirmed: false,
  details: EMPTY_DETAILS,
  handoverDate: '',
  recipient: '',
};

function CloseoutPanelContent({ climbId, regs, people, rows, message, busy, report, value, plan, onChange, onSave, onDiscard }: {
  climbId: string;
  regs: AdminReg[];
  people: string[];
  rows: CloseoutReport[] | null;
  message: string;
  busy: boolean;
  report: CloseoutReport | null;
  value: CloseoutDraft;
  plan: CloseoutPlanSnapshot | null;
  onChange: (value: CloseoutDraft) => void;
  onSave: (status: 'draft' | 'submitted') => void;
  onDiscard?: () => void;
}) {
  return (
    <section className="panel" aria-labelledby="closeout-heading">
      <h2 id="closeout-heading">Post-climb report</h2>
      {rows === null
        ? <p role="status">{message || 'Loading post-climb report…'}</p>
        : <ReportBody climbId={climbId} report={report} value={value} regs={regs} people={people} plan={plan} busy={busy} message={message} onChange={onChange} onSave={onSave} />}
      {onDiscard && <button type="button" className="btn" disabled={busy} onClick={onDiscard}>Discard my edits and load saved report</button>}
      <p><Link to="/admin/closeouts">All post-climb reports and reviews</Link> · <Link to={`/admin/closeouts/${climbId}/print`}>{report ? 'Printable report' : 'Post-climb report (automatic draft)'}</Link></p>
      {regs.length === 0 && <p className="climb-muted">No registrations were loaded for this climb.</p>}
    </section>
  );
}
