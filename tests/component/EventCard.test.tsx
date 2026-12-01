import { fireEvent, render, screen } from '@testing-library/react';
import EventCard from '../../src/frontend/components/EventCard';

const event = { start: '2026-11-14', title: 'Wilderness First Aid', kind: 'Training', detail: 'Quezon City' };

describe('EventCard', () => {
  it('says the kind, venue and how soon, and opens details from the title', () => {
    const onOpen = vi.fn();
    render(<ul><EventCard event={event} today="2026-11-10" past={false} next onOpen={onOpen} /></ul>);
    expect(screen.getByText('Training')).toBeVisible();
    expect(screen.getByText('Quezon City')).toBeInTheDocument();
    expect(screen.getByText(/In 4 days/)).toBeInTheDocument();
    expect(screen.getByText('Next up')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Details/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Wilderness First Aid' }));
    expect(onOpen).toHaveBeenCalledWith(event);
  });

  it('marks a finished activity Done', () => {
    render(<ul><EventCard event={event} today="2026-12-01" past next={false} onOpen={() => {}} /></ul>);
    expect(screen.getByText('Done')).toBeInTheDocument();
    expect(screen.queryByText(/In \d+ days/)).toBeNull();
  });
});
