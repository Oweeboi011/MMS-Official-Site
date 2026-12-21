import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderAt } from '../helpers';

const svc = vi.hoisted(() => ({ placed: [] as unknown[][], signedIn: true }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => (svc.signedIn ? { status: 'signedIn', account: { uid: 'u1', email: 'ana@x.com', role: 'member', emailVerified: true, name: 'Ana Cruz' } } : { status: 'signedOut' }) }));
vi.mock('../../src/frontend/services/merch', async () => {
  const { toOrder } = await import('../../src/frontend/data/merch');
  return {
    placeOrder: async (...args: unknown[]) => { svc.placed.push(args); return 'o1'; },
    myOrders: async () => [toOrder('o0', { merchId: 'm1', status: 'pending', paymentStatus: 'unpaid', items: [{ size: 'S', qty: 1 }] })],
  };
});
vi.mock('../../src/frontend/services/memberDetails', async () => {
  const { toDetails } = await import('../../src/frontend/data/memberDetails');
  return { myDetails: async () => toDetails({ mobile: '0917 000 0000' }) };
});
vi.mock('../../src/frontend/services/publicData', async (original) => ({
  ...(await original<object>()),
  publicReadsEnabled: true,
  loadMerch: async () => [{ id: 'm1', title: 'Trilogy shirt', price: 450, ordersOpen: true, published: true }, { id: 'm2', title: 'Old cap', price: 1, ordersOpen: false, published: true }],
  merchLoader: async (id: string) => ({ id, title: 'Trilogy shirt', description: '**Dri-fit** shirt\n\n- Cotton blend\n- Claim at the climb', price: 450, sizes: ['S', 'M'], ordersOpen: true, published: true }),
}));

describe('merch item page (ADR 0017)', () => {
  beforeEach(() => { svc.placed = []; svc.signedIn = true; });

  it('orders sizes for the signed-in buyer and points to My orders', async () => {
    renderAt('/merch/m1');
    fireEvent.change(await screen.findByLabelText('M', {}, { timeout: 5000 }), { target: { value: '2' } });
    expect(document.querySelector('.fee-total')).toHaveTextContent('Total · 2 pieces₱900');
    expect(await screen.findByText(/You already ordered this: S × 1 \(Not paid yet\)/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Mobile (for claiming)')).toHaveValue('0917 000 0000'));
    fireEvent.click(screen.getByRole('button', { name: 'Place order' }));
    expect(await screen.findByText('Order placed.')).toBeInTheDocument();
    expect(svc.placed[0][1]).toMatchObject({ uid: 'u1', email: 'ana@x.com', name: 'Ana Cruz', mobile: '0917 000 0000' });
    expect(svc.placed[0][2]).toEqual([{ size: 'S', qty: 0 }, { size: 'M', qty: 2 }]);
    expect(screen.getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/account/orders');
  });

  it('shows the details as rich text (bold, list)', async () => {
    renderAt('/merch/m1');
    expect(await screen.findByText('Dri-fit', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('Dri-fit').tagName).toBe('STRONG');
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(expect.arrayContaining(['Cotton blend', 'Claim at the climb']));
  });

  it('blocks an empty order', async () => {
    renderAt('/merch/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Place order' }, { timeout: 5000 }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/at least one size/);
    expect(svc.placed).toEqual([]);
  });

  it('markets open merch on the home page', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'Order now.' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Trilogy shirt/ })).toHaveAttribute('href', '/merch/m1');
    expect(screen.queryByText('Old cap')).not.toBeInTheDocument();
  });

  it('asks signed-out visitors for an account', async () => {
    svc.signedIn = false;
    renderAt('/merch/m1');
    expect(await screen.findByText(/create a free account to order/, {}, { timeout: 5000 })).toBeInTheDocument();
  });
});
