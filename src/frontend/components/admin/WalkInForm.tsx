import { useState, type FormEvent } from 'react';
import { emptyWalkIn, walkInProblem, type WalkIn } from '../../data/adminRegistrations';
import Modal from '../Modal';
import AccountSelect, { accounts } from './AccountSelect';

interface Props { busy: boolean; canPickAccount: boolean; run: (a: () => Promise<void>) => Promise<boolean>; add: (w: WalkIn) => Promise<void> }

// Register someone for this climb (old app: Add Participant): a site account (member or guest with an account), or a
// walk-in with no account. Picking an account fills the name and email; it then sees the climb in My climbs.
export default function WalkInForm({ busy, canPickAccount, run, add }: Props) {
  const [open, setOpen] = useState(false);
  const [w, setW] = useState<WalkIn>(emptyWalkIn);
  const [problem, setProblem] = useState('');
  const set = <K extends keyof WalkIn>(k: K, v: WalkIn[K]) => setW((x) => ({ ...x, [k]: v }));
  const close = () => { setW(emptyWalkIn()); setProblem(''); setOpen(false); };
  const pick = (uid: string, name: string) => {
    void accounts().then((list) => {
      const email = list.find((u) => u.uid === uid)?.email ?? '';
      setW((x) => ({ ...x, uid, name: uid ? name : x.name, email: uid ? email : x.email }));
    });
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const p = walkInProblem(w);
    setProblem(p ?? '');
    if (p) return;
    // run() reports failures behind the modal; keep the reason here too.
    const ok = await run(() => add(w).catch((err: Error) => { setProblem(`Not saved: ${err.message}`); throw err; }));
    if (ok) close();
  };
  const text = (k: 'name' | 'mobile' | 'email' | 'cash' | 'notes', label: string) => (
    <div className="editor-field"><label htmlFor={`wi-${k}`}>{label}</label><input id={`wi-${k}`} value={w[k]} disabled={k !== 'cash' && k !== 'notes' && k !== 'mobile' && Boolean(w.uid)} onChange={(e) => set(k, e.target.value)} /></div>
  );
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>Register a member or guest</button>
      {open && (
        <Modal title="Register a member or guest" onClose={close} busy={busy}>
          <form className="register-form" onSubmit={(e) => void submit(e)} noValidate>
            {canPickAccount && (
              <div className="editor-field">
                <label htmlFor="wi-account">Site account</label>
                <AccountSelect id="wi-account" label="Site account" value={w.uid} disabled={busy} onChange={pick} />
                <small className="climb-muted">Leave on No account for a walk-in; link them to an account later.</small>
              </div>
            )}
            {text('name', 'Name *')}
            {text('email', 'Email')}
            {text('mobile', 'Mobile')}
            <div className="editor-field">
              <label htmlFor="wi-type">Joining as</label>
              <select id="wi-type" value={w.memberType} onChange={(e) => set('memberType', e.target.value as WalkIn['memberType'])}><option value="joiner">Guest</option><option value="member">MMS member</option></select>
            </div>
            <div className="editor-field">
              <label htmlFor="wi-status">Status</label>
              <select id="wi-status" value={w.status} onChange={(e) => set('status', e.target.value as WalkIn['status'])}><option>confirmed</option><option>pending</option><option>waitlisted</option></select>
            </div>
            {text('cash', 'Cash received (₱, optional)')}
            {text('notes', 'Notes')}
            {problem && <p role="alert" className="field-error">{problem}</p>}
            <button type="submit" className="btn btn-primary" disabled={busy}>Register</button>
          </form>
        </Modal>
      )}
    </>
  );
}
