import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { committeeRooms, previewText, type Message, type Room } from '../../data/chat';
import type { Account } from '../../services/auth';
import { deleteGroup, loadGroupRooms, saveGroup } from '../../services/chat';
import { useRoomPreviews } from '../../services/useRoomPreviews';
import Avatar from '../Avatar';
import ChatThread from './ChatThread';
import GroupEditor from './GroupEditor';

const WHEN = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });

function RoomList({ rooms, openId, myUid, previews, onOpen }: { rooms: Room[]; openId: string; myUid: string; previews: ReturnType<typeof useRoomPreviews>; onOpen: (id: string) => void }) {
  if (rooms.length === 0) return <p className="chat-empty">You’re not in any chat yet. Committee members get their committee’s chat; admins can add you to a group.</p>;
  return (
    <ul className="chat-rooms">
      {rooms.map((r) => {
        const last = previews.last[r.id];
        const unread = previews.unread(r.id, myUid);
        return (
          <li key={r.id}>
            <button type="button" className={`chat-room${r.id === openId ? ' is-open' : ''}${unread ? ' is-unread' : ''}`} aria-current={r.id === openId ? 'true' : undefined} onClick={() => onOpen(r.id)}>
              <Avatar uid={r.id} name={r.name} size="large" photo={false} />
              <span className="chat-room-text">
                <strong>{r.name}</strong>
                <span>{previewText(r, last, myUid)}</span>
              </span>
              {last && <span className="chat-room-when">{WHEN.format(last.at)}</span>}
              {unread && <span className="chat-dot"><span className="sr-only">New messages</span></span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// Messenger-style: chat list on the left, the open conversation on the right (one at a time on phones).
export default function ChatWorkspace({ account }: { account: Account }) {
  const isAdmin = account.role === 'admin';
  const [groups, setGroups] = useState<Room[]>([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Room | 'new' | null>(null);
  const [params, setParams] = useSearchParams();
  const rooms = [...committeeRooms({ uid: account.uid, role: account.role, groups: account.groups ?? [] }), ...groups];
  const previews = useRoomPreviews(rooms);
  const openId = params.get('room') ?? '';
  const open = rooms.find((r) => r.id === openId);

  const reload = useCallback(() => loadGroupRooms(account).then(setGroups, () => setError('Could not load your group chats.')), [account]);
  useEffect(() => { void reload(); }, [reload]);
  const markRead = previews.markRead;
  const seen = useCallback((newest: Message) => { if (openId) markRead(openId, newest); }, [openId, markRead]);
  const go = (id: string) => setParams(id ? { room: id } : {});
  const box = useRef<HTMLDivElement>(null);
  // On a phone the chat fills the screen; bring its message box above the bottom nav when a chat opens.
  useEffect(() => { if (openId && window.matchMedia?.('(max-width: 759px)').matches) box.current?.scrollIntoView?.({ block: 'end' }); }, [openId]);

  return (
    <div ref={box} className={`chat${open ? ' has-open' : ''}`}>
      <aside className="chat-side" aria-label="Chats">
        <div className="chat-side-head">
          <h2>Chats</h2>
          {isAdmin && <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>New group</button>}
        </div>
        {error && <p className="account-message" role="alert">{error}</p>}
        <RoomList rooms={rooms} openId={openId} myUid={account.uid} previews={previews} onOpen={go} />
      </aside>
      {open
        ? <ChatThread key={open.id} room={open} account={account} onEditGroup={isAdmin && open.kind === 'group' ? () => setEditing(open) : undefined} onBack={() => go('')} onSeen={seen} />
        : <section className="chat-thread chat-pick"><p className="chat-empty">Pick a chat to start.</p></section>}
      {editing && (
        <GroupEditor group={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSave={async (input) => { const id = await saveGroup(account, input); await reload(); go(id); }}
          onDelete={async (id) => { await deleteGroup(id); await reload(); go(''); }} />
      )}
    </div>
  );
}
