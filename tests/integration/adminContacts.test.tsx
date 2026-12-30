import { fireEvent, screen, within } from '@testing-library/react';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';
import { renderAt } from '../helpers';

const who = vi.hoisted(() => ({ account: { uid: 'a1', email: 'me@x.com', role: 'contributor', emailVerified: true } as Record<string, unknown> }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: who.account }) }));
vi.mock('../../src/frontend/services/climbContacts', () => ({
  loadAllContacts: async () => [
    { climbId: 'c1', title: 'Mt Pulag', rows: [{ role: 'Guide', name: 'Ana', mobile: '0917 111 2222', notes: 'Rate 1500' }, { role: 'Transport', name: 'Ben Van', mobile: 'https://www.facebook.com/benvan', notes: '' }] },
    { climbId: 'c2', title: 'Mt Ulap', rows: [{ role: 'Guide', name: 'Ana', mobile: '09171112222', notes: '' }] },
    { climbId: 'directory', title: 'Contacts page', rows: [{ role: 'Tourism / LGU office', name: 'Kibungan MTO', mobile: '', place: 'Mt Tagpew', notes: '' }] },
  ],
  saveDirectory: vi.fn(async () => undefined),
  saveSheets: vi.fn(async () => undefined),
}));

describe('climb contacts page', () => {
  it('lists every climb’s contacts once, links their climbs, and filters', async () => {
    renderAt('/activities/contacts');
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
    renderAt('/activities/contacts');
    const table = await screen.findByRole('table', { name: 'Tourism / LGU office contacts' }, { timeout: 5000 });
    const row = within(table).getByText('Kibungan MTO').closest('tr') as HTMLElement;
    expect(within(row).getByText('Mt Tagpew')).toBeInTheDocument();
    expect(within(row).getByText('Reference')).toBeInTheDocument();
    expect(screen.getByText(/Add or edit reference contacts \(1\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save contacts' }));
    const { saveDirectory } = await import('../../src/frontend/services/climbContacts');
    expect(saveDirectory).toHaveBeenCalled();
  });

  it('opens the shared page from the old admin address', async () => {
    renderAt('/admin/contacts');
    expect(await screen.findByRole('heading', { name: 'Climb Contacts', level: 1 }, { timeout: 5000 })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Save contacts' }, { timeout: 5000 })).toBeInTheDocument();
  });

  it('keeps the admin tabs for admins only', async () => {
    setSignedInHint(true, 'admin');
    const { unmount } = renderAt('/activities/contacts');
    const tabs = await screen.findByRole('navigation', { name: 'Officer and admin tools' }, { timeout: 5000 });
    expect(within(tabs).getByRole('link', { name: 'Contacts' })).toHaveAttribute('aria-current', 'page');
    expect(within(tabs).getByRole('link', { name: 'Treasurer' })).toBeInTheDocument();
    unmount();
    setSignedInHint(true, 'member', false, false, true);
    renderAt('/activities/contacts');
    await screen.findByRole('table', { name: 'Guide contacts' }, { timeout: 5000 });
    expect(screen.queryByRole('navigation', { name: 'Officer and admin tools' })).toBeNull();
    setSignedInHint(false);
  });

  it('lets MMS members read them on Activities → Climb Contacts, without editing', async () => {
    who.account = { uid: 'm1', email: 'm@x.com', role: 'member', emailVerified: true, membership: { accountType: 'member' } };
    renderAt('/activities/contacts');
    const table = await screen.findByRole('table', { name: 'Guide contacts' }, { timeout: 5000 });
    expect(within(table).getByRole('link', { name: 'Mt Ulap' })).toHaveAttribute('href', '/climbs/c2');
    expect(screen.queryByRole('button', { name: 'Save contacts' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Role')).toContainHTML('Porter');
  });

  it('turns away accounts that are not MMS members', async () => {
    who.account = { uid: 'g1', email: 'g@x.com', role: 'member', emailVerified: true, membership: { accountType: 'guest' } };
    renderAt('/activities/contacts');
    expect(await screen.findByText(/Ask an admin to mark your account as a member/, {}, { timeout: 5000 })).toBeInTheDocument();
    who.account = { uid: 'a1', email: 'me@x.com', role: 'contributor', emailVerified: true };
  });

  it('edits and deletes a contact from its row, everywhere it is saved', async () => {
    const { saveSheets } = await import('../../src/frontend/services/climbContacts');
    renderAt('/activities/contacts');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Ana' }, { timeout: 5000 }));
    expect(screen.getByText(/Saved in 2 places/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana Cruz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save contact' }));
    await vi.waitFor(() => expect(saveSheets).toHaveBeenCalledTimes(1));
    const edited = vi.mocked(saveSheets).mock.calls[0][0];
    expect(edited.map((s) => s.climbId)).toEqual(['c1', 'c2']);
    expect(edited.every((s) => s.rows.some((r) => r.name === 'Ana Cruz'))).toBe(true);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Ben Van' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete contact' }));
    await vi.waitFor(() => expect(saveSheets).toHaveBeenCalledTimes(2));
    expect(vi.mocked(saveSheets).mock.calls[1][0]).toEqual([{ climbId: 'c1', title: 'Mt Pulag', rows: [expect.objectContaining({ name: 'Ana' })] }]);
  });
});
