import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const logAudit = vi.fn(async () => undefined);
vi.mock('../../src/frontend/services/auditLog', () => ({ logAudit }));
vi.mock('../../src/frontend/services/memberDetails', () => ({
  myDetails: async () => ({ fullName: 'Ana Cruz', nickname: '', mobile: '0917', dateOfBirth: '1990-01-01', address: '', experienceLevel: 'intermediate', medicalConditions: 'Asthma', ecName: 'Ben Cruz', ecMobile: '0918', ecRelationship: 'Brother', batch: '', tribe: '' }),
}));
const { default: MemberDetailsPanel } = await import('../../src/frontend/components/admin/MemberDetailsPanel');

describe('MemberDetailsPanel', () => {
  beforeEach(() => logAudit.mockClear());

  it('loads the private details only when opened, and records that in the audit log', async () => {
    const { container } = render(<MemberDetailsPanel uid="u1" label="Ana Cruz" />);
    expect(logAudit).not.toHaveBeenCalled();
    const details = container.querySelector('details')!;
    details.open = true;
    fireEvent(details, new Event('toggle'));
    expect(await screen.findByText('Ben Cruz (Brother) 0918')).toBeInTheDocument();
    expect(screen.getByText('Asthma')).toBeInTheDocument();
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    expect(logAudit).toHaveBeenCalledWith({ action: 'viewed member details', targetType: 'user', targetId: 'u1', targetLabel: 'Ana Cruz' });
  });
});
