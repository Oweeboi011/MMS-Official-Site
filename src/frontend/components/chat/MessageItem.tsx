import { useState } from 'react';
import { REACTIONS, reactionCounts, validateText, type Message, type Reaction, type ShownMessage } from '../../data/chat';
import Avatar from '../Avatar';
import ConfirmButton from '../ConfirmButton';

const TIME = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });

type OnReact = (m: Message, emoji: Reaction) => void;
interface Props {
  item: ShownMessage; myUid: string; isAdmin: boolean;
  onReact: OnReact; onEdit: (id: string, text: string) => void; onRemove: (m: Message) => void;
}

function EditBox({ message, onSave, onCancel }: { message: Message; onSave: (text: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(message.text);
  const problem = validateText(text);
  return (
    <form className="chat-edit" onSubmit={(e) => { e.preventDefault(); if (!problem) onSave(text); }}>
      <label className="sr-only" htmlFor={`edit-${message.id}`}>Edit message</label>
      <textarea id={`edit-${message.id}`} value={text} rows={2} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }} />
      <div className="chat-edit-actions">
        <button type="submit" className="btn btn-primary" disabled={Boolean(problem)}>Save</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Bubble({ message }: { message: Message }) {
  if (message.removed) return <p className="chat-bubble is-removed">Message removed</p>;
  return <p className="chat-bubble">{message.text}{message.edited && <span className="chat-edited"> (edited)</span>}</p>;
}

function Reactions({ message, myUid, onReact }: { message: Message; myUid: string; onReact: OnReact }) {
  const counts = reactionCounts(message.reactions, myUid);
  if (counts.length === 0) return null;
  return (
    <div className="chat-reactions">
      {counts.map((c) => (
        <button key={c.emoji} type="button" className={c.mine ? 'chat-reaction is-mine' : 'chat-reaction'} aria-pressed={c.mine}
          aria-label={`${c.emoji} ${c.count}${c.mine ? ', yours: remove' : ''}`} onClick={() => onReact(message, c.emoji as Reaction)}>
          {c.emoji} {c.count}
        </button>
      ))}
    </div>
  );
}

function Actions({ message, mine, canRemove, onEdit, onRemove, onReact, myUid }: {
  message: Message; mine: boolean; canRemove: boolean; myUid: string; onEdit: () => void; onRemove: () => void; onReact: OnReact;
}) {
  const [picking, setPicking] = useState(false);
  return (
    <>
      <div className="chat-actions">
        <button type="button" className="chat-action" aria-expanded={picking} onClick={() => setPicking((v) => !v)}>React</button>
        {mine && <button type="button" className="chat-action" onClick={onEdit}>Edit</button>}
        {canRemove && <ConfirmButton className="chat-action" label="Remove" title="Remove this message?" confirm="Remove message" action={async () => onRemove()}><p>Everyone in the chat will see “Message removed” instead.</p></ConfirmButton>}
      </div>
      {picking && (
        <div className="chat-picker" role="group" aria-label="Pick a reaction">
          {REACTIONS.map((e) => (
            <button key={e} type="button" aria-pressed={message.reactions[myUid] === e} onClick={() => { onReact(message, e); setPicking(false); }}>{e}</button>
          ))}
        </div>
      )}
    </>
  );
}

// One message: mine on the right, others on the left, each with the sender's photo (or initials), then reactions and actions.
export default function MessageItem({ item, myUid, isAdmin, onReact, onEdit, onRemove }: Props) {
  const { message: m, showHeader, dayLabel } = item;
  const [editing, setEditing] = useState(false);
  const mine = m.uid === myUid;
  const avatar = showHeader ? <Avatar uid={m.uid} name={m.name} /> : <span className="chat-avatar-gap" aria-hidden="true" />;
  return (
    <li className={`chat-msg${mine ? ' is-mine' : ''}${showHeader ? ' has-header' : ''}`}>
      {dayLabel && <p className="chat-day"><span>{dayLabel}</span></p>}
      <div className="chat-row">
        {avatar}
        <div className="chat-col">
          {showHeader && <p className="chat-meta">{mine ? 'You' : m.name} · <time dateTime={new Date(m.at).toISOString()}>{TIME.format(m.at)}</time></p>}
          {editing
            ? <EditBox message={m} onCancel={() => setEditing(false)} onSave={(text) => { onEdit(m.id, text); setEditing(false); }} />
            : <Bubble message={m} />}
          <Reactions message={m} myUid={myUid} onReact={onReact} />
          {!m.removed && !editing && (
            <Actions message={m} mine={mine} canRemove={mine || isAdmin} myUid={myUid} onReact={onReact} onEdit={() => setEditing(true)} onRemove={() => onRemove(m)} />
          )}
        </div>
      </div>
    </li>
  );
}
