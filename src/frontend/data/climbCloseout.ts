import type { Doc } from '../lib/firestoreRest';
import { isPublic } from './climbs';
import { csvRows } from '../lib/csv';
import { toDetails, type CloseoutDetails } from './closeoutTemplate';

export interface CloseoutFinancial {
  verifiedCollections: number;
  refunds: number;
  actualExpenses: number;
  mmsIncome: number;
  outstandingBalances: number;
  unverifiedPayments: number;
  unpricedRegistrations: number;
  surplus: number;
  shortfall: number;
  handoverAmount: number;
  handoverDate: string;
  recipient: string;
  feeLines: { label: string; expected: number; collected: number }[];
  expenseLines: { label: string; amount: number }[];
  participants: { name: string; amounts: number[] }[];
}

interface CloseoutContact { role: string; name: string; mobile: string; notes: string }

export interface CloseoutPlanSnapshot {
  title: string;
  dates: string;
  location: string;
  itinerary: { day: string; entries: { time: string; activity: string }[] }[];
}

export interface CloseoutReport {
  climbId: string;
  title: string;
  status: string;
  completedAt: number;
  submittedAt: number;
  dueAt: number;
  historical: boolean;
  officerAssignmentMissing: boolean;
  revision: number;
  submissionVersion: number;
  narrative: string;
  actualDates: string;
  actualLocation: string;
  actualItinerary: string;
  feedback: string;
  attendance: string[];
  attendanceConfirmed: boolean;
  details: CloseoutDetails;
  filedByName: string;
  contacts: CloseoutContact[];
  roster: { key: string; name: string }[];
  planSnapshot: CloseoutPlanSnapshot | null;
  financial: CloseoutFinancial | null;
  reviewStatus: string;
  reviewNote: string;
  reviewAt: number;
}

const str = (value: unknown) => typeof value === 'string' ? value : '';
const record = (value: unknown) => value && typeof value === 'object' ? value as Doc : {};
const millis = (value: unknown) => value && typeof value === 'object' && 'toMillis' in value
  ? (value as { toMillis: () => number }).toMillis()
  : 0;
const amount = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : 0;
const list = (value: unknown) => (Array.isArray(value) ? value : []).map(record);
const moneyLines = (raw: Doc) => ({
  feeLines: list(raw.feeLines).map((l) => ({ label: str(l.label), expected: amount(l.expected), collected: amount(l.collected) })),
  expenseLines: list(raw.expenseLines).map((l) => ({ label: str(l.label), amount: amount(l.amount) })),
  participants: list(raw.participants).map((p) => ({ name: str(p.name), amounts: (Array.isArray(p.amounts) ? p.amounts : []).map(amount) })),
});
const planSnapshot = (value: unknown): CloseoutPlanSnapshot | null => {
  if (!value || typeof value !== 'object') return null;
  const plan = record(value);
  return {
    title: str(plan.title),
    dates: str(plan.dates),
    location: str(plan.location),
    itinerary: (Array.isArray(plan.itinerary) ? plan.itinerary : []).map((rawDay) => {
      const day = record(rawDay);
      return {
        day: str(day.day),
        entries: (Array.isArray(day.entries) ? day.entries : []).map((rawEntry) => {
          const entry = record(rawEntry);
          return { time: str(entry.time), activity: str(entry.activity) };
        }),
      };
    }),
  };
};

