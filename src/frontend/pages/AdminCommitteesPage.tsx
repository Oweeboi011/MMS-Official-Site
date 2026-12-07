import { useState } from 'react';
import PageHero from '../components/PageHero';
import PersonAvatar from '../components/PersonAvatar';
import { AdminGate } from '../components/admin/RegistrationTable';
import { useAdminList } from '../components/admin/useAdminList';
import { GROUPS, type Group } from '../data/contentRights';
import { membersOf, nonMembersOf } from '../data/committeeMembers';
import type { UserRow } from '../data/users';
import { listUsers, setGroups } from '../services/users';

const whoIs = (u: UserRow) => u.name || u.email;

function AddMember({ label, candidates, busy, onAdd }: { label: string; candidates: UserRow[]; busy: boolean; onAdd: (u: UserRow) => void }) {
  const [uid, setUid] = useState('');
  return (
    <form className="committee-add" onSubmit={(e) => { e.preventDefault(); const u = candidates.find((c) => c.uid === uid); if (u) { onAdd(u); setUid(''); } }}>
      <label>
        <span className="sr-only">Add a person to {label}</span>
        <select value={uid} onChange={(e) => setUid(e.target.value)} disabled={busy || candidates.length === 0}>
          <option value="">{candidates.length ? `Add someone to ${label}…` : 'Everyone is already in'}</option>
          {candidates.map((u) => <option key={u.uid} value={u.uid}>{whoIs(u)}{u.name ? ` (${u.email})` : ''}</option>)}
        </select>
      </label>
      <button type="submit" className="btn" disabled={busy || !uid}>Add to {label}</button>
    </form>
  );
}

function Committee({ group, label, users, busy, onChange }: { group: Group; label: string; users: UserRow[]; busy: boolean; onChange: (u: UserRow, groups: string[]) => void }) {
  const members = membersOf(users, group);
  return (
    <section className="committee-box" aria-label={label}>
      <h2>{label} <span className="climb-muted">({members.length})</span></h2>
      {members.length === 0 && <p className="climb-muted">Nobody yet.</p>}
      <ul className="committee-members">
        {members.map((u) => (
          <li key={u.uid}>
            <span><PersonAvatar uid={u.uid} name={whoIs(u)} /> {whoIs(u)}{u.name && <span className="climb-muted"> · {u.email}</span>}</span>
            <button type="button" className="link-button" disabled={busy} aria-label={`Remove ${whoIs(u)} from ${label}`} onClick={() => onChange(u, u.groups.filter((g) => g !== group))}>Remove</button>
          </li>
        ))}
      </ul>
      <AddMember label={label} candidates={nonMembersOf(users, group)} busy={busy} onAdd={(u) => onChange(u, [...u.groups, group])} />
    </section>
  );
}

function Committees() {
  const { rows, message, busy, run } = useAdminList(listUsers);
  if (!rows) return <p role="status">{message || 'Loading…'}</p>;
  return (
    <>
      {message && <p role="status">{message}</p>}
      <p className="climb-muted">A committee's members can use the task tracker, and are the first names offered as task owners for that committee. Admins can also assign tasks to anyone.</p>
      <div className="committee-grid">
        {GROUPS.map(([group, label]) => (
          <Committee key={group} group={group} label={label} users={rows} busy={busy}
            onChange={(u, groups) => void run(() => setGroups(u.uid, groups, u.email, u.name))} />
        ))}
      </div>
    </>
  );
}

// Add or remove people from BOT, ExeCom and TCom, committee by committee (the same groups as Accounts and roles).
export default function AdminCommitteesPage() {
  return (
    <>
      <PageHero compact crumb={{ to: '/admin', label: 'Admin' }} eyebrow="Admin" title="Committee members" intro="Who is in BOT, ExeCom and TCom. Add or remove people here; it changes the same groups as Accounts and roles." image="/images/page-bmc.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate>{() => <Committees />}</AdminGate>
      </div></section></main>
    </>
  );
}
