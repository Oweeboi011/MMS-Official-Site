import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EventAside from '../../src/frontend/components/EventAside';
import { toClimbDetail } from '../../src/frontend/data/climbDetail';
import { useClimb } from '../../src/frontend/services/useClimb';

vi.mock('../../src/frontend/services/useClimb', () => ({ useClimb: vi.fn() }));

const event = { start: '2026-12-06', title: 'Session', kind: 'Training', course: 'bmcm', trainingRecordId: 'batch-1' };
const who = { uid: null, admin: false, member: false, editor: false };
const show = () => render(<MemoryRouter><EventAside event={event} course="BMCM" who={who} onEdit={vi.fn()} /></MemoryRouter>);

it('links to an available training record, including a cancelled record', () => {
  vi.mocked(useClimb).mockReturnValue(toClimbDetail({ status: 'cancelled', type: 'training' }, new Date()));
  show();
  expect(screen.getByRole('link', { name: 'Training record' })).toHaveAttribute('href', '/climbs/batch-1');
});

it('does not link to a draft or missing training record', () => {
  vi.mocked(useClimb).mockReturnValue(toClimbDetail({ status: 'draft', type: 'training' }, new Date()));
  show();
  expect(screen.queryByRole('link', { name: 'Training record' })).not.toBeInTheDocument();
});
