import type { CloseoutReport } from '../../src/frontend/data/climbCloseout';
import { closeoutStage, filterQueue, queueCounts } from '../../src/frontend/data/closeoutQueue';

const r = (climbId: string, status: string, reviewStatus = '', extra: Partial<CloseoutReport> = {}) =>
  ({ climbId, title: `Mt. ${climbId}`, status, reviewStatus, dueAt: 0, officerAssignmentMissing: false, ...extra }) as CloseoutReport;

describe('closeout queue', () => {
  const rows = [
    r('a', 'submitted', 'pending'),
    r('b', 'submitted', 'changes_requested'),
    r('c', 'missing', '', { dueAt: 1, officerAssignmentMissing: true }),
    r('d', 'draft', '', { dueAt: 9e15 }),
    r('e', 'submitted', 'approved'),
  ];

  it('puts each report in one stage', () => {
    expect(rows.map(closeoutStage)).toEqual(['review', 'corrections', 'unfiled', 'unfiled', 'approved']);
  });

  it('counts stages, overdue unfiled reports and missing officer links', () => {
    expect(queueCounts(rows, 100)).toEqual({ review: 1, corrections: 1, unfiled: 2, approved: 1, overdue: 1, noOfficer: 1 });
  });

  it('filters by stage and climb title', () => {
    expect(filterQueue(rows, 'unfiled', '').map((x) => x.climbId)).toEqual(['c', 'd']);
    expect(filterQueue(rows, '', 'mt. e').map((x) => x.climbId)).toEqual(['e']);
  });
});
