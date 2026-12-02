import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminStats from '../components/admin/AdminStats';
import { AdminGate } from '../components/admin/RegistrationTable';
import PageHero from '../components/PageHero';
import { buildDirectory, directoryCsv, filterDirectory, type DirectoryRow, type DirectoryView } from '../data/memberDirectory';
import { downloadCsv } from '../lib/download';
import { listUsers, memberActivity } from '../services/users';

const VIEWS: [DirectoryView, string][] = [['all', 'All accounts'], ['members', 'MMS members'], ['officers', 'Climb officers']];

function useDirectory() {
  const [rows, setRows] = useState<DirectoryRow[] | null>(null);
  const [capped, setCapped] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    Promise.all([listUsers(), memberActivity()]).then(([users, a]) => {
      if (!live) return;
      setRows(buildDirectory(users, a.regs, a.climbs));
      setCapped(a.capped);
    }, (e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, []);
  return { rows, capped, error };
}

// A count that opens to the list of climbs behind it.
function ClimbList({ items }: { items: { climbId: string; title: string; date: string; note?: string }[] }) {
  if (!items.length) return <>0</>;
  return (
    <details>
      <summary>{items.length}</summary>
      <ul>{items.map((c, i) => <li key={c.climbId + i}>{c.climbId ? <Link to={`/admin/climbs/${c.climbId}`}>{c.title}</Link> : c.title}{c.date && ` · ${c.date}`}{c.note && ` · ${c.note}`}</li>)}</ul>
    </details>
  );
}

function Directory() {
  const { rows, capped, error } = useDirectory();
  const [text, setText] = useState('');
  const [view, setView] = useState<DirectoryView>('all');
  if (error) return <p role="alert">Couldn’t load: {error}</p>;
  if (!rows) return <p role="status">Loading members…</p>;
  const shown = filterDirectory(rows, { text, view });
  return (
    <>
      {capped && <p role="note" className="climb-notice">More registrations or climbs than this page reads at once: some counts may be short.</p>}
      <AdminStats items={[['Accounts', String(rows.length)], ['MMS members', String(rows.filter((r) => r.member).length)], ['Led a climb', String(rows.filter((r) => r.officerOn.length).length)]]} />
      <div className="admin-filterbar">
        <div className="editor-field filter-wide"><label htmlFor="dir-search">Search name or email</label><input id="dir-search" type="search" value={text} onChange={(e) => setText(e.target.value)} /></div>
        <div className="editor-field"><label htmlFor="dir-view">Show</label>
          <select id="dir-view" value={view} onChange={(e) => setView(e.target.value as DirectoryView)}>{VIEWS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <div className="filter-actions"><button type="button" className="btn" disabled={!shown.length} onClick={() => downloadCsv('members', directoryCsv(shown))}>Download CSV ({shown.length})</button></div>
      </div>
      <div className="admin-table">
        <table>
          <caption className="sr-only">Members with their role, climbs joined and climbs led</caption>
          <thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Stage</th><th scope="col">Batch</th><th scope="col">Climbs joined</th><th scope="col">Officer on</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.uid}>
                <th scope="row">{r.name}<br /><small>{r.email}</small></th>
                <td>{r.role}</td><td>{r.stage}</td><td>{r.batch}</td>
                <td><ClimbList items={r.joined} /></td>
                <td><ClimbList items={r.officerOn.map((c) => ({ ...c, note: c.role }))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="climb-muted">Joined = confirmed climbs that are over, no-shows left out. Officer on = climbs that list the person as an officer with their account linked.</p>
    </>
  );
}

// Owner ask 2026-12-03: one list of everyone with role, membership, climbs joined and climbs led.
export default function AdminMembersPage() {
  return (
    <>
      <PageHero compact crumb={{ to: '/admin', label: 'Admin' }} eyebrow="Admin" title="Members" intro="Everyone with their role, batch, climbs joined and climbs they led." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate>{() => <Directory />}</AdminGate>
      </div></section></main>
    </>
  );
}
