import { fireEvent, screen } from '@testing-library/react';
import { auditCsv } from '../../src/frontend/data/auditFilter';
import { renderAt } from '../helpers';

vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'a1', email: 'tl@x.com', role: 'admin', emailVerified: true } }) }));
vi.mock('../../src/frontend/services/auditLog', () => ({
  recentAudit: async () => [
    { id: 'e1', actorName: 'tl@x.com', action: 'payment verified', details: '₱800', targetType: 'registration', targetId: 'r1', targetLabel: 'Ana · Mt. Pulag', createdAt: Date.UTC(2026, 10, 9, 2) },
    { id: 'e2', actorName: 'tl@x.com', action: 'meetings / resources saved', details: '', targetType: 'climb', targetId: 'c1', targetLabel: '', createdAt: 0 },
    { id: 'e3', actorName: 'bo@x.com', action: 'status changed', details: '=SUM(A1)', targetType: 'registration', targetId: 'r2', targetLabel: 'Ben', createdAt: Date.UTC(2026, 10, 30, 17) },
  ],
}));

describe('admin: audit log', () => {
  it('lists admin actions newest first', async () => {
    renderAt('/admin/audit');
    expect(await screen.findByText('payment verified · ₱800', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('Ana · Mt. Pulag')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'climb' })).toHaveAttribute('href', '/admin/climbs/c1');
  });

  it('filters by who, action and Manila date, and exports what is shown', async () => {
    URL.createObjectURL ??= () => ''; // jsdom lacks both; spies below restore what was there
    URL.revokeObjectURL ??= () => undefined;
    const download = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    onTestFinished(() => { download.mockRestore(); revoke.mockRestore(); });
    renderAt('/admin/audit');
    await screen.findByText('payment verified · ₱800', {}, { timeout: 5000 });
    fireEvent.change(screen.getByLabelText('Who'), { target: { value: 'bo@x.com' } });
    expect(screen.queryByText('payment verified · ₱800')).not.toBeInTheDocument();
    expect(screen.getByText('Showing 1 of the newest 3 entries.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Who'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } }); // e3 is 01:00 Dec 1 Manila
    expect(screen.getByText('Ben')).toBeInTheDocument();
    expect(screen.queryByText('Ana · Mt. Pulag')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Download CSV (1)' }));
    expect(download).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Showing 3 of the newest 3 entries.')).toBeInTheDocument();
  });

  it('writes Manila times and defuses spreadsheet formulas in the CSV', () => {
    const csv = auditCsv([{ actorName: 'bo@x.com', action: 'status changed', details: '=SUM(A1)', targetType: 'registration', targetId: 'r2', targetLabel: 'Ben', createdAt: Date.UTC(2026, 10, 30, 17) }]);
    expect(csv.split('\r\n')[1]).toBe(`"2026-12-01 01:00","bo@x.com","status changed","'=SUM(A1)","registration","Ben","r2"`);
  });
});
