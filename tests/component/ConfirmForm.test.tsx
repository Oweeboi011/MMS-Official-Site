import { fireEvent, render, screen } from '@testing-library/react';
import { DeleteAccount } from '../../src/frontend/components/admin/AccountForms';
import RowExtras from '../../src/frontend/components/admin/RowExtras';
import ConfirmForm from '../../src/frontend/components/ConfirmForm';
import type { RowProps } from '../../src/frontend/components/admin/rowProps';
import type { UserRow } from '../../src/frontend/data/users';

const svc = vi.hoisted(() => ({ calls: [] as string[][] }));
vi.mock('../../src/frontend/services/users', () => ({
  createAccount: vi.fn(), setDisabled: vi.fn(),
  deleteAccount: async (uid: string) => { svc.calls.push(['delete', uid]); },
  linkWalkIn: async (id: string, uid: string) => { svc.calls.push(['link', id, uid]); },
}));
vi.mock('../../src/frontend/services/adminRegistrations', () => ({ recordManualPayment: vi.fn(), recordRefund: vi.fn(), setNoShow: vi.fn() }));
vi.mock('../../src/frontend/components/admin/EditRegistration', () => ({ default: () => null }));
vi.mock('../../src/frontend/components/admin/AdminDocs', () => ({ default: () => null }));
vi.mock('../../src/frontend/components/admin/AccountSelect', () => ({
  default: ({ label, onChange }: { label: string; onChange: (uid: string) => void }) => <button type="button" onClick={() => onChange('u7')}>{label}</button>,
}));

const run = (a: () => Promise<void>) => a().then(() => true, () => false);
const account = (over: Partial<UserRow>) => ({ uid: 'u9', email: '', name: '', ...over }) as UserRow;

describe('confirm dialogs', () => {
  beforeEach(() => { svc.calls = []; });

  it('stays open with the reason when the action fails, and closes once it works', async () => {
    const close = vi.fn();
    const action = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce();
    render(<ConfirmForm label="Go" busy={false} run={run} action={action} close={close}><p>Sure?</p></ConfirmForm>);
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not done: Offline');
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());
  });

  it('asks for the name when an account has no email, however it is spaced', async () => {
    render(<DeleteAccount user={account({ name: 'Ana  Cruz' })} run={run} busy={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.change(screen.getByLabelText('Type Ana Cruz to confirm'), { target: { value: 'ana cruz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    await vi.waitFor(() => expect(svc.calls).toEqual([['delete', 'u9']]));
  });

  it('never deletes a nameless account without something typed', () => {
    render(<DeleteAccount user={account({ name: '  ' })} run={run} busy={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByLabelText('Type u9 to confirm')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete account' })).toBeDisabled();
  });

  it('links a walk-in to the picked account from a dialog', async () => {
    const reg = { id: 'r1', name: 'Walk In', status: 'pending', paid: 0, total: 0, payments: [], uploaded: [], raw: { addedByAdmin: true } } as unknown as RowProps['reg'];
    render(<RowExtras reg={reg} admin={{ uid: 'a1', role: 'admin', email: 'a@x.com' } as RowProps['admin']} run={(a) => void run(a)} busy={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Link to account' }));
    expect(screen.getByRole('button', { name: 'Link account' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Account to link Walk In' }));
    fireEvent.click(screen.getByRole('button', { name: 'Link account' }));
    await vi.waitFor(() => expect(svc.calls).toEqual([['link', 'r1', 'u7']]));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
