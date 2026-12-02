import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { committeeRooms, type Message, type Room } from '../../data/chat';
import type { Account } from '../../services/auth';
import { loadGroupRooms } from '../../services/chat';
import { useAccount } from '../../services/useAccount';
import { useRoomPreviews } from '../../services/useRoomPreviews';
import ChatThread from './ChatThread';
import RoomList from './RoomList';

const OPEN_MS = 30_000;
const CLOSED_MS = 120_000; // just the badge: fewer reads while the pop-up is shut

function Dock({ account }: { account: Account }) {
  const [open, setOpen] = useState(false);
  const [roomId, setRoomId] = useState('');
  const [groups, setGroups] = useState<Room[]>([]);
  useEffect(() => { loadGroupRooms(account).then(setGroups, () => setGroups([])); }, [account]);
  const rooms = [...committeeRooms({ uid: account.uid, role: account.role, groups: account.groups ?? [] }), ...groups];
  const previews = useRoomPreviews(rooms, open ? OPEN_MS : CLOSED_MS);
  const { markRead } = previews;
  const seen = useCallback((newest: Message) => { if (roomId) markRead(roomId, newest); }, [roomId, markRead]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  if (rooms.length === 0) return null; // not in any chat: no bubble
  const room = rooms.find((r) => r.id === roomId);
  const unread = rooms.filter((r) => previews.unread(r.id, account.uid)).length;
  const label = unread ? `Chats, ${unread} with new messages` : 'Chats';
  return (
    <div className="chat-dock">
      {open && (
        <div className="chat-dock-panel" role="dialog" aria-label="Chats">
          {room ? <ChatThread key={room.id} room={room} account={account} onBack={() => setRoomId('')} onSeen={seen} /> : (
            <>
              <div className="chat-side-head">
                <h2>Chats</h2>
                <Link to="/account/chat">Full view</Link>
              </div>
              <RoomList rooms={rooms} openId="" myUid={account.uid} previews={previews} onOpen={setRoomId} />
            </>
          )}
        </div>
      )}
      <button type="button" className="chat-dock-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close chats' : label}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M21 12a8 8 0 0 1-11.8 7L4 20.5 5.4 16A8 8 0 1 1 21 12z" />}
        </svg>
        {!open && unread > 0 && <span className="chat-dock-badge" aria-hidden="true">{unread}</span>}
      </button>
    </div>
  );
}

// Messenger-style pop-up on every page: a bubble bottom right, your chats and one conversation in a small window.
export default function ChatDock() {
  const state = useAccount();
  return state.status === 'signedIn' ? <Dock key={state.account.uid} account={state.account} /> : null;
}
