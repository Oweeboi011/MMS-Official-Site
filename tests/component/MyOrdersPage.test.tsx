import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MyOrdersPage from '../../src/frontend/pages/MyOrdersPage';

const svc = vi.hoisted(() => ({ cancelled: [] as string[] }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true } }) }));
vi.mock('../../src/frontend/services/publicData', async (original) => ({ ...(await original<object>()), publicReadsEnabled: true }));
vi.mock('../../src/frontend/services/merch', async () => {
  const { toOrder: order } = await import('../../src/frontend/data/merch');
  return {
    myOrders: async () => [
      order('a', { merchTitle: 'Shirt', merchId: 'm1', status: 'pending', paymentStatus: 'unpaid', total: 450, items: [{ size: 'M', qty: 1 }] }),
      order('b', { merchTitle: 'Cap', merchId: 'm2', status: 'cancelled', total: 300, items: [{ size: 'L', qty: 1 }] }),
    ],
    cancelOrder: async (o: { id: string }) => { svc.cancelled.push(o.id); },
    payOrder: async () => undefined,
  };
});

describe('my orders', () => {
  it('sums what is left to pay, folds cancelled orders and asks before cancelling', async () => {
    render(<MemoryRouter><MyOrdersPage /></MemoryRouter>);
    expect(await screen.findByText(/to pay/, { selector: 'strong' })).toHaveTextContent('450');
    expect(screen.getByText('Cancelled orders (1)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel this order' }));
    expect(svc.cancelled).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel it' }));
    await vi.waitFor(() => expect(svc.cancelled).toEqual(['a']));
  });
});
