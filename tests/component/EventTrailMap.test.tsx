import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import EventPage from '../../src/frontend/pages/EventPage';

const cal = vi.hoisted(() => ({ url: '', details: '' }));
vi.mock('../../src/frontend/services/useCalendarEvents', () => ({ useCalendarEvents: () => [] }));
vi.mock('../../src/frontend/services/useSiteData', () => ({ useLiveBlocks: () => [{ type: 'calendar', eyebrow: '', title: '', events: [{ start: '2027-02-06', title: 'Training hike', kind: 'Outreach', detail: 'Mt. Marami', url: cal.url, details: cal.details, entryId: 'h1', rosterId: 'h1' }] }] }));
vi.mock('../../src/frontend/services/useSignedIn', () => ({ useSignedIn: () => ({}) }));
vi.mock('../../src/frontend/components/EventAside', () => ({ default: () => null }));
vi.mock('../../src/frontend/components/TrainingParticipants', () => ({ default: () => null }));

const open = (url: string) => { cal.url = url; render(<MemoryRouter initialEntries={['/events/h1']}><Routes><Route path="/events/:id" element={<EventPage />} /></Routes></MemoryRouter>); };

it('shows the trail map when the event links to AllTrails', async () => {
  open('https://www.alltrails.com/trail/philippines/cavite/mount-marami');
  expect(await screen.findByTitle('Mt. Marami trail map (AllTrails)')).toHaveAttribute('src', expect.stringContaining('/widget/trail/philippines/cavite/mount-marami'));
  expect(screen.getByRole('link', { name: 'Open in AllTrails' })).toBeInTheDocument();
});

it('gives each route linked in the details its own tab', async () => {
  cal.details = '- [Via Ekip](https://www.alltrails.com/trail/philippines/benguet/mount-purgatory-via-ekip)\n- [Via Mt. Pack](https://www.alltrails.com/trail/philippines/benguet/mount-pack-mount-purgatory)\n- [Weather](https://example.com/x)';
  open('');
  expect(await screen.findByTitle(/AllTrails/)).toHaveAttribute('src', expect.stringContaining('via-ekip'));
  fireEvent.click(screen.getByRole('button', { name: 'Via Mt. Pack' }));
  expect(screen.getByTitle(/AllTrails/)).toHaveAttribute('src', expect.stringContaining('mount-pack-mount-purgatory'));
  expect(screen.queryByRole('button', { name: 'Weather' })).toBeNull();
  cal.details = '';
});

it('shows no map for any other link', async () => {
  open('https://example.com/trail/x');
  expect(await screen.findByRole('heading', { name: 'Training hike' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Trail map' })).toBeNull();
});
