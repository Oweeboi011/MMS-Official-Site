import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import EventPage from '../../src/frontend/pages/EventPage';

const cal = vi.hoisted(() => ({ event: {} as Record<string, unknown> }));
vi.mock('../../src/frontend/services/useCalendarEvents', () => ({ useClimbEvents: () => [] }));
vi.mock('../../src/frontend/services/useSiteData', () => ({ useTermIndex: () => ({ names: new Map(), pattern: /(?!)/g }), useLiveBlocks: () => [{ type: 'calendar', eyebrow: '', title: '', events: [{ start: '2027-02-06', title: 'Cleanup day', kind: 'Outreach', entryId: 'h1', rosterId: 'h1', ...cal.event }] }] }));
vi.mock('../../src/frontend/services/useSignedIn', () => ({ useSignedIn: () => ({}) }));
vi.mock('../../src/frontend/components/EventAside', () => ({ default: () => null }));
vi.mock('../../src/frontend/components/TrainingParticipants', () => ({ default: () => null }));

const open = (event: Record<string, unknown>) => { cal.event = event; render(<MemoryRouter initialEntries={['/events/h1']}><Routes><Route path="/events/:id" element={<EventPage />} /></Routes></MemoryRouter>); };
const poster = () => screen.findByRole('img', { name: /^Poster: Cleanup day/ });
const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('event poster', () => {
  it('shows whole after the details and before the agenda, opening full size', async () => {
    open({ poster: 'https://x.test/p.jpg', details: 'Bring gloves.', agenda: JSON.stringify([{ time: '0700', activity: 'Assembly' }]) });
    const img = await poster();
    expect(img.closest('a')).toHaveAttribute('href', 'https://x.test/p.jpg');
    expect(before(await screen.findByText('Bring gloves.'), img)).toBe(true);
    expect(before(img, screen.getByRole('heading', { name: 'Event flow.' }))).toBe(true);
  });

  it('stands in for details not written yet, and gives way to "posted soon" if its link is dead', async () => {
    open({ poster: 'https://x.test/p.jpg' });
    const img = await poster();
    expect(screen.queryByText('Posted soon by the organizers.')).not.toBeInTheDocument();
    fireEvent.error(img);
    expect(screen.queryByRole('region', { name: 'Poster' })).not.toBeInTheDocument();
    expect(await screen.findByText('Posted soon by the organizers.')).toBeInTheDocument();
  });

  it('without a poster still says the details are coming', async () => {
    open({});
    expect(await screen.findByText('Posted soon by the organizers.')).toBeInTheDocument();
  });
});
