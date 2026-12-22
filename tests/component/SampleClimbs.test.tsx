import { screen } from '@testing-library/react';
import { renderAt } from '../helpers';

describe('open climbs with no real climbs yet', () => {
  it('shows the empty state, never sample climbs', async () => {
    renderAt('/activities/open-climbs');
    expect(await screen.findByText(/No upcoming climbs posted yet/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByText('Mt. Marami')).not.toBeInTheDocument();
  });
});
