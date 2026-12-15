import { fireEvent, render, screen } from '@testing-library/react';
import PrivateFileLink from '../../src/frontend/components/PrivateFileLink';

const svc = vi.hoisted(() => ({ fail: false }));
vi.mock('../../src/frontend/services/privateFiles', () => ({
  privateFileBlobUrl: async () => (svc.fail ? Promise.reject(new Error('Firebase Storage: User does not have permission')) : 'blob:x'),
}));

describe('private file link', () => {
  it('opens the file signed in, in a new tab', async () => {
    const tab = { location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    render(<PrivateFileLink url="https://firebasestorage.googleapis.com/v0/b/b/o/x?alt=media">Receipt 1</PrivateFileLink>);
    fireEvent.click(screen.getByRole('button', { name: 'Receipt 1' }));
    await vi.waitFor(() => expect(tab.location.href).toBe('blob:x'));
  });

  it('says why when the rules refuse it', async () => {
    svc.fail = true;
    const tab = { location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    render(<PrivateFileLink url="https://firebasestorage.googleapis.com/v0/b/b/o/x?alt=media">Receipt 1</PrivateFileLink>);
    fireEvent.click(screen.getByRole('button', { name: 'Receipt 1' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/permission/);
    expect(tab.close).toHaveBeenCalled();
  });
});
