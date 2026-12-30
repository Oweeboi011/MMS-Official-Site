import Avatar from '../components/Avatar';
import { useState } from 'react';
import PageHero from '../components/PageHero';
import { AdminGate } from '../components/admin/RegistrationTable';
import { useAdminList } from '../components/admin/useAdminList';
import { GROUPS, type Group } from '../data/contentRights';
import { addCandidates, committeesCsv, membersOf } from '../data/committeeMembers';
import { batchLabel, NO_MEMBERSHIP } from '../data/membership';
import { downloadCsv } from '../lib/download';
import type { UserRow } from '../data/users';
import { listUsers, setGroups } from '../services/users';
import ConfirmButton from '../components/ConfirmButton';

const whoIs = (u: UserRow) => u.name || u.email;

const option = (u: UserRow) => <option key={u.uid} value={u.uid}>{whoIs(u)}{u.name ? ` (${u.email})` : ''}</option>;

function AddMember({ group, label, users, busy, onAdd }: { group: Group; label: string; users: UserRow[]; busy: boolean; onAdd: (u: UserRow) => void }) {
  const [uid, setUid] = useState('');
  const [text, setText] = useState('');
  const { members, others } = addCandidates(users, group, text);
  const all = [...members, ...others];
  return (
    <form className="committee-add" onSubmit={(e) => { e.preventDefault(); const u = all.find((c) => c.uid === uid); if (u) { onAdd(u); setUid(''); setText(''); } }}>
      <label>
        <span className="sr-only">Find a person to add to {label}</span>
        <input type="search" value={text} placeholder="Find by name, nickname or email" disabled={busy} onChange={(e) => { setText(e.target.value); setUid(''); }} />
      </label>
      <label>
        <span className="sr-only">Add a person to {label}</span>
        <select value={uid} onChange={(e) => setUid(e.target.value)} disabled={busy || all.length === 0}>
          <option value="">{all.length ? `Add someone to ${label}…` : 'Nobody matches'}</option>
          {members.length > 0 && <optgroup label="MMS members">{members.map(option)}</optgroup>}
          {others.length > 0 && <optgroup label="Guests and accounts without a type">{others.map(option)}</optgroup>}
        </select>
      </label>
      <button type="submit" className="btn" disabled={busy || !uid}>Add to {label}</button>
    </form>
  );
}

function MemberLine({ u }: { u: UserRow }) {
  const m = u.membership ?? NO_MEMBERSHIP;
  return (
    <span>
      <Avatar uid={u.uid} name={whoIs(u)} /> {whoIs(u)}
      <span className="climb-muted">{m.accountType === 'member' ? ` · Batch ${batchLabel(m)}` : ''}{u.name ? ` · ${u.email}` : ''}</span>
      {m.accountType !== 'member' && <span className="dupe-tag"> ⚠ Not an MMS member</span>}
    </span>
  );
}

function Committee({ group, label, users, busy, run }: { group: Group; label: string; users: UserRow[]; busy: boolean; run: (a: () => Promise<void>) => Promise<boolean> }) {
  const members = membersOf(users, group);
  return (
    <section className="committee-box" aria-label={label}>
      <h2>{label} <span className="climb-muted">({members.length})</span></h2>
      {members.length === 0 && <p className="climb-muted">Nobody yet.</p>}
      <ul className="committee-members">
        {members.map((u) => (
          <li key={u.uid}>
            <MemberLine u={u} />
            <ConfirmButton className="link-button" label="Remove" name={`Remove ${whoIs(u)} from ${label}`} title={`Remove ${whoIs(u)} from ${label}?`} confirm="Remove from committee" disabled={busy} run={run} action={() => setGroups(u.uid, u.groups.filter((g) => g !== group), u.email, u.name)}><p>They lose what {label} can see and do on the site. You can add them back any time.</p></ConfirmButton>
          </li>
        ))}
      </ul>
      <AddMember group={group} label={label} users={users} busy={busy} onAdd={(u) => void run(() => setGroups(u.uid, [...u.groups, group], u.email, u.name))} />
    </section>
  );
}

function Committees() {
  const { rows, message, busy, run } = useAdminList(listUsers);
  if (!rows) return <p role="status">{message || 'Loading…'}</p>;
  return (
    <>
      {message && <p role="status">{message}</p>}
      <p><button type="button" className="btn" onClick={() => downloadCsv('MMS committees', committeesCsv(rows))}>Download CSV</button></p>
      <p className="climb-muted">A committee's members can use the task tracker, and are the first names offered as task owners for that committee. Admins can also assign tasks to anyone.</p>
      <div className="committee-grid">
        {GROUPS.map(([group, label]) => (
          <Committee key={group} group={group} label={label} users={rows} busy={busy} run={run} />
        ))}
      </div>
    </>
  );
}

// Add or remove people from BOT, ExeCom and TCom, committee by committee (the same groups as Accounts and roles).
export default function AdminCommitteesPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Committee members" intro="Who is in BOT, ExeCom and TCom. Add or remove people here; it changes the same groups as Accounts and roles." image="/images/page-bmc.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate>{() => <Committees />}</AdminGate>
      </div></section></main>
    </>
  );
}
