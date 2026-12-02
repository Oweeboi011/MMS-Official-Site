import { fireEvent, render, screen } from '@testing-library/react';

// Public reads on, so a failing fetch reaches the notice (#456); Try again's page reload is spied, not run.
vi.mock('../../src/frontend/services/firebaseEnv', async (orig) => ({
  ...(await orig<typeof import('../../src/frontend/services/firebaseEnv')>()),
  firebaseConfigured: true,
  firebaseConfig: { apiKey: 'k', projectId: 'p' },
}));
const reload = vi.hoisted(() => vi.fn());
vi.mock('../../src/frontend/services/readStatus', async (orig) => ({ ...(await orig<object>()), retryReads: reload }));

const { default: ReadRetry } = await import('../../src/frontend/components/ReadRetry');
const { useLoaded } = await import('../../src/frontend/services/useSiteData');
const { loadFaqs } = await import('../../src/frontend/services/publicData');

function Faqs() {
  const docs = useLoaded(loadFaqs);
  return <p>{docs === undefined ? 'nothing yet' : `${docs?.length ?? 0} faqs`}</p>;
}

const row = { document: { name: 'x/faqs/f1', fields: { question: { stringValue: 'Q' } } } };

describe('ReadRetry', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows after a failed read with no snapshot, reloads on Try again, and clears once the read succeeds', async () => {
    const fetch = vi.fn(async (): Promise<Response> => { throw new Error('offline'); });
    vi.stubGlobal('fetch', fetch);
    const { unmount } = render(<><ReadRetry /><Faqs /></>);
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t load');
    expect(screen.getByText('nothing yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reload).toHaveBeenCalledTimes(1);
    unmount();

    // The next page retries the same read; success clears the notice.
    fetch.mockImplementation(async () => new Response(JSON.stringify([row])));
    render(<><ReadRetry /><Faqs /></>);
    expect(await screen.findByText('1 faqs')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
