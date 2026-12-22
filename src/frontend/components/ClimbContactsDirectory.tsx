import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CONTACT_ROLES, DIRECTORY_ID, contactDirectory, contactsCsv, filterContacts, groupByRole } from '../data/climbContacts';
import { downloadCsv } from '../lib/download';
import { loadAllContacts } from '../services/climbContacts';
import { useAccount } from '../services/useAccount';
import ContactReach from './ContactReach';
import SignInForm from './SignInForm';
import ContactRowActions from './admin/ContactRowActions';
import ContactsDirectoryEditor from './admin/ContactsDirectoryEditor';
import { useAdminList } from './admin/useAdminList';

const groupId = (role: string) => `ct-${role.toLowerCase().replace(/[^a-z]+/g, '-')}`;

function Contacts({ canEdit }: { canEdit: boolean }) {
  const { rows: sheets, message, run, busy } = useAdminList(loadAllContacts);
  const [text, setText] = useState('');
  const [role, setRole] = useState('');
  const all = useMemo(() => contactDirectory(sheets ?? []), [sheets]);
  if (!sheets) return <p role="status">{message || 'Loading…'}</p>;
  const shown = filterContacts(all, text, role);
  const own = sheets.find((s) => s.climbId === DIRECTORY_ID)?.rows ?? [];
  return (
    <>
      {canEdit && <ContactsDirectoryEditor key={JSON.stringify(own)} initial={own} run={run} busy={busy} />}
      {message && <p role="status">{message}</p>}
      <div className="admin-filterbar">
        <label>Search <input type="search" value={text} placeholder="Name, number, place, notes or climb" onChange={(e) => setText(e.target.value)} /></label>
        <label>Role <select value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option>{CONTACT_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}</select></label>
        <button type="button" className="chip" disabled={!shown.length} onClick={() => downloadCsv('MMS contacts', contactsCsv(shown))}>Download CSV</button>
      </div>
      <p role="status" className="climb-muted">{shown.length} of {all.length} contacts.</p>
      {shown.length ? groupByRole(shown).map((g) => (
        <section key={g.role} aria-labelledby={groupId(g.role)}>
          <h3 id={groupId(g.role)}>{g.role} ({g.items.length})</h3>
          <div className="admin-table card-table">
            <table>
              <caption className="sr-only">{g.role} contacts</caption>
              <thead><tr><th scope="col">Name</th><th scope="col">Mobile / link</th><th scope="col">Mountain / place</th><th scope="col">Notes</th><th scope="col">Climbs</th>{canEdit && <th scope="col">Actions</th>}</tr></thead>
              <tbody>
                {g.items.map((c) => (
                  <tr key={c.key}>
                    <td data-label="Name">{c.name}</td>
                    <td data-label="Mobile / link"><ContactReach value={c.mobile} /></td>
                    <td data-label="Mountain / place">{c.place || '—'}</td>
                    <td data-label="Notes">{c.notes || '—'}</td>
                    <td data-label="Climbs">{c.climbs.length ? c.climbs.map((x, k) => <span key={x.climbId}>{k > 0 && ', '}<Link to={canEdit ? `/admin/climbs/${x.climbId}` : `/climbs/${x.climbId}`}>{x.title}</Link></span>) : 'Reference'}</td>
                    {canEdit && <td data-label="Actions"><ContactRowActions entry={c} sheets={sheets} run={run} busy={busy} /></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )) : <p>{all.length ? 'No contacts match.' : 'No contacts saved yet.'}</p>}
    </>
  );
}

// LGU, guides, porters, transport, DENR… for every climb. Admins and contributors edit; MMS members read (rules); third-party numbers: never public.
export default function ClimbContactsDirectory() {
  const state = useAccount();
  if (state.status === 'loading') return <p role="status">Checking your sign-in…</p>;
  if (state.status !== 'signedIn') return <div className="register-shell"><p>Climb contacts are for MMS members. Sign in to see them.</p><SignInForm /></div>;
  const a = state.account;
  const canEdit = a.role === 'admin' || a.role === 'contributor';
  if (!canEdit && a.membership?.accountType !== 'member') return <p>Climb contacts are for MMS members. Ask an admin to mark your account as a member.</p>;
  return (
    <>
      <Contacts canEdit={canEdit} />
      <p className="climb-muted">{canEdit ? 'Edit and Delete change a contact everywhere it is saved (reference list and climbs). ' : ''}For MMS use only: don’t share these numbers outside the club.</p>
    </>
  );
}
