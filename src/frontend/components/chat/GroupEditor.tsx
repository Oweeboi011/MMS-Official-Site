import { useEffect, useState } from 'react';
import { validateGroup, type Room } from '../../data/chat';
import type { UserRow } from '../../data/users';
import { listUsers } from '../../services/users';
import Modal from '../Modal';

interface Props { group: Room | null; onSave: (input: { id?: string; name: string; memberUids: string[] }) => Promise<void>; onDelete: (id: string) => Promise<void>; onClose: () => void }

const label = (u: UserRow) => u.name || u.email;

function PeoplePicker({ picked, onToggle, onError }: { picked: string[]; onToggle: (uid: string) => void; onError: (msg: string) => void }) {
  const [people, setPeople] = useState<UserRow[] | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    listUsers().then((u) => setPeople(u.sort((a, b) => label(a).localeCompare(label(b)))), () => onError('Could not load the people list.'));
  }, [onError]);
  const shown = (people ?? []).filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <fieldset className="chat-people">
      <legend>People ({picked.length} picked)</legend>
      <label className="sr-only" htmlFor="grp-search">Search people</label>
      <input id="grp-search" type="search" placeholder="Search by name or email" value={q} onChange={(e) => setQ(e.target.value)} />
      {people === null ? <p role="status">Loading people…</p> : (
        <ul>
          {shown.map((u) => (
            <li key={u.uid}><label><input type="checkbox" checked={picked.includes(u.uid)} onChange={() => onToggle(u.uid)} /> {label(u)}</label></li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

function DeleteGroup({ name, onDelete }: { name: string; onDelete: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return confirming
    ? <button type="button" className="btn btn-dark" onClick={onDelete}>Yes, delete {name}</button>
    : <button type="button" className="btn" onClick={() => setConfirming(true)}>Delete group</button>;
}

// Admins make a group chat and pick who is in it, from every account.
export default function GroupEditor({ group, onSave, onDelete, onClose }: Props) {
  const [name, setName] = useState(group?.name ?? '');
  const [picked, setPicked] = useState<string[]>(group?.memberUids ?? []);
  const [error, setError] = useState('');
  const toggle = (uid: string) => setPicked((p) => (p.includes(uid) ? p.filter((x) => x !== uid) : [...p, uid]));
  const save = async () => {
    const problem = validateGroup(name, picked);
    if (problem) { setError(problem); return; }
    try { await onSave({ id: group?.id, name, memberUids: picked }); onClose(); } catch { setError('Could not save the group.'); }
  };
  const remove = (id: string) => onDelete(id).then(onClose, () => setError('Could not delete the group.'));

  return (
    <Modal title={group ? `Edit ${group.name}` : 'New group chat'} onClose={onClose}>
      <form className="register-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="editor-field"><label htmlFor="grp-name">Group name *</label><input id="grp-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></div>
        <PeoplePicker picked={picked} onToggle={toggle} onError={setError} />
        {error && <p className="account-message" role="alert">{error}</p>}
        <div className="editor-actions">
          <button type="submit" className="btn btn-primary">{group ? 'Save group' : 'Create group'}</button>
          {group && <DeleteGroup name={group.name} onDelete={() => void remove(group.id)} />}
        </div>
      </form>
    </Modal>
  );
}
