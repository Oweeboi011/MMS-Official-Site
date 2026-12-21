import { fireEvent, render, screen } from '@testing-library/react';
import MerchCostsPanel from '../../src/frontend/components/admin/MerchCostsPanel';

const svc = vi.hoisted(() => ({ saved: [] as unknown[] }));
vi.mock('../../src/frontend/services/merch', () => ({
  loadMerchCosts: async () => [{ label: 'Supplier', amount: 600 }],
  saveMerchCosts: async (id: string, items: unknown) => { svc.saved.push([id, items]); },
}));

describe('merch supplier costs (Finance #13)', () => {
  it('shows the net and saves the costs', async () => {
    const run = async (a: () => Promise<void>) => { await a(); return true; };
    render(<MerchCostsPanel id="m1" paid={900} run={run} busy={false} />);
    expect(await screen.findByText(/net ₱300/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save costs' }));
    await vi.waitFor(() => expect(svc.saved).toEqual([['m1', [{ label: 'Supplier', amount: 600 }]]]));
  });
});
