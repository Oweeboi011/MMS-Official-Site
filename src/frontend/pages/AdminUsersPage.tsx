import { useState } from 'react';
import ShowMore, { useShowMore } from '../components/ShowMore';
import { useSearchParams } from 'react-router-dom';
import PageHero from '../components/PageHero';
import { AdminGate } from '../components/admin/RegistrationTable';
import AdminStats from '../components/admin/AdminStats';
import AccountFlags from '../components/admin/AccountFlags';
import { AddAccount } from '../components/admin/AccountForms';
import { GroupsText } from '../components/admin/GroupBoxes';
import UserDetail from '../components/admin/UserDetail';
import { useAdminList } from '../components/admin/useAdminList';
import { addedByLabel, batchCounts, missingOf, searchUsers, signInLabel, sortUsers, userFilter, usersCsv, USER_SORTS, type SignInInfo, type UserRow, type UserSort } from '../data/users';
import { downloadCsv } from '../lib/download';
import { logAudit } from '../services/auditLog';
import { duplicateReasons } from '../data/duplicateAccounts';
import Avatar from '../components/Avatar';
import { batchLabel, isPlaceholderEmail, NO_MEMBERSHIP, STAGES, stageLabel } from '../data/membership';
import { GROUPS } from '../data/contentRights';
import type { Account } from '../services/auth';
import { listUsers, setRole, type SiteRole } from '../services/users';
import { useSignIns } from '../services/useSignIns';
import ConfirmForm from '../components/ConfirmForm';
import Modal from '../components/Modal';
import BatchCounts from '../components/admin/BatchCounts';

const SHOW_MORE: [string, string][] = [
  ...GROUPS.map(([k, n]): [string, string] => [`group:${k}`, `In ${n}`]), ['nogroup', 'No committee or group'],
  ...STAGES.map(([, s]): [string, string] => [`stage:${s}`, s]), ['stage:Guest', 'Guests'], ['stage:Not set', 'Account type not set'],
  ['nobatch', 'No batch yet'], ['nonumber', 'No membership no. yet'],
  ['disabled', 'Sign-in disabled'], ['neversigned', 'Never signed in'], ['unverified', 'Email not verified'],
];

// Name (opens the detail), email and what needs a look: possible duplicate, missing details.
function AccountCell({ user, self, dupe, missing, signIn, onOpen }: { user: UserRow; self: boolean; dupe?: string; missing?: string[]; signIn?: SignInInfo; onOpen: () => void }) {
  return (
    <div className="person-cell">
      <Avatar uid={user.uid} name={user.name || user.email} />
      <span className="user-cell">
        <button type="button" className="link-button" onClick={onOpen}><strong>{user.name || user.email || user.uid}</strong></button>{user.nickname && <small> “{user.nickname}”</small>}{self && <span className="you-tag">You</span>}
        {!isPlaceholderEmail(user.email) && <small>{user.email}</small>}
        {signIn && <small className="climb-muted">{signInLabel(signIn)}</small>}
        <AccountFlags disabled={signIn?.disabled} dupe={dupe} missing={missing} />
      </span>
    </div>
  );
}

// Admin can read every registration and health record (ADR 0021), so granting it asks first, in a dialog.
// Your own role is locked here so an admin can't lock themselves out.
function RoleCell({ user, self, busy, run }: { user: UserRow; self: boolean; busy: boolean; run: (a: () => Promise<void>) => Promise<boolean> }) {
  const [asking, setAsking] = useState(false);
  const set = (role: SiteRole) => setRole(user.uid, role, user.email);
  const pick = (role: SiteRole) => (role === 'admin' ? setAsking(true) : void run(() => set(role)));
  const close = () => setAsking(false);
  return (
    <>
      <label className="sr-only" htmlFor={`role-${user.uid}`}>Role for {user.email}</label>
      <select id={`role-${user.uid}`} value={asking ? 'admin' : user.role} disabled={busy || self || asking} onChange={(e) => pick(e.target.value as SiteRole)}>
        <option value="member">Standard</option>
        <option value="contributor">Contributor</option>
        <option value="admin" disabled={!user.groups.length}>Admin</option>
      </select>
      {asking && (
        <Modal title={`Make ${user.name || user.email} an admin?`} narrow busy={busy} onClose={close}>
          <ConfirmForm label="Make admin" busy={busy} run={run} action={() => set('admin')} close={close}>
            <p>They will see every registration, including health details.</p>
          </ConfirmForm>
        </Modal>
      )}
    </>
  );
}

// Members only; a member with no number yet shows a dash (it is also flagged under Missing details when full-fledged).
const memberNoLabel = (u: UserRow) => (u.membership?.accountType === 'member' && u.membership.memberNo) || '—';

// Each number shows the accounts behind it.
type Tile = [string, string, boolean, string];
function tiles(rows: UserRow[], filterFor: (show: string) => (u: UserRow) => boolean, signIns: Map<string, SignInInfo>): Tile[] {
  const tile = (label: string, show: string, alert = false): Tile => {
    const n = rows.filter(filterFor(show)).length;
    return [label, String(n), alert && n > 0, show ? `?show=${encodeURIComponent(show)}` : '?'];
  };
  return [
    tile('Accounts', ''), tile('Admins', 'admin'), tile('Contributors', 'contributor'), tile('Standard', 'member'), tile('MMS members', 'members'),
    tile('Possible duplicates', 'dupes', true), tile('Missing details', 'missing', true),
    ...(signIns.size ? [tile('Sign-in disabled', 'disabled', true)] : []), // once sign-in details load (admins)
  ];
}

