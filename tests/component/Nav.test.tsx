import { act, fireEvent, render, screen, within } from '@testing-library/react';
import BottomNav from '../../src/frontend/components/BottomNav';
import { MemoryRouter } from 'react-router-dom';
import Nav from '../../src/frontend/components/Nav';
import { sitemap } from '../../src/frontend/data/sitemap';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

const renderNav = (path: string) => render(<MemoryRouter initialEntries={[path]}><Nav /></MemoryRouter>);

describe('Nav', () => {
  it('shows no preview banner by default', () => {
    renderNav('/');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('marks the current section on a subpage', () => {
    const [section] = sitemap;
    renderNav(`/${section.slug}/${section.pages[0].slug}`);
    expect(screen.getByRole('link', { name: section.label })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });

  it('closes a grouped section menu after choosing a destination', () => {
    renderNav('/');
    const menu = screen.getByText('Climbs & Events').closest('details');
    fireEvent.click(within(menu!).getByText('Climbs & Events'));
    expect(menu).toHaveAttribute('open');
    fireEvent.click(within(menu!).getByRole('link', { name: 'Explore' }));
    expect(menu).not.toHaveAttribute('open');
  });

  it('offers Sign in, then the My account menu once the session hint says signed in', () => {
    setSignedInHint(false);
    renderNav('/');
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account/sign-in');
    act(() => setSignedInHint(true));
    fireEvent.click(screen.getByRole('button', { name: 'My account' }));
    const menu = screen.getByRole('list', { name: 'My account pages' });
    expect(within(menu).getAllByRole('link').map((a) => a.textContent)).toEqual(['Profile', 'My climbs', 'My orders', 'Activities', 'Calendar of Activities', 'What’s new', 'Chats']);
    expect(within(menu).getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('list', { name: 'My account pages' })).toBeNull();
    act(() => setSignedInHint(false));
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('groups admin tools under Workspace, after the personal pages', () => {
    setSignedInHint(true, 'admin');
    renderNav('/');
    fireEvent.click(screen.getByRole('button', { name: 'My account' }));
    const menu = screen.getByRole('list', { name: 'My account pages' });
    const items = within(menu).getAllByRole('listitem').map((li) => li.textContent);
    const split = items.findIndex((t) => t?.startsWith('Workspace'));
    expect(items.slice(0, split)).toEqual(['Profile', 'My climbs', 'My orders', 'Activities', 'Calendar of Activities', 'What’s new', 'Chats']);
    expect(items[split]).toBe('WorkspaceSite workflow');
    expect(items).toContain('Admin');
    act(() => setSignedInHint(false));
  });

  it('reflects sign-in and sign-out when browser storage is blocked', () => {
    const fail = () => { throw new Error('Storage unavailable'); };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fail);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(fail);
    try {
      setSignedInHint(false);
      renderNav('/');
      act(() => setSignedInHint(true, 'admin'));
      expect(screen.getByRole('button', { name: 'My account' })).toBeInTheDocument();
      act(() => setSignedInHint(false));
      expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    } finally {
      vi.restoreAllMocks();
      setSignedInHint(false);
    }
  });

  it('uses the current session when storage reads work but writes fail', () => {
    const fail = () => { throw new Error('Storage unavailable'); };
    setSignedInHint(false);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(fail);
    try {
      renderNav('/');
      act(() => setSignedInHint(true));
      expect(screen.getByRole('button', { name: 'My account' })).toBeInTheDocument();
      act(() => setSignedInHint(false));
      expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    } finally {
      vi.restoreAllMocks();
      setSignedInHint(false);
    }
  });

  it('adds Tasksboard, Page content, Finance and Gear for officers, and Admin for admins', () => {
    setSignedInHint(true, 'member', true);
    renderNav('/');
    fireEvent.click(screen.getByRole('button', { name: 'My account' }));
    expect(screen.getByRole('link', { name: 'Tasksboard' })).toHaveAttribute('href', '/admin/tasks');
    expect(screen.getByRole('link', { name: 'Finance' })).toHaveAttribute('href', '/finance');
    expect(screen.getByRole('link', { name: 'Gear' })).toHaveAttribute('href', '/gear');
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Site workflow' })).toHaveAttribute('href', '/admin/workflow');
    act(() => setSignedInHint(true, 'member'));
    expect(screen.queryByRole('link', { name: 'Site workflow' })).not.toBeInTheDocument(); // a guest
    act(() => setSignedInHint(true, 'member', false, false, true));
    expect(screen.getByRole('link', { name: 'Site workflow' })).toBeInTheDocument(); // an MMS member
    act(() => setSignedInHint(true, 'admin'));
    expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
    const accounts = screen.getByRole('link', { name: 'User accounts' });
    expect(accounts).toHaveAttribute('href', '/admin/users');
    expect(screen.getByRole('link', { name: 'Site workflow' })).toHaveAttribute('href', '/admin/workflow');
    expect(screen.getByRole('link', { name: 'Page content' })).toBeInTheDocument();
    act(() => setSignedInHint(false));
  });

  it('puts Chats in the header and the phone menu once signed in', () => {
    setSignedInHint(true, 'member');
    render(<MemoryRouter initialEntries={['/']}><Nav /><BottomNav /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Chats' })).toHaveAttribute('href', '/chat');
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getAllByRole('link', { name: 'Chats' })).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/account/details');
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    act(() => setSignedInHint(false));
    expect(screen.queryByRole('link', { name: 'Chats' })).not.toBeInTheDocument();
  });
});
