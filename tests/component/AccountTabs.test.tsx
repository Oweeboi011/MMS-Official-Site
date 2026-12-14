import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AccountTabs from '../../src/frontend/components/AccountTabs';

describe('AccountTabs', () => {
  it('links Profile, My climbs and Activities and marks the current one', () => {
    render(<MemoryRouter initialEntries={['/account/activities']}><AccountTabs /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/account/details');
    expect(screen.getByRole('link', { name: 'My climbs' })).toHaveAttribute('href', '/account/climbs');
    expect(screen.getByRole('link', { name: 'Activities' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Profile' })).not.toHaveAttribute('aria-current');
    for (const name of ['Chats', 'Tasksboard', 'Page content', 'Finance', 'Gear']) expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
  });
});
