import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ContactReach from '../components/ContactReach';
import PageHero from '../components/PageHero';
import { AdminGate } from '../components/admin/RegistrationTable';
import { useAdminList } from '../components/admin/useAdminList';
import ContactsDirectoryEditor from '../components/admin/ContactsDirectoryEditor';
import { CONTACT_ROLES, DIRECTORY_ID, contactDirectory, contactsCsv, filterContacts } from '../data/climbContacts';
import { loadAllContacts } from '../services/climbContacts';
import { downloadCsv } from '../lib/download';

function Contacts() {
  const { rows: sheets, message, run, busy } = useAdminList(loadAllContacts);
  const [text, setText] = useState('');
  const [role, setRole] = useState('');
  const all = useMemo(() => contactDirectory(sheets ?? []), [sheets]);
  if (!sheets) return <p role="status">{message || 'Loading…'}</p>;
  const shown = filterContacts(all, text, role);
  const own = sheets.find((s) => s.climbId === DIRECTORY_ID)?.rows ?? [];
  return (
    <>
      <ContactsDirectoryEditor initial={own} run={run} busy={busy} />
      {message && <p role="status">{message}</p>}
      <div className="admin-filterbar">
        <label>Search <input type="search" value={text} placeholder="Name, number, place, notes or climb" onChange={(e) => setText(e.target.value)} /></label>
        <label>Role <select value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option>{CONTACT_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}</select></label>
        <button type="button" className="chip" disabled={!shown.length} onClick={() => downloadCsv('MMS contacts', contactsCsv(shown))}>Download CSV</button>
      </div>
      <p role="status" className="climb-muted">{shown.length} of {all.length} contacts.</p>
      {shown.length ? (
        <div className="admin-table card-table">
          <table>
            <caption className="sr-only">Contacts from every climb</caption>
            <thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Mobile / link</th><th scope="col">Mountain / place</th><th scope="col">Notes</th><th scope="col">Climbs</th></tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={`${c.name}|${c.mobile}`}>
                  <td data-label="Name">{c.name}</td>
                  <td data-label="Role">{c.role}</td>
                  <td data-label="Mobile / link"><ContactReach value={c.mobile} /></td>
                  <td data-label="Mountain / place">{c.place || '—'}</td>
                  <td data-label="Notes">{c.notes || '—'}</td>
                  <td data-label="Climbs">{c.climbs.length ? c.climbs.map((x, i) => <span key={x.climbId}>{i > 0 && ', '}<Link to={`/admin/climbs/${x.climbId}`}>{x.title}</Link></span>) : 'Reference'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>{all.length ? 'No contacts match.' : 'No contacts saved yet. Add them above, or in the Contacts panel on a climb’s admin page.'}</p>}
    </>
  );
}

// Reference contacts plus those saved on every climb, in one place (third-party numbers: never public).
export default function AdminContactsPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Contacts" intro="Tourism / LGU offices, guides, homestays and transport: kept here for future climbs, plus those saved on each climb." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate allow={(a) => a.role === 'admin' || a.role === 'contributor'}>{() => <Contacts />}</AdminGate>
        <p className="climb-muted">Contacts saved on a climb are edited on that climb’s admin page. For MMS use only: don’t share these numbers outside the club.</p>
      </div></section></main>
    </>
  );
}
