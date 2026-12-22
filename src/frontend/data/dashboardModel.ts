import type { AdminReg } from './adminRegistrations';
import type { ScheduleClimb } from './climbs';

// The admin Open Climbs dashboard (old app Dashboard): every climb grouped by status with registration counts, headline
// totals, and the newest registrations. Pure data; the service fills it from Firestore counts.
export interface DashboardRow {
  climb: ScheduleClimb & { id: string };
  status: string;
  confirmed: number;
  pending: number;
  waitlisted: number;
  unpaid: number;
  toReview: number;
  fee: string; // member total, e.g. "₱3,590" or "TBA"
}

interface DashboardTotals { climbs: number; registrations: number; toReview: number; unpaid: number; pending: number }
export interface DashboardData { rows: DashboardRow[]; totals: DashboardTotals; recent: AdminReg[] }

const STATUS_ORDER = ['open', 'draft', 'closed', 'completed', 'cancelled'] as const;
const LABEL: Record<string, string> = { open: 'Open', planned: 'Planned', draft: 'Drafts', closed: 'Closed', completed: 'Completed', cancelled: 'Cancelled' };
export const PAST_GROUPS = ['completed', 'cancelled'];

// Non-empty groups in the old app's order; a status it doesn't know comes last under its own name.
export function groupByStatus(rows: DashboardRow[]): { status: string; label: string; rows: DashboardRow[] }[] {
  const known = STATUS_ORDER.map((status) => ({ status: status as string, label: LABEL[status], rows: rows.filter((r) => r.status === status) }));
  const others = [...new Set(rows.map((r) => r.status))].filter((s) => !(STATUS_ORDER as readonly string[]).includes(s));
  return [...known, ...others.map((status) => ({ status, label: status || 'No status', rows: rows.filter((r) => r.status === status) }))].filter((g) => g.rows.length > 0);
}

// Climb search on the dashboard: title, location or type.
export const searchRows = (rows: DashboardRow[], text: string) => {
  const q = text.trim().toLowerCase();
  return q ? rows.filter((r) => [r.climb.title, r.climb.location, r.climb.type].some((v) => (v ?? '').toLowerCase().includes(q))) : rows;
};

export const waitlistedTotal = (rows: DashboardRow[]) => rows.reduce((t, r) => t + r.waitlisted, 0);

// Dates have passed but nobody set Completed (or Cancelled): closeout reminders and the post-climb report wait on it.
export const pastNotCompleted = (rows: DashboardRow[]) => rows.filter((r) => r.climb.over && !r.climb.postponed && !PAST_GROUPS.includes(r.status));

// "Needs you": only what an admin must act on, most urgent first; empty means all clear.
export interface NeedsItem { label: string; count: number; to: string }
export function needsYou(totals: DashboardTotals, stale: DashboardRow[], openInquiries: number | null): NeedsItem[] {
  const items: NeedsItem[] = [
    { label: 'payment receipts to check', count: totals.toReview, to: '/admin/registrations?payment=submitted' },
    { label: 'registrations to confirm', count: totals.pending, to: '/admin/registrations?status=pending' },
    { label: 'past climbs to mark Completed', count: stale.length, to: stale.length === 1 ? `/admin/climbs/${stale[0].climb.id}` : '/admin#past-due' },
    { label: 'membership inquiries without a follow-up', count: openInquiries ?? 0, to: '/admin/site-content?tab=inquiries' },
  ];
  return items.filter((i) => i.count > 0);
}
