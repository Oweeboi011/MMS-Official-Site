import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NextClimb from '../../src/frontend/components/NextClimb';
import { clearReadFailures, noteRead } from '../../src/frontend/services/readStatus';

vi.mock('../../src/frontend/services/useSiteData', () => ({ useClimbSchedule: () => ({ upcoming: [], completed: [], loading: true }) }));
afterEach(() => act(() => clearReadFailures()));

it('holds its space while loading, and goes away when the read fails', () => {
  render(<MemoryRouter><NextClimb /></MemoryRouter>);
  expect(screen.getByRole('status')).toHaveTextContent('Loading…');
  act(() => noteRead('climbs', false));
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