export function toCloseoutReport(climbId: string, value: Doc): CloseoutReport {
  const postClimb = record(value.postClimb);
  const rawFinancial = record(value.financial);
  const hasFinancial = Object.keys(rawFinancial).length > 0;
  const review = record(value.review);
  return {
    climbId,
    title: str(value.title) || climbId,
    status: str(value.status) || 'missing',
    completedAt: millis(value.completedAt),
    submittedAt: millis(value.submittedAt),
    dueAt: millis(value.dueAt),
    historical: value.historical === true,
    officerAssignmentMissing: value.officerAssignmentMissing === true,
    revision: amount(value.revision),
    submissionVersion: amount(value.submissionVersion),
    narrative: str(postClimb.narrative),
    actualDates: str(postClimb.actualDates),
    actualLocation: str(postClimb.actualLocation),
    actualItinerary: str(postClimb.actualItinerary),
    feedback: str(postClimb.feedback),
    attendance: (Array.isArray(postClimb.attendance) ? postClimb.attendance : []).filter((person): person is string => typeof person === 'string'),
    attendanceConfirmed: postClimb.attendanceConfirmed === true,
    details: toDetails(postClimb.details),
    filedByName: str(postClimb.filedByName),
    contacts: list(postClimb.contacts).map((c) => ({ role: str(c.role), name: str(c.name), mobile: str(c.mobile), notes: str(c.notes) })),
    roster: list(postClimb.roster).map((r) => ({ key: str(r.key), name: str(r.name) })),
    planSnapshot: planSnapshot(value.planSnapshot),
    financial: hasFinancial ? {
      verifiedCollections: amount(rawFinancial.verifiedCollections),
      refunds: amount(rawFinancial.refunds),
      actualExpenses: amount(rawFinancial.actualExpenses),
      mmsIncome: amount(rawFinancial.mmsIncome),
      outstandingBalances: amount(rawFinancial.outstandingBalances),
      unverifiedPayments: amount(rawFinancial.unverifiedPayments),
      unpricedRegistrations: amount(rawFinancial.unpricedRegistrations),
      surplus: amount(rawFinancial.surplus),
      shortfall: amount(rawFinancial.shortfall),
      handoverAmount: amount(rawFinancial.handoverAmount),
      handoverDate: str(rawFinancial.handoverDate),
      recipient: str(rawFinancial.recipient),
      ...moneyLines(rawFinancial),
    } : null,
    reviewStatus: str(review.status),
    reviewNote: str(review.note),
    reviewAt: millis(review.reviewedAt),
  };
}

function manilaTimestamp(value: number) {
  return value ? new Date(value).toLocaleString('en-PH', { timeZone: 'Asia/Manila' }) : '';
}

function financialCsvCells(financial: CloseoutFinancial | null) {
  if (!financial) return Array(10).fill('');
  return [
    financial.verifiedCollections,
    financial.refunds,
    financial.actualExpenses,
    financial.mmsIncome,
    financial.outstandingBalances,
    financial.unverifiedPayments,
    financial.unpricedRegistrations,
    financial.surplus,
    financial.shortfall,
    financial.handoverAmount,
  ];
}

function closeoutCsvRow(report: CloseoutReport) {
  return [
    report.climbId, report.title, report.status, report.reviewStatus, manilaTimestamp(report.completedAt),
    manilaTimestamp(report.submittedAt), report.actualDates, report.actualLocation,
    report.attendanceConfirmed ? 'Yes' : 'No', report.attendanceConfirmed ? report.attendance.length : '',
    report.narrative, report.actualItinerary, report.feedback,
    ...financialCsvCells(report.financial),
  ];
}

export function closeoutsCsv(reports: CloseoutReport[]): string {
  const headers = [
    'Climb ID', 'Climb', 'Status', 'Review status', 'Completed', 'Filed', 'Actual dates', 'Actual location',
    'Attendance confirmed', 'Rostered attendees', 'Post-climb report', 'Actual itinerary', 'Feedback and lessons',
    'Verified collections', 'Refunds', 'Actual expenses', 'MMS income retained by MMS', 'Outstanding balances',
    'Payments under review', 'Unpriced registrations', 'Surplus', 'Shortfall', 'Handover amount',
  ];
  return csvRows([headers, ...reports.map(closeoutCsvRow)]);
}

export function historicalMissingCloseouts(climbs: { id: string; data: Doc }[], knownIds: Set<string>): CloseoutReport[] {
  return climbs.flatMap(({ id, data }) => {
    if (knownIds.has(id) || data.status !== 'completed' || data.type === 'training' ||
        !isPublic(data) || data.cancellationStatus === 'postponed') return [];
    return [toCloseoutReport(id, {
      title: str(data.title) || id,
      status: 'missing',
      historical: true,
    })];
  });
}

export function closeoutWarning(climbStatus: string, report: CloseoutReport | null, now = Date.now()): string | null {
  if (climbStatus !== 'completed') return null;
  if (needsCorrections(report)) return 'ExeCom requested corrections — resubmit the report.';
  if (!needsFiling(report)) return null;
  const overdue = isOverdue(report, now);
  if (overdue) return 'Overdue — post-climb and financial reports not submitted.';
  if (report?.status === 'draft') return 'Draft — not submitted.';
  return 'Post-climb report required — not submitted.';
}

function needsCorrections(report: CloseoutReport | null) {
  return report?.reviewStatus === 'changes_requested' || report?.status === 'changes_requested';
}

function needsFiling(report: CloseoutReport | null) {
  return !report || report.status === 'missing' || report.status === 'draft';
}

function isOverdue(report: CloseoutReport | null, now: number) {
  return Boolean(report?.dueAt && report.dueAt < now);
}
