import { useState, type FormEvent } from 'react';
import { existingMatch, signInLabel, type SignInInfo, type UserRow } from '../../data/users';
import { createAccount, deleteAccount, setDisabled } from '../../services/users';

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

// Says what goes (as functions/shared/accountDeletion.js does) and asks for the email typed; never your own account.
export function DeleteAccount({ user, run, busy }: { user: UserRow; run: Run; busy: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState('');
  if (!confirm) return <button type="button" className="link-button" disabled={busy} onClick={() => setConfirm(true)}>Delete</button>;
  const id = `del-${user.uid}`;
  return (
    <span className="admin-refund" role="group" aria-label={`Delete ${user.email}`}>
      <span>Deleting removes their sign-in and profile, saved details and photos, health and contact details on their registrations, uploaded climb files and notifications. Their tasks become unassigned. Registrations and payments stay for the records. This can&apos;t be undone.</span>
      <label htmlFor={id}>Type {user.email} to confirm</label>
      <input id={id} value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
      <button type="button" className="chip" disabled={busy || typed.trim().toLowerCase() !== user.email.toLowerCase()} onClick={() => void run(() => deleteAccount(user.uid))}>Delete account</button>
      <button type="button" className="link-button" onClick={() => { setConfirm(false); setTyped(''); }}>Keep</button>
    </span>
  );
}

// Users #14 (owner 2026-12-21): stop someone signing in without deleting anything; a second click confirms.
export function SignInAccess({ user, signIn, self, run, busy }: { user: UserRow; signIn?: SignInInfo; self: boolean; run: Run; busy: boolean }) {
  const [confirm, setConfirm] = useState(false);
  if (!signIn) return null;
  const next = !signIn.disabled;
  return (
    <div className="register-section">
      <p className="climb-muted">{signInLabel(signIn)}{signIn.disabled ? ' · sign-in disabled' : ''}</p>
      {!self && !confirm && <button type="button" className="chip" disabled={busy} onClick={() => setConfirm(true)}>{next ? 'Disable sign-in' : 'Allow sign-in again'}</button>}
      {confirm && (
        <p role="alert">{next ? `${user.name || user.email} will be signed out and can't sign in until allowed again. Their records stay.` : 'They can sign in again.'}{' '}
          <button type="button" className="chip" disabled={busy} onClick={() => { setConfirm(false); void run(() => setDisabled(user.uid, next)); }}>{next ? 'Yes, disable' : 'Yes, allow'}</button>{' '}
          <button type="button" className="link-button" onClick={() => setConfirm(false)}>Cancel</button>
        </p>
      )}
    </div>
  );
}
