import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';

vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'a1', email: 'me@x.com', role: 'contributor', emailVerified: true } }) }));
vi.mock('../../src/frontend/services/climbContacts', () => ({
  loadAllContacts: async () => [
    { climbId: 'c1', title: 'Mt Pulag', rows: [{ role: 'Guide', name: 'Ana', mobile: '0917 111 2222', notes: 'Rate 1500' }, { role: 'Transport', name: 'Ben Van', mobile: 'https://www.facebook.com/benvan', notes: '' }] },
    { climbId: 'c2', title: 'Mt Ulap', rows: [{ role: 'Guide', name: 'Ana', mobile: '09171112222', notes: '' }] },
    { climbId: 'directory', title: 'Contacts page', rows: [{ role: 'Tourism / LGU office', name: 'Kibungan MTO', mobile: '', place: 'Mt Tagpew', notes: '' }] },
  ],
  saveDirectory: vi.fn(async () => undefined),
}));

describe('admin: contacts page', () => {
  it('lists every climb’s contacts once, links their climbs, and filters', async () => {
    renderAt('/admin/contacts');
    expect(await screen.findByText('Ben Van', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('3 of 3 contacts.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '0917 111 2222' })).toHaveAttribute('href', 'tel:09171112222');
    expect(screen.getByRole('link', { name: 'facebook.com/benvan' })).toHaveAttribute('href', 'https://www.facebook.com/benvan');
    expect(screen.getByRole('link', { name: 'Mt Ulap' })).toHaveAttribute('href', '/admin/climbs/c2');
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'Transport' } });
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'zzz' } });
    expect(screen.getByText('No contacts match.')).toBeInTheDocument();
  });

  it('lists reference contacts with their place, and edits them on the page', { timeout: 15000 }, async () => {
    renderAt('/admin/contacts');
    const table = await screen.findByRole('table', { name: 'Contacts from every climb' }, { timeout: 5000 });
    const row = within(table).getByText('Kibungan MTO').closest('tr') as HTMLElement;
    expect(within(row).getByText('Mt Tagpew')).toBeInTheDocument();
    expect(within(row).getByText('Reference')).toBeInTheDocument();
    expect(screen.getByText(/Add or edit reference contacts \(1\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save contacts' }));
    const { saveDirectory } = await import('../../src/frontend/services/climbContacts');
    expect(saveDirectory).toHaveBeenCalled();
  });
});
