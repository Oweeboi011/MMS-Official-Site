import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ChatDock from '../../src/frontend/components/chat/ChatDock';
import type { Message } from '../../src/frontend/data/chat';

const T = Date.UTC(2026, 11, 1, 2, 0);
const msg = (id: string, uid: string, name: string, text: string): Message => ({ id, uid, name, text, at: T, changed: T, edited: false, removed: false, reactions: {} });
const chat = vi.hoisted(() => ({ loadGroupRooms: vi.fn(), loadLatest: vi.fn(), loadChanged: vi.fn(), sendMessage: vi.fn(), editMessage: vi.fn(), removeMessage: vi.fn(), react: vi.fn() }));
vi.mock('../../src/frontend/services/chat', () => chat);
const who = vi.hoisted(() => ({ groups: ['execom'] as string[] }));
vi.mock('../../src/frontend/services/useAccount', () => ({
  useAccount: () => ({ status: 'signedIn', account: { uid: 'me', email: 'me@x.org', role: 'member', emailVerified: true, name: 'Ana Cruz', groups: who.groups } }),
}));

beforeEach(() => {
  Object.values(chat).forEach((f) => f.mockReset());
  chat.loadLatest.mockResolvedValue([msg('1', 'ben', 'Ben Reyes', 'Bus leaves at 9')]);
  chat.loadChanged.mockResolvedValue([]);
  localStorage.clear();
});

describe('ChatDock', () => {
  it('shows a bubble with new chats, opens the list, then one conversation', async () => {
    who.groups = ['execom'];
    chat.loadGroupRooms.mockResolvedValue([]);
    render(<MemoryRouter><ChatDock /></MemoryRouter>);
    const bubble = await screen.findByRole('button', { name: 'Chats, 1 with new messages' });
    fireEvent.click(bubble);
    const panel = screen.getByRole('dialog', { name: 'Chats' });
    expect(within(panel).getByRole('link', { name: 'Full view' })).toHaveAttribute('href', '/account/chat');
    fireEvent.click(within(panel).getByRole('button', { name: /ExeCom/ }));
    expect(await within(panel).findByText('Bus leaves at 9')).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Chats' })); // back to the list
    expect(within(panel).getByRole('heading', { name: 'Chats' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close chats' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  }, 15_000);

  it('shows no bubble to someone in no chat', async () => {
    who.groups = [];
    chat.loadGroupRooms.mockResolvedValue([]);
    const { container } = render(<MemoryRouter><ChatDock /></MemoryRouter>);
    await new Promise((r) => setTimeout(r, 30));
    expect(container).toBeEmptyDOMElement();
  });
});
