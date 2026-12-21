import { useState, type FormEvent } from 'react';
import { existingMatch, type UserRow } from '../../data/users';
import { createAccount, deleteAccount } from '../../services/users';

type Run = (a: () => Promise<void>) => Promise<boolean>;

// #135: create an account for someone (e.g. a walk-in who wants to see their climbs).
// Behind a button so the form isn't always open above the table; a name is required and look-alikes need a second click.
export function AddAccount({ run, busy, rows }: { run: Run; busy: boolean; rows: UserRow[] }) {
  const [open, setOpen] = useState(false);
  const [overrule, setOverrule] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const at = email.trim().indexOf('@');
    if (at < 1 || !email.trim().slice(at + 1).includes('.')) return setNote('Enter a valid email.');
    if (!name.trim()) return setNote('Enter their full name.');
    const match = existingMatch(rows, email, name);
    if (match && overrule !== match.uid) {
      setOverrule(match.uid);
      return setNote(`Looks like an existing account: ${match.name || match.email} (${match.email}). Press Add account again to create it anyway.`);
    }
    let sent = true;
    const ok = await run(async () => { sent = (await createAccount(email, name)).emailSent; });
    if (!ok) return;
    setNote(sent ? 'Account created; a welcome email with a set-password link was sent.' : 'Account created. The welcome email isn’t set up yet: tell them to use “Forgot password” on the sign-in page.');
    setEmail('');
    setName('');
    setOverrule('');
    setOpen(false);
  };
  if (!open) return <p><button type="button" className="btn" onClick={() => setOpen(true)}>Add an account</button>{note && <span role="status"> {note}</span>}</p>;
  return (
    <form className="admin-filterbar" onSubmit={(e) => void submit(e)} noValidate>
      <div className="editor-field filter-wide"><label htmlFor="new-email">New account email</label><input id="new-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div className="editor-field"><label htmlFor="new-name">Name</label><input id="new-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <button type="submit" className="btn" disabled={busy}>Add account</button>
      <button type="button" className="link-button" onClick={() => { setOpen(false); setNote(''); setOverrule(''); }}>Cancel</button>
      {note && <p role="status">{note}</p>}
    </form>
  );
}

// Two clicks; never your own account (the callable refuses it too).
export function DeleteAccount({ user, run, busy }: { user: UserRow; run: Run; busy: boolean }) {
  const [confirm, setConfirm] = useState(false);
  if (!confirm) return <button type="button" className="link-button" disabled={busy} onClick={() => setConfirm(true)}>Delete</button>;
  return (
    <>
      <button type="button" className="chip" disabled={busy} onClick={() => void run(() => deleteAccount(user.uid))}>Confirm delete {user.email}</button>
      {' '}<button type="button" className="link-button" onClick={() => setConfirm(false)}>Keep</button>
    </>
  );
}
