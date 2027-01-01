import DataTable from '../DataTable';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { MyClimb } from '../../data/myClimbs';
import { leadershipSpec } from '../../data/leadershipSpec';
import { detailSteps, joinedLabel, missingOf, type SignInInfo, type UserRow } from '../../data/users';
import { DeleteAccount, SignInAccess } from './AccountForms';
import { setGroups, setMembership, setNickname, updateProfile, userClimbs } from '../../services/users';
import CollectionEditor from '../CollectionEditor';
import MemberRecord from '../MemberRecord';
import MemberDetailsPanel from './MemberDetailsPanel';
import MembershipForm from './MembershipForm';
import { NO_MEMBERSHIP } from '../../data/membership';
import Modal from '../Modal';
import ProfilePhoto from '../ProfilePhoto';
import { EditorSteps, type EditorStep } from './EditorSections';
import GroupBoxes from './GroupBoxes';

type Run = (a: () => Promise<void>) => Promise<boolean>;

// Name and email shown to officers and used in emails. The callable changes the sign-in account and the profile together.
function EditProfile({ user, run, busy }: { user: UserRow; run: Run; busy: boolean }) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [nickname, setNick] = useState(user.nickname ?? '');
  const account = name.trim() !== user.name || email.trim() !== user.email;
  const nick = nickname.trim() !== (user.nickname ?? '');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (account) await updateProfile(user.uid, { name: name.trim(), email: email.trim() });
      if (nick) await setNickname(user.uid, nickname, user.email);
    });
  };
  return (
    <form className="user-edit" onSubmit={submit}>
      <h3 className="fee-group">Edit profile</h3>
      <div className="editor-field"><label htmlFor="ud-name">Name</label><input id="ud-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="editor-field"><label htmlFor="ud-nick">Nickname</label><input id="ud-nick" maxLength={60} value={nickname} onChange={(e) => setNick(e.target.value)} /></div>
      <div className="editor-field"><label htmlFor="ud-email">Email</label><input id="ud-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <button type="submit" className="btn" disabled={busy || !(account || nick)}>Save profile</button>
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

function DetailsWarning({ user }: { user: UserRow }) {
  const missing = missingOf(user);
  return missing.length > 0
    ? <p className="dupe-note" role="status"><strong>Details to verify:</strong> {missing.join(', ')}. Update confirmed information in Account or Membership.</p>
    : null;
}

export default function UserDetail({ user, signIn, self, addedBy, run, busy, message, onClose }: { user: UserRow; signIn?: SignInInfo; self: boolean; addedBy: string; run: Run; busy: boolean; message: string; onClose: () => void }) {
  const [photoBusy, setPhotoBusy] = useState(false);
  const [postsBusy, setPostsBusy] = useState(false);
  const posts = useMemo(() => leadershipSpec(user.uid, user.name || user.email), [user.uid, user.name, user.email]);
  const membership = user.membership ?? NO_MEMBERSHIP;
  const counts = detailSteps(user);
  const steps: EditorStep<ReactNode>[] = [
    { title: 'Account', ...counts.account, fields: [<div key="account">
      <p className="user-sub">{user.email}{self && <span className="you-tag">You</span>}</p>
      <ProfilePhoto uid={user.uid} forMember onBusyChange={setPhotoBusy} />
      <dl className="receipt-grid">
        <div><dt>Joined</dt><dd>{joinedLabel(user.createdAt)}</dd></div>
        <div><dt>Added by</dt><dd>{addedBy}</dd></div>
        {user.role === 'admin' && <div><dt>Can email members</dt><dd>{user.canEmailMembers ? 'Yes' : 'No'}</dd></div>}
      </dl>
      {user.role === 'admin' && <p className="climb-muted">Emailing every member is granted by the owner outside the app (tools/admin/grant-email-members).</p>}
      <EditProfile key={user.uid + user.email + user.name} user={user} run={run} busy={busy} />
      <SignInAccess user={user} signIn={signIn} self={self} run={run} busy={busy} />
      {!self && <div><h3 className="fee-group">Delete this account</h3><p className="climb-muted">For duplicates and test accounts. To only stop them signing in, disable sign-in instead.</p><DeleteAccount user={user} run={run} busy={busy} /></div>}
    </div>] },
    { title: 'Private details', filled: 0, total: 0, missing: [], fields: [<MemberDetailsPanel key="details" uid={user.uid} label={user.name || user.email} />] },
    { title: 'Membership', ...counts.membership, fields: [<MembershipForm key={user.uid + JSON.stringify(user.membership)} value={membership} busy={busy} run={run} onSave={(m) => setMembership(user.uid, m, user.email)} />] },
    { title: 'MMS roles', filled: 0, total: 0, missing: [], fields: [<div key="roles">
      <h3 className="fee-group">Committee access</h3>
      <GroupBoxes user={user} busy={busy} onChange={(groups) => void run(() => setGroups(user.uid, groups, user.email, user.name))} />
      <h3 className="fee-group">Leadership positions and terms</h3>
      <p className="climb-muted">Shown on About → Leadership and on their profile card. A term moves to past officers by itself once its years are over.</p>
      <CollectionEditor spec={posts} onBusyChange={setPostsBusy} />
    </div>] },
    { title: 'Activity', filled: 0, total: 0, missing: [], fields: [<div key="activity"><h3 className="fee-group">Climbs and activity</h3><UserClimbs user={user} /></div>] },
  ];
  const locked = busy || photoBusy || postsBusy;
  return (
    <Modal title={user.name || user.email} onClose={onClose} busy={locked} wide>
      <DetailsWarning user={user} />
      <p className="climb-muted"><Link to={`/admin/audit?target=${encodeURIComponent(user.uid)}`}>Audit log entries for this account</Link></p>
      <EditorSteps steps={steps} renderField={(field) => field} disabled={locked} keepMounted showProgress={false} />
      {message && <p role="status">{message}</p>}
    </Modal>
  );
}
