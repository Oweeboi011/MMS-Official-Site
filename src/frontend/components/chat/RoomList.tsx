import { useState } from 'react';
import { orderRooms, previewText, type Room } from '../../data/chat';
import type { RoomPreviews } from '../../services/useRoomPreviews';
import Avatar from '../Avatar';

const FIND_AFTER = 5; // a find box only once the list is long
const WHEN = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });

// Each chat with its newest message, time and a dot when something is new. Used by the Chats page and the chat pop-up.
export default function RoomList({ rooms, openId, myUid, previews, onOpen }: { rooms: Room[]; openId: string; myUid: string; previews: RoomPreviews; onOpen: (id: string) => void }) {
  const [text, setText] = useState('');
  if (rooms.length === 0) return <p className="chat-empty">You’re not in any chat yet. Committee members get their committee’s chat; admins can add you to a group.</p>;
  const shown = orderRooms(rooms, (id) => previews.last[id]?.at ?? 0, (id) => previews.unread(id, myUid), text);
  return (
    <>
    {rooms.length > FIND_AFTER && <label className="chat-find"><span className="sr-only">Find a chat</span><input type="search" placeholder="Find a chat" value={text} onChange={(e) => setText(e.target.value)} /></label>}
    {shown.length === 0 && <p className="chat-empty">No chat matches.</p>}
    <ul className="chat-rooms">
      {shown.map((r) => {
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
    </>
  );
}
