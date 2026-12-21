import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Public reads on, so a failing fetch reaches the notice (#456).
vi.mock('../../src/frontend/services/firebaseEnv', async (orig) => ({
  ...(await orig<typeof import('../../src/frontend/services/firebaseEnv')>()),
  firebaseConfigured: true,
  firebaseConfig: { apiKey: 'k', projectId: 'p' },
}));

const { default: ReadRetry } = await import('../../src/frontend/components/ReadRetry');
const { useLoaded } = await import('../../src/frontend/services/useSiteData');
const { loadFaqs } = await import('../../src/frontend/services/publicData');

function Faqs() {
  const docs = useLoaded(loadFaqs);
  return <p>{docs === undefined ? 'nothing yet' : `${docs?.length ?? 0} faqs`}</p>;
}

const row = { document: { name: 'x/faqs/f1', fields: { question: { stringValue: 'Q' } } } };

const page = () => <MemoryRouter><ReadRetry /><Faqs /></MemoryRouter>;

describe('ReadRetry', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows after a failed read with no snapshot, and Try again refetches in place', async () => {
    const fetch = vi.fn(async (): Promise<Response> => { throw new Error('offline'); });
    vi.stubGlobal('fetch', fetch);
    render(page());
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t load');
    expect(screen.getByText('nothing yet')).toBeInTheDocument();
    fetch.mockImplementation(async () => new Response(JSON.stringify([row])));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('1 faqs')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says when the device is offline and reloads failed reads on reconnect', async () => {
    const fetch = vi.fn(async (): Promise<Response> => { throw new Error('offline'); });
    vi.stubGlobal('fetch', fetch);
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    try {
      render(page());
      await act(async () => { window.dispatchEvent(new Event('offline')); });
      expect(await screen.findByRole('status')).toHaveTextContent('You’re offline');
      fetch.mockImplementation(async () => new Response(JSON.stringify([row])));
      online.mockReturnValue(true);
      await act(async () => { window.dispatchEvent(new Event('online')); });
      expect(await screen.findByText('1 faqs')).toBeInTheDocument();
      expect(screen.queryByText(/You’re offline/)).not.toBeInTheDocument();
    } finally {
      online.mockRestore();
    }
  });
});
