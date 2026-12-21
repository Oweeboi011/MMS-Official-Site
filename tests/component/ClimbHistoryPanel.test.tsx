import { fireEvent, render, screen } from '@testing-library/react';
import ClimbHistoryPanel from '../../src/frontend/components/admin/ClimbHistoryPanel';
import { toAdminReg } from '../../src/frontend/data/adminRegistrations';

const svc = vi.hoisted(() => ({ asked: [] as string[][] }));
vi.mock('../../src/frontend/services/auditLog', () => ({
  auditFor: async (ids: string[]) => {
    svc.asked.push(ids);
    return [{ id: 'e1', actorName: 'tl@x.com', action: 'payment verified', targetType: 'registration', targetId: 'r1', targetLabel: 'Ana · Pulag', details: '₱500', createdAt: 1 }];
  },
}));

describe('climb history (old app history card)', () => {
  it('loads the climb and its registrations only when opened', async () => {
    const { container } = render(<ClimbHistoryPanel climbId="c1" regs={[toAdminReg('r1', { name: 'Ana' })]} />);
    expect(svc.asked).toEqual([]);
    const details = container.querySelector('details') as HTMLDetailsElement;
    details.open = true;
    fireEvent(details, new Event('toggle'));
    expect(await screen.findByText('payment verified · ₱500')).toBeTruthy();
    expect(svc.asked).toEqual([['c1', 'r1']]);
  });
});
