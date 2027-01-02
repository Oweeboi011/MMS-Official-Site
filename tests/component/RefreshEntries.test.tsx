import { act, render, screen } from '@testing-library/react';

vi.mock('../../src/frontend/services/firebaseEnv', async (orig) => ({
  ...(await orig<typeof import('../../src/frontend/services/firebaseEnv')>()),
  firebaseConfigured: true,
  firebaseConfig: { apiKey: 'k', projectId: 'p' },
}));

const { useLoaded } = await import('../../src/frontend/services/useSiteData');
const { entriesLoader, refreshEntries } = await import('../../src/frontend/services/publicData');

const load = entriesLoader('calendar');
function Titles() {
  const docs = useLoaded(load);
  return <p>{docs === undefined ? 'nothing yet' : docs?.map((d) => String(d.title)).join()}</p>;
}
const answer = (title: string) => new Response(JSON.stringify([{ document: { name: 'x/contentEntries/e1', fields: { title: { stringValue: title } } } }]));

it('shows a newly published title on the open page, and keeps the page when the read fails', async () => {
  const fetch = vi.fn(async () => answer('Old'));
  vi.stubGlobal('fetch', fetch);
  render(<Titles />);
  expect(await screen.findByText('Old')).toBeInTheDocument();
  fetch.mockImplementation(async () => answer('New'));
  await act(() => refreshEntries('calendar'));
  expect(await screen.findByText('New')).toBeInTheDocument();
  fetch.mockImplementation(async () => { throw new Error('offline'); });
  await expect(refreshEntries('calendar')).rejects.toThrow();
  expect(screen.getByText('New')).toBeInTheDocument();
  vi.unstubAllGlobals();
});
