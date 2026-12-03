import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RsvpButtons from '../../src/frontend/components/RsvpButtons';

describe('RsvpButtons', () => {
  it('asks signed-out visitors to sign in', () => {
    const rsvps = { signedIn: false, admin: false, error: '', press: vi.fn(), tally: () => ({ going: 0, interested: 0, mine: null }) };
    render(<MemoryRouter><RsvpButtons id="2026-12-12-x" title="X" rsvps={rsvps} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Sign in to say you’re going' })).toHaveAttribute('href', '/account/sign-in');
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('BMCM activities: non-members see members only, members get the buttons', () => {
    const rsvps = { signedIn: true, admin: false, member: false, error: '', press: vi.fn(), tally: () => ({ going: 0, interested: 0, mine: null }) };
    const { rerender } = render(<MemoryRouter><RsvpButtons id="2026-12-12-m--rope-work" title="Rope work" rsvps={rsvps} /></MemoryRouter>);
    expect(screen.getByText('BMCM · MMS members only')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<MemoryRouter><RsvpButtons id="2026-12-12-m--rope-work" title="Rope work" rsvps={{ ...rsvps, member: true }} /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Going' })).toBeInTheDocument();
  });
});
