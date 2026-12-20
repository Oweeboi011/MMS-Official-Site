import { NO_AUDIT_FILTER, filterAudit } from '../../src/frontend/data/auditFilter';

const row = (targetId: string) => ({ actorName: 'a@x.com', action: 'role changed', targetType: 'user', targetId, createdAt: Date.UTC(2026, 11, 1) });

describe('audit filter', () => {
  it('narrows to one account when opened from its detail', () => {
    const rows = [row('u1'), row('u2')];
    expect(filterAudit(rows, { ...NO_AUDIT_FILTER, target: 'u2' }).map((r) => r.targetId)).toEqual(['u2']);
    expect(filterAudit(rows, NO_AUDIT_FILTER)).toHaveLength(2);
  });
});
