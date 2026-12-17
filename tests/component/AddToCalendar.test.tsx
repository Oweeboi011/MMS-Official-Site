import { fireEvent, render, screen } from '@testing-library/react';
import AddToCalendar from '../../src/frontend/components/AddToCalendar';
import { eventEntry } from '../../src/frontend/data/calendar';

const entry = eventEntry({ title: 'Cook fest', start: '2027-02-20' });

describe('AddToCalendar', () => {
  beforeEach(() => localStorage.clear());

  it('remembers on this device that the event went to Google Calendar', () => {
    const { unmount } = render(<AddToCalendar entry={entry} />);
    expect(screen.getByText('Add to calendar')).toBeInTheDocument();
    const google = screen.getByRole('link', { name: 'Google Calendar' });
    google.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(google);
    expect(screen.getByText('Added to calendar ✓')).toBeInTheDocument();
    unmount();
    render(<AddToCalendar entry={entry} />);
    expect(screen.getByText('Added to calendar ✓')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open in Google Calendar again' })).toBeInTheDocument();
  });

  it('renders nothing without a date', () => {
    const { container } = render(<AddToCalendar entry={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
