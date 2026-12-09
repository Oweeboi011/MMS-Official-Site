import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GuestGuide from '../../src/frontend/components/GuestGuide';
import JoinCta from '../../src/frontend/components/JoinCta';
import JoinPaths from '../../src/frontend/components/JoinPaths';
import { guestSteps } from '../../src/frontend/data/content';

const inRouter = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('join paths for guests', () => {
  it('offers climbing first (free account) or asking about membership', () => {
    inRouter(<JoinPaths />);
    expect(screen.getByRole('heading', { name: 'Climb with us first.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create a free account' })).toHaveAttribute('href', '/account/sign-in?new=1');
    expect(screen.getByRole('link', { name: 'Ask about membership' })).toHaveAttribute('href', '/membership/join#inquiry');
  });

  it('walks a guest through the first climb and says registration is not open yet', () => {
    inRouter(<GuestGuide />);
    for (const s of guestSteps) expect(screen.getByRole('heading', { name: s.title })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('opens soon');
  });

  it('closing call to action always has both buttons (no email needed)', () => {
    inRouter(<JoinCta />);
    expect(screen.getByRole('link', { name: 'Climb with us first' })).toHaveAttribute('href', '/membership/join#climb-first');
    expect(screen.getByRole('link', { name: 'Ask about membership' })).toBeInTheDocument();
  });
});
