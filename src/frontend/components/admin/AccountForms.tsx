import { useState, type FormEvent } from 'react';
import { existingMatch, signInLabel, type SignInInfo, type UserRow } from '../../data/users';
import { createAccount, deleteAccount, setDisabled } from '../../services/users';
import ConfirmForm from '../ConfirmForm';
import Modal from '../Modal';
import ModalButton from '../ModalButton';
import ConfirmButton from '../ConfirmButton';

type Run = (a: () => Promise<void>) => Promise<boolean>;

// #135: create an account for someone (e.g. a walk-in who wants to see their climbs).
// In a pop-up; a name is required and look-alikes need a second click.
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
    const ok = await run(async () => {
      try { sent = (await createAccount(email, name)).emailSent; } catch (e) { setNote(`Not added: ${(e as Error).message}`); throw e; }
    });
    if (!ok) return;
    setNote(sent ? 'Account created; a welcome email with a set-password link was sent.' : 'Account created. The welcome email isn’t set up yet: tell them to use “Forgot password” on the sign-in page.');
    setEmail('');
    setName('');
    setOverrule('');
    setOpen(false);
  };
  const close = () => { setOpen(false); setNote(''); setOverrule(''); };
  return (
    <>
      {!open && note && <span role="status">{note}</span>}
      <button type="button" className="btn btn-primary" onClick={() => { setNote(''); setOpen(true); }}>Add an account</button>
      {open && (
        <Modal title="Add an account" busy={busy} onClose={close}>
          <form className="editor-form" onSubmit={(e) => void submit(e)} noValidate>
            <p className="climb-muted">They get an email with a link to set their password.</p>
            <div className="editor-field"><label htmlFor="new-name">Name</label><input id="new-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="editor-field"><label htmlFor="new-email">New account email</label><input id="new-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            {note && <p role="status">{note}</p>}
            <div className="editor-actions"><button type="submit" className="btn btn-primary" disabled={busy}>Add account</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}

interface DeleteProps { user: UserRow; run: Run; busy: boolean }

const plain = (s: string) => s.trim().replace(/\s+/g, ' ');

// Says what goes (as functions/shared/accountDeletion.js does) and asks for the email typed.
function DeleteForm({ user, run, busy, close }: DeleteProps & { close: () => void }) {
  const [typed, setTyped] = useState('');
  const id = `del-${user.uid}`;
  const phrase = plain(user.email) || plain(user.name) || user.uid; // an account without an email still needs something typed
  return (
    <ConfirmForm label="Delete account" keep="Keep account" ready={plain(typed).toLowerCase() === phrase.toLowerCase()} busy={busy} run={run} action={() => deleteAccount(user.uid)} close={close}>
      <p>Deleting removes their sign-in and profile, saved details and photos, health and contact details on their registrations, uploaded climb files and notifications. Their tasks become unassigned. Registrations and payments stay for the records.</p>
      <p><strong>This can&apos;t be undone.</strong></p>
      <div className="editor-field"><label htmlFor={id}>Type {phrase} to confirm</label><input id={id} value={typed} autoComplete="off" disabled={busy} onChange={(e) => setTyped(e.target.value)} /></div>
    </ConfirmForm>
  );
}

// The page never offers this for your own account.
export function DeleteAccount(props: DeleteProps) {
  const { user, busy } = props;
  return <ModalButton label="Delete" title={`Delete ${user.name || user.email || 'this account'}?`} disabled={busy} busy={busy}>{(close) => <DeleteForm {...props} close={close} />}</ModalButton>;
}

// Users #14 (owner 2026-12-21): stop someone signing in without deleting anything.
export function SignInAccess({ user, signIn, self, run, busy }: { user: UserRow; signIn?: SignInInfo; self: boolean; run: Run; busy: boolean }) {
  if (!signIn) return null;
  const next = !signIn.disabled;
  const who = user.name || user.email;
  return (
    <div className="register-section">
      <p className="climb-muted">{signInLabel(signIn)}{signIn.disabled ? ' · sign-in disabled' : ''}</p>
      {!self && (
        <ConfirmButton label={next ? 'Disable sign-in' : 'Allow sign-in again'} title={next ? `Disable sign-in for ${who}?` : `Let ${who} sign in again?`} confirm={next ? 'Yes, disable' : 'Yes, allow'} disabled={busy} run={run} action={() => setDisabled(user.uid, next)}>
          <p>{next ? `${who} will be signed out and can’t sign in until allowed again. Their records stay.` : 'They can sign in again.'}</p>
        </ConfirmButton>
      )}
    </div>
  );
}
