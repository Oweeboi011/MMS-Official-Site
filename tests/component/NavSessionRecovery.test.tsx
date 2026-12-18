import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Nav from '../../src/frontend/components/Nav';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

const { watchAccount } = vi.hoisted(() => ({ watchAccount: vi.fn() }));
vi.mock('../../src/frontend/services/auth', () => ({ watchAccount }));
vi.mock('../../src/frontend/services/firebaseEnv', () => ({ firebaseConfigured: true }));
vi.mock('../../src/frontend/services/useSiteData', () => ({ useSiteSettings: () => ({ previewNotice: '' }) }));

describe('navigation session recovery', () => {
  beforeEach(() => {
    setSignedInHint(false);
    watchAccount.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setSignedInHint(false);
  });

  it.each(['getItem', 'setItem'] as const)('restores a signed-in session when storage %s fails', async (method) => {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new Error('Storage unavailable'); });
    const stop = vi.fn();
    watchAccount.mockImplementation((onChange: (account: object) => void) => {
      act(() => {
        setSignedInHint(true, 'admin');
        onChange({ uid: 'member' });
      });
      return stop;
    });

    const page = render(<MemoryRouter><Nav /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: 'My account' })).toBeInTheDocument();
    page.unmount();
    expect(stop).toHaveBeenCalledOnce();
  });

  it('reports a session restoration failure', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage unavailable'); });
    watchAccount.mockImplementation((_onChange: unknown, onError: () => void) => {
      onError();
      return vi.fn();
    });

    render(<MemoryRouter><Nav /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not restore your sign-in');
    expect(screen.getByRole('link', { name: 'Open sign in to retry' })).toHaveAttribute('href', '/account/sign-in');
  });

  it('does not load the account watcher for ordinary signed-out visits', async () => {
    render(<MemoryRouter><Nav /></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument());
    expect(watchAccount).not.toHaveBeenCalled();
  });
});
