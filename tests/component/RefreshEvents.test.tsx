import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../../src/frontend/services/firebaseEnv', async (orig) => ({
  ...(await orig<typeof import('../../src/frontend/services/firebaseEnv')>()),
  firebaseConfigured: true,
  firebaseConfig: { apiKey: 'k', projectId: 'p' },
}));
vi.mock('../../src/frontend/services/useSignedIn', () => ({ useSignedIn: () => ({ uid: 'a', admin: true, member: true, editor: false }) }));
vi.mock('../../src/frontend/components/TrainingParticipants', () => ({ default: () => null }));

const { default: EventPage } = await import('../../src/frontend/pages/EventPage');
const { useLoaded } = await import('../../src/frontend/services/useSiteData');
const { climbLoader, refreshEvents } = await import('../../src/frontend/services/publicData');

const site = { title: 'Old name', status: 'open' };
const str = (stringValue: string) => ({ stringValue });
const json = (v: unknown) => new Response(JSON.stringify(v));
const entry = () => ({ document: { name: 'x/contentEntries/abc1', fields: { page: str('calendar'), status: str('published'), title: str(site.title), data: { mapValue: { fields: { date: str('2099-02-06'), kind: str('event'), rosterId: str('2099-02-06-event--abc1') } } } } } });
const answers = async (url: string, init?: RequestInit) => {
  if (url.includes('/climbs/t1')) return json({ name: 'x/climbs/t1', fields: { status: str(site.status) } });
  return json(String(init?.body).includes('"contentEntries"') ? [entry()] : []);
};
function Status() { return <p>record: {String(useLoaded(loadRecord)?.status)}</p>; }
const loadRecord = () => climbLoader('t1');
const Where = () => <output>{useLocation().pathname}</output>;

beforeEach(() => { vi.stubGlobal('fetch', vi.fn(answers)); });
afterEach(() => vi.unstubAllGlobals());

it('keeps your edited post, with a warning, when the event is renamed elsewhere', async () => {
  render(<MemoryRouter initialEntries={['/events/abc1']}><Where /><Routes><Route path="/events/:id" element={<EventPage />} /></Routes></MemoryRouter>);
  const box = await screen.findByRole('textbox', { name: /Change the text/ });
  expect((box as HTMLTextAreaElement).value).toContain('Old name');
  fireEvent.change(box, { target: { value: 'my words' } });
  site.title = 'New name';
  await act(async () => { fireEvent(document, new Event('visibilitychange')); });
  expect(await screen.findByRole('heading', { name: 'New name' })).toBeInTheDocument();
  expect(screen.getByText('/events/2099-02-06-new-name--abc1')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: /Change the text/ })).toHaveValue('my words');
  expect(screen.getByText(/This page changed after you edited/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Undo my changes' }));
  expect((screen.getByRole('textbox', { name: /Change the text/ }) as HTMLTextAreaElement).value).toContain('New name');
});

it('re-reads the linked Training record too, and keeps the page when a read fails', async () => {
  render(<Status />);
  expect(await screen.findByText('record: open')).toBeInTheDocument();
  site.status = 'cancelled';
  await act(() => refreshEvents('t1'));
  expect(await screen.findByText('record: cancelled')).toBeInTheDocument();
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
  await expect(refreshEvents('t1')).rejects.toThrow();
  expect(screen.getByText('record: cancelled')).toBeInTheDocument();
});
