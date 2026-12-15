import DataTable from '../DataTable';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { MyClimb } from '../../data/myClimbs';
import { joinedLabel, type UserRow } from '../../data/users';
import { setMembership, updateProfile, userClimbs } from '../../services/users';
import MemberRecord from '../MemberRecord';
import MemberDetailsPanel from './MemberDetailsPanel';
import MembershipForm from './MembershipForm';
import { NO_MEMBERSHIP } from '../../data/membership';
import Modal from '../Modal';
import ProfilePhoto from '../ProfilePhoto';

type Run = (a: () => Promise<void>) => Promise<boolean>;

// Name and email shown to officers and used in emails. The callable changes the sign-in account and the profile together.
function EditProfile({ user, run, busy }: { user: UserRow; run: Run; busy: boolean }) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const changed = name.trim() !== user.name || email.trim() !== user.email;
  const submit = (e: FormEvent) => { e.preventDefault(); void run(() => updateProfile(user.uid, { name: name.trim(), email: email.trim() })); };
  return (
    <form className="user-edit" onSubmit={submit}>
      <h3 className="fee-group">Edit profile</h3>
      <div className="editor-field"><label htmlFor="ud-name">Name</label><input id="ud-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="editor-field"><label htmlFor="ud-email">Email</label><input id="ud-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <button type="submit" className="btn" disabled={busy || !changed}>Save profile</button>
    </form>
  );
}

// Membership record and registrations; also on the trainee tracker's detail.
export function UserClimbs({ user }: { user: UserRow }) {
  const [rows, setRows] = useState<MyClimb[] | null>(null);
  useEffect(() => { void userClimbs(user.uid).then(setRows, () => setRows([])); }, [user.uid]);
  return (
    <>
      <MemberRecord role={user.role} groups={user.groups} membership={user.membership} rows={rows} />
      <ClimbTable rows={rows} />
    </>
  );
}

function ClimbTable({ rows }: { rows: MyClimb[] | null }) {
  if (!rows) return <p role="status">Loading climbs…</p>;
  if (!rows.length) return <p className="climb-muted">No registrations yet.</p>;
  return (
    <DataTable caption="Registrations" head={['Climb', 'Date', 'Status']}>
      {rows.map((r) => <tr key={r.id}><th scope="row"><Link to={`/admin/climbs/${r.climbId}`}>{r.title}</Link></th><td>{r.date}</td><td>{r.statusLabel}</td></tr>)}
    </DataTable>
  );
}

export default function UserDetail({ user, self, addedBy, run, busy, onClose }: { user: UserRow; self: boolean; addedBy: string; run: Run; busy: boolean; onClose: () => void }) {
  return (
    <Modal title={user.name || user.email} onClose={onClose}>
      <p className="user-sub">{user.email}{self && <span className="you-tag">You</span>}</p>
      <ProfilePhoto uid={user.uid} forMember />
      <dl className="receipt-grid">
        <div><dt>Joined</dt><dd>{joinedLabel(user.createdAt)}</dd></div>
        <div><dt>Added by</dt><dd>{addedBy}</dd></div>
        {user.role === 'admin' && <div><dt>Can email members</dt><dd>{user.canEmailMembers ? 'Yes' : 'No'}</dd></div>}
      </dl>
      {user.role === 'admin' && <p className="climb-muted">Emailing every member is granted by the owner outside the app (tools/admin/grant-email-members).</p>}
      <MemberDetailsPanel uid={user.uid} label={user.name || user.email} />
      <MembershipForm key={user.uid + JSON.stringify(user.membership)} value={user.membership ?? NO_MEMBERSHIP} busy={busy} run={run} onSave={(m) => setMembership(user.uid, m, user.email)} />
      <EditProfile key={user.uid + user.email + user.name} user={user} run={run} busy={busy} />
      <h3 className="fee-group">Climbs and activity</h3>
      <UserClimbs user={user} />
    </Modal>
  );
}
