// ExeCom closeout queue: one stage per report, counts for the tiles, and the stage + climb search filter.
import type { CloseoutReport } from './climbCloseout';

export type CloseoutStage = 'review' | 'corrections' | 'unfiled' | 'approved' | 'other';
export const STAGE_LABEL: Record<CloseoutStage, string> = {
  review: 'Awaiting review', corrections: 'Corrections requested', unfiled: 'Not filed', approved: 'Approved', other: 'Other',
};

export function closeoutStage(r: CloseoutReport): CloseoutStage {
  if (r.reviewStatus === 'changes_requested' || r.status === 'changes_requested') return 'corrections';
  if (r.status === 'missing' || r.status === 'draft') return 'unfiled';
  if (r.status === 'submitted' && r.reviewStatus === 'pending') return 'review';
  return r.reviewStatus === 'approved' ? 'approved' : 'other';
}

export function queueCounts(rows: CloseoutReport[], now = Date.now()) {
  const count = (s: CloseoutStage) => rows.filter((r) => closeoutStage(r) === s).length;
  return {
    review: count('review'), corrections: count('corrections'), unfiled: count('unfiled'), approved: count('approved'),
    overdue: rows.filter((r) => closeoutStage(r) === 'unfiled' && r.dueAt > 0 && r.dueAt < now).length,
    noOfficer: rows.filter((r) => r.officerAssignmentMissing).length,
  };
}

export const filterQueue = (rows: CloseoutReport[], stage: string, text: string) => {
  const q = text.trim().toLowerCase();
  return rows.filter((r) => (!stage || closeoutStage(r) === stage) && (!q || r.title.toLowerCase().includes(q)));
};
