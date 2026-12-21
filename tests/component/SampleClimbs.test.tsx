import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';

describe('open climbs with no real climbs yet', () => {
  it('says the rows are samples instead of showing dead links', async () => {
    renderAt('/activities/open-climbs');
    expect(await screen.findByText(/These are sample entries/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Mt. Pulag' })).not.toBeInTheDocument();
  });

  it('filters upcoming climbs by type when there is more than one', async () => {
    renderAt('/activities/open-climbs');
    const filter = await screen.findByRole('navigation', { name: 'Filter climbs by type' }, { timeout: 5000 });
    const chips = within(filter).getAllByRole('button');
    expect(chips[0]).toHaveTextContent(/^All \(\d+\)$/);
    const before = document.querySelectorAll('.event-list .event').length;
    fireEvent.click(chips[1]);
    const count = Number(/\((\d+)\)/.exec(chips[1].textContent ?? '')?.[1]);
    expect(document.querySelectorAll('.event-list .event')).toHaveLength(count);
    expect(count).toBeLessThan(before);
  });
});
