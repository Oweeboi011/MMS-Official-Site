import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MAX_TEXT, NEAR_LIMIT, arrange, validateText, type Message, type Room } from '../../data/chat';
import type { Account } from '../../services/auth';
import { useChatRoom } from '../../services/useChatRoom';
import MessageItem from './MessageItem';

const NEAR_BOTTOM_PX = 120;

function Composer({ roomName, onSend }: { roomName: string; onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (validateText(text) || busy) return;
    setBusy(true);
    if (await onSend(text)) setText('');
    setBusy(false);
  };
  return (
    <form className="chat-composer" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <label className="sr-only" htmlFor="chat-input">Message {roomName}</label>
      <textarea id="chat-input" rows={1} maxLength={MAX_TEXT} placeholder={`Message ${roomName}`} value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submit(); } }} />
      {text.length >= NEAR_LIMIT && <span className="dupe-tag" role="status">{text.length} / {MAX_TEXT}</span>}
      <button type="submit" className="btn btn-primary" disabled={busy || Boolean(validateText(text))}>Send</button>
    </form>
  );
}

interface Props { room: Room; account: Account; onEditGroup?: () => void; onBack: () => void; onSeen: (newest: Message) => void }

// The open conversation: header, messages (kept scrolled to the newest unless you scrolled up), and the message box.
export default function ChatThread({ room, account, onEditGroup, onBack, onSeen }: Props) {
  const chat = useChatRoom(room.id, account);
  const list = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const [behind, setBehind] = useState(false); // new messages arrived while scrolled up
  const shown = arrange(chat.messages);
  const last = chat.messages.at(-1);
  const newest = last?.id;

  useLayoutEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
    else if (el && newest) setBehind(true);
  }, [newest, chat.loading]);
  const jump = () => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
    stick.current = true;
    setBehind(false);
  };
  useEffect(() => { if (last) onSeen(last); }, [last, onSeen]);

  return (
    <section className="chat-thread" aria-label={`${room.name} chat`}>
      <header className="chat-head">
        <button type="button" className="chip chat-back" onClick={onBack}>Chats</button>
        <div>
          <h2>{room.name}</h2>
          <p>{room.kind === 'committee' ? 'Committee chat' : `Group · ${room.memberUids.length} people`}</p>
        </div>
        {onEditGroup && <button type="button" className="btn" onClick={onEditGroup}>Edit group</button>}
      </header>
      <div className="chat-scroll" ref={list} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX; if (stick.current) setBehind(false); }}>
        {chat.loading && <p role="status" className="chat-empty">Loading messages…</p>}
        {!chat.loading && shown.length === 0 && <p className="chat-empty">No messages yet. Say hello.</p>}
        <ol className="chat-list" aria-live="polite" aria-relevant="additions">
          {shown.map((item) => (
            <MessageItem key={item.message.id} item={item} myUid={account.uid} isAdmin={account.role === 'admin'}
              onReact={chat.toggleReaction} onEdit={chat.edit} onRemove={chat.remove} />
          ))}
        </ol>
      </div>
      {behind && <p className="chat-jump"><button type="button" className="chip" onClick={jump}>New messages · Jump to newest</button></p>}
      {chat.error && <p className="account-message" role="alert">{chat.error}</p>}
      <Composer roomName={room.name} onSend={(text) => { stick.current = true; return chat.send(text); }} />
    </section>
  );
}
