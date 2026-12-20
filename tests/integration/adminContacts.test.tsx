import { fireEvent, screen } from '@testing-library/react';
import { renderAt } from '../helpers';

vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'a1', email: 'me@x.com', role: 'contributor', emailVerified: true } }) }));
vi.mock('../../src/frontend/services/climbContacts', () => ({
  loadAllContacts: async () => [
    { climbId: 'c1', title: 'Mt Pulag', rows: [{ role: 'Guide', name: 'Ana', mobile: '0917 111 2222', notes: 'Rate 1500' }, { role: 'Transport', name: 'Ben Van', mobile: '', notes: '' }] },
    { climbId: 'c2', title: 'Mt Ulap', rows: [{ role: 'Guide', name: 'Ana', mobile: '09171112222', notes: '' }] },
  ],
}));

describe('admin: contacts page', () => {
  it('lists every climb’s contacts once, links their climbs, and filters', async () => {
    renderAt('/admin/contacts');
    expect(await screen.findByText('Ben Van', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('2 of 2 contacts.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '0917 111 2222' })).toHaveAttribute('href', 'tel:09171112222');
    expect(screen.getByRole('link', { name: 'Mt Ulap' })).toHaveAttribute('href', '/admin/climbs/c2');
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'Transport' } });
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'zzz' } });
    expect(screen.getByText('No contacts match.')).toBeInTheDocument();
  });
});