function Users({ admin }: { admin: Account }) {
  const { rows, message, busy, run: runAll } = useAdminList(listUsers);
  const [rowUid, setRowUid] = useState(''); // Users #16: a row's result shows on that row
  const signIns = useSignIns(rows);
  const runOn = (uid: string) => (work: () => Promise<void>) => { setRowUid(uid); return runAll(work); };
  const run = runOn('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<UserSort>('name');
  const page = useShowMore();
  const [params, setParams] = useSearchParams();
  const openUid = params.get('open') ?? ''; // ?open=<uid>: the Members profile's "Edit account" lands on this detail
  const show = params.get('show') ?? ''; // in the address, so a view can be shared and Back works
  const setParam = (key: string, value: string) => setParams((p) => {
    p.delete(key);
    if (value) p.set(key, value);
    return p;
  }, { replace: true, state: { keepScroll: true } });
  const setOpenUid = (uid: string) => setParam('open', uid);
  const setShow = (key: string) => setParam('show', key);
  if (!rows) return <p role="status">{message || 'Loading accounts…'}</p>;
  const dupes = duplicateReasons(rows);
  const missing = new Map(rows.map((u) => [u.uid, missingOf(u)] as const).filter(([, m]) => m.length > 0));
  const filterFor = (key: string) => userFilter(key, dupes, missing, signIns);
  const shown = sortUsers(searchUsers(rows, q).filter(filterFor(show)), sort);
  const open: UserRow | undefined = rows.find((u) => u.uid === openUid);
  const batches = batchCounts(rows);
  return (
    <>
      <AdminStats items={tiles(rows, filterFor, signIns)} />
      <BatchCounts counts={batches} onPick={setShow} />
      <div className="admin-filterbar">
        <div className="editor-field filter-wide"><label htmlFor="user-search">Search</label><input id="user-search" type="search" placeholder="Name, email, membership no. or batch" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="editor-field"><label htmlFor="user-role">Show</label>
          <select id="user-role" value={show} onChange={(e) => setShow(e.target.value)}><option value="">All accounts</option><option value="admin">Admins</option><option value="contributor">Contributors</option><option value="member">Standard</option><option value="members">MMS members</option><option value="dupes">Possible duplicates</option><option value="missing">Missing details</option>{SHOW_MORE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}{batches.filter((c) => c.batch).map((c) => <option key={c.batch} value={`batch:${c.batch}`}>Batch {c.batch}</option>)}</select>
        </div>
        <div className="editor-field"><label htmlFor="user-sort">Sort by</label>
          <select id="user-sort" value={sort} onChange={(e) => setSort(e.target.value as UserSort)}>{USER_SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <div className="filter-actions"><AddAccount run={run} busy={busy} rows={rows} /><button type="button" className="btn" disabled={!shown.length} onClick={() => { downloadCsv('accounts', usersCsv(shown, signIns)); void logAudit({ action: 'accounts exported', targetType: 'user', targetId: 'accounts', targetLabel: 'Accounts CSV', details: `${shown.length} rows` }); }}>Download CSV ({shown.length})</button></div>
      </div>
      {message && !shown.some((u) => u.uid === rowUid) && <p role="status">{message}</p>}
      {shown.length === 0 && <p role="status">No account matches. Clear the search or show All accounts.</p>}
      <div className="admin-table">
        <table>
          <thead><tr><th scope="col">Account</th><th scope="col">Role</th><th scope="col">Groups</th><th scope="col">Stage</th><th scope="col">Batch</th><th scope="col">Membership no.</th></tr></thead>
          <tbody>
            {shown.slice(0, page.limit).map((u) => (
              <tr key={u.uid} className={dupes.has(u.uid) ? 'is-dupe' : undefined}>
                <td><AccountCell user={u} self={u.uid === admin.uid} dupe={dupes.get(u.uid)} missing={missing.get(u.uid)} signIn={signIns.get(u.uid)} onOpen={() => setOpenUid(u.uid)} /></td>
                <td><RoleCell user={u} self={u.uid === admin.uid} busy={busy} run={runOn(u.uid)} />{message && rowUid === u.uid && <><br /><small role="status">{message}</small></>}</td>
                <td><GroupsText user={u} /></td>
                <td>{stageLabel(u.membership ?? NO_MEMBERSHIP)}</td>
                <td>{batchLabel(u.membership ?? NO_MEMBERSHIP)}</td>
                <td>{memberNoLabel(u)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ShowMore shown={Math.min(page.limit, shown.length)} total={shown.length} onMore={page.more} />
      <p className="climb-muted">Click a name to edit their details, membership, groups and leadership positions, or to delete the account. Contributors run climbs. Admins must be in BOT, ExeCom or TCom, and see every registration, including health details. You can&apos;t change your own role or delete your own account.</p>
      {open && <UserDetail user={open} signIn={signIns.get(open.uid)} self={open.uid === admin.uid} addedBy={addedByLabel(open, rows)} run={run} busy={busy} message={message} onClose={() => setOpenUid('')} />}
    </>
  );
}

// #135 / #81: who has an account, and who is an admin.
export default function AdminUsersPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Accounts and roles" intro="Everyone with a site account, and who can manage the site." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate>{(admin) => <Users admin={admin} />}</AdminGate>
      </div></section></main>
    </>
  );
}
