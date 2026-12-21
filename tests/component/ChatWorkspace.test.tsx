import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ChatWorkspace from '../../src/frontend/components/chat/ChatWorkspace';
import type { Message } from '../../src/frontend/data/chat';

const T = Date.UTC(2026, 11, 1, 2, 0);
const msg = (id: string, uid: string, name: string, text: string, extra: Partial<Message> = {}): Message =>
  ({ id, uid, name, text, at: T, changed: T, edited: false, removed: false, reactions: {}, ...extra });
const chat = vi.hoisted(() => ({
  loadGroupRooms: vi.fn(), loadLatest: vi.fn(), loadChanged: vi.fn(), sendMessage: vi.fn(), editMessage: vi.fn(), removeMessage: vi.fn(), react: vi.fn(),
  saveGroup: vi.fn(), deleteGroup: vi.fn(),
}));
vi.mock('../../src/frontend/services/chat', () => chat);

const me = { uid: 'me', email: 'me@x.org', role: 'member', emailVerified: true, name: 'Ana Cruz', groups: ['execom'] };
const renderAt = (url: string) => render(<MemoryRouter initialEntries={[url]}><ChatWorkspace account={me} /></MemoryRouter>);

beforeEach(() => {
  Object.values(chat).forEach((f) => f.mockReset());
  chat.loadGroupRooms.mockResolvedValue([{ id: 'g1', name: 'Pulag team', kind: 'group', memberUids: ['me', 'ben'] }]);
  chat.loadLatest.mockResolvedValue([msg('1', 'ben', 'Ben Reyes', 'Bus leaves at 9', { reactions: { me: '👍' } }), msg('2', 'me', 'Ana Cruz', 'See you there')]);
  chat.loadChanged.mockResolvedValue([]);
  chat.sendMessage.mockResolvedValue(undefined);
  chat.react.mockResolvedValue(undefined);
});

describe('ChatWorkspace', () => {
  it('lists my committee chat and my groups, with the last message', async () => {
    renderAt('/chat');
    expect(await screen.findByText('Pulag team')).toBeInTheDocument();
    expect(screen.getByText('ExeCom')).toBeInTheDocument();
    expect(screen.queryByText('TCom')).toBeNull();
    expect(await screen.findAllByText('Ben: Bus leaves at 9')).not.toHaveLength(0);
    expect(screen.queryByText('New group')).toBeNull(); // admins only
  }, 15_000);

  it('opens a chat, shows bubbles and reactions, and sends with Enter', async () => {
    renderAt('/chat?room=g1');
    const thread = await screen.findByRole('region', { name: 'Pulag team chat' });
    expect(await within(thread).findByText('Bus leaves at 9')).toBeInTheDocument();
    expect(within(thread).getByRole('button', { name: '👍 1, yours: remove' })).toHaveAttribute('aria-pressed', 'true');
    const mine = within(thread).getByText('See you there').closest('.chat-msg') as HTMLElement;
    expect(mine.querySelector('.chat-row > .board-avatar')).toHaveTextContent('AC'); // my own picture (or initials) beside my message
    const box = within(thread).getByLabelText('Message Pulag team');
    fireEvent.change(box, { target: { value: 'On my way' } });
    await act(async () => { fireEvent.keyDown(box, { key: 'Enter' }); });
    expect(chat.sendMessage).toHaveBeenCalledWith('g1', me, 'On my way');
    expect(box).toHaveValue('');
  });

  it('takes my reaction off when I press it again', async () => {
    renderAt('/chat?room=g1');
    fireEvent.click(await screen.findByRole('button', { name: '👍 1, yours: remove' }));
    expect(chat.react).toHaveBeenCalledWith('g1', '1', 'me', null);
  });

  it('shows a length counter when a message nears the limit', async () => {
    renderAt('/chat?room=g1');
    const box = await screen.findByLabelText('Message Pulag team');
    fireEvent.change(box, { target: { value: 'x'.repeat(1850) } });
    expect(screen.getByText('1850 / 2000')).toBeInTheDocument();
    fireEvent.change(box, { target: { value: 'short' } });
    expect(screen.queryByText(/\/ 2000/)).toBeNull();
  });
});
