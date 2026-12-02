import { act, fireEvent, render, screen } from '@testing-library/react';
import BottomNav from '../../src/frontend/components/BottomNav';
import { MemoryRouter } from 'react-router-dom';
import Nav from '../../src/frontend/components/Nav';
import { previewNotice } from '../../src/frontend/data/content';
import { sitemap } from '../../src/frontend/data/sitemap';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

const renderNav = (path: string) => render(<MemoryRouter initialEntries={[path]}><Nav /></MemoryRouter>);

describe('Nav', () => {
  it('shows the preview banner while sample content is live', () => {
    renderNav('/');
    expect(screen.getByRole('note')).toHaveTextContent(previewNotice);
  });

  it('marks the current section on a subpage', () => {
    const [section] = sitemap;
    renderNav(`/${section.slug}/${section.pages[0].slug}`);
    expect(screen.getByRole('link', { name: section.label })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });

  it('offers Sign in, then My account once the session hint says signed in', () => {
    setSignedInHint(false);
    renderNav('/');
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account/sign-in');
    act(() => setSignedInHint(true));
    expect(screen.getByRole('link', { name: 'My account' })).toHaveAttribute('href', '/account/climbs');
    act(() => setSignedInHint(false));
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('shows an Admin link only when the session hint says admin', () => {
    setSignedInHint(true, 'member');
    renderNav('/');
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    act(() => setSignedInHint(true, 'admin'));
    expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
    act(() => setSignedInHint(false));
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('puts Chats in the header and the phone menu once signed in', () => {
    setSignedInHint(true, 'member');
    render(<MemoryRouter initialEntries={['/']}><Nav /><BottomNav /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Chats' })).toHaveAttribute('href', '/account/chat');
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getAllByRole('link', { name: 'Chats' })).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/account/details');
    act(() => setSignedInHint(false));
    expect(screen.queryByRole('link', { name: 'Chats' })).not.toBeInTheDocument();
  });
});
