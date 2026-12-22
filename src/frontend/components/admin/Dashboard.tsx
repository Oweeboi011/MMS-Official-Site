import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AdminReg } from '../../data/adminRegistrations';
import { PAST_GROUPS, groupByStatus, needsYou, searchRows, pastNotCompleted, waitlistedTotal, type DashboardData, type DashboardRow, type NeedsItem } from '../../data/dashboardModel';
import { loadDashboard } from '../../services/dashboard';
import AdminStats from './AdminStats';
import { recentInquiries } from '../../services/inquiry';
import Skeleton from '../Skeleton';

function slotsLabel(left: number | undefined) {
  if (left === undefined) return '—';
  return left <= 0 ? <span className="dupe-tag">Full</span> : `${left} left`;
}

// The first thing an admin sees: what to act on, each one tap from its filtered list.
function NeedsYou({ items }: { items: NeedsItem[] }) {
  if (!items.length) return <p className="climb-muted" role="status">All clear: nothing needs you right now.</p>;
  return (
    <section aria-labelledby="needs-you">
      <h3 className="admin-subhead" id="needs-you">Needs you</h3>
      <ul className="climb-notices">{items.map((i) => <li key={i.label}><Link to={i.to}><strong>{i.count}</strong> {i.label} <span aria-hidden="true">→</span></Link></li>)}</ul>
    </section>
  );
}

function ClimbTable({ rows }: { rows: DashboardRow[] }) {
  return (
    <div className="admin-table card-table">
      <table>
        <thead><tr><th scope="col">Climb</th><th scope="col">Date</th><th scope="col">Slots</th><th scope="col" title="Confirmed · Pending · Unpaid">Reg. (C · P · U)</th><th scope="col">To review</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows.map(({ climb, confirmed, pending, waitlisted, unpaid, toReview, fee }) => (
            <tr key={climb.id}>
              <td data-label="Climb"><Link to={`/admin/climbs/${climb.id}`}>{climb.title || 'Untitled'}</Link><br /><small>{[climb.type, climb.location].filter(Boolean).join(' · ')} · {fee}</small></td>
              <td data-label="Date">{climb.dates || '—'}</td>
              <td data-label="Slots">{slotsLabel(climb.slotsLeft)}</td>
              <td data-label="Confirmed · Pending · Unpaid">{confirmed} · {pending} · {unpaid}{waitlisted > 0 && <small> (+{waitlisted} waitlisted)</small>}</td>
              <td data-label="To review">{toReview ? <strong className="dupe-tag">{toReview}</strong> : 0}</td>
              <td className="row-links"><Link to={`/admin/climbs/${climb.id}?tab=registrations`}>Registrations</Link> <Link to={`/climbs/${climb.id}`}>View page</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Recent({ regs }: { regs: AdminReg[] }) {
  if (!regs.length) return null;
  return (
    <>
      <h3 className="admin-subhead">Recent registrations</h3>
      <div className="admin-table card-table">
        <table>
          <thead><tr><th scope="col">Participant</th><th scope="col">Climb</th><th scope="col">Status</th><th scope="col">Payment</th><th scope="col">Registered</th></tr></thead>
          <tbody>
            {regs.map((r) => (
              <tr key={r.id}>
                <td data-label="Participant">{r.name}<br /><small>{r.memberType}</small></td>
                <td data-label="Climb"><Link to={`/admin/climbs/${r.climbId}`}>{r.title}</Link></td>
                <td data-label="Status"><span className={`status-chip is-${r.status}`}>{r.statusLabel}</span></td>
                <td data-label="Payment">{r.paymentLabel}</td>
                <td data-label="Registered">{r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' }) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p><Link className="btn" to="/admin/registrations">See all registrations →</Link></p>
    </>
  );
}

// #151: what needs attention: headline totals, every climb by status with its counts, and the newest registrations.
export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [inquiries, setInquiries] = useState<{ recent: number; open: number } | null>(null);
  useEffect(() => { recentInquiries().then(setInquiries, () => setInquiries(null)); }, []); // a hint; the tile hides on failure
  useEffect(() => {
    let live = true;
    loadDashboard().then((r) => { if (live) setData(r); }, (e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, []);
  if (error) return <p role="alert">Couldn’t load the dashboard: {error}</p>;
  if (!data) return <Skeleton label="Loading climbs…" rows={4} />;
  const { totals, rows: all, recent } = data;
  const rows = searchRows(all, text);
  const waitlisted = waitlistedTotal(all);
  const stale = pastNotCompleted(all);
  return (
    <>
      <NeedsYou items={needsYou(totals, stale, inquiries?.open ?? null)} />
      <AdminStats items={[
        ['Climbs', String(totals.climbs)],
        ['Registrations', String(totals.registrations), false, '/admin/registrations'],
        ['Awaiting payment review', String(totals.toReview), totals.toReview > 0, '/admin/registrations?payment=submitted'],
        ['Unpaid registrations', String(totals.unpaid), false, '/admin/registrations?payment=unpaid'],
        ['Pending confirmation', String(totals.pending), false, '/admin/registrations?status=pending'],
        ['Waitlisted', String(waitlisted), false, '/admin/registrations?status=waitlisted'],
        ...(inquiries === null ? [] : [['Membership inquiries (30 days)', String(inquiries.recent), inquiries.open > 0, '/admin/site-content?tab=inquiries'] as [string, string, boolean, string]]),
      ]} />
      {stale.length > 0 && (
        <p className="dupe-tag" role="note" id="past-due">
          Past their dates but not marked Completed: {stale.map((r, i) => <span key={r.climb.id}>{i > 0 && ', '}<Link to={`/admin/climbs/${r.climb.id}`}>{r.climb.title}</Link></span>)}. The site marks them Completed at 9 a.m. the day after; set them now (or Cancelled) to start the post-climb report sooner.
        </p>
      )}
      {all.length > 0 && <div className="editor-field filter-wide"><label htmlFor="dash-search">Find a climb (title, place or type)</label><input id="dash-search" type="search" value={text} onChange={(e) => setText(e.target.value)} /></div>}
      {!all.length && <p>No climbs yet. Add one in Climbs below.</p>}
      {all.length > 0 && !rows.length && <p>No climbs match.</p>}
      {groupByStatus(rows).map((g) => (PAST_GROUPS.includes(g.status)
        ? <details key={g.status} className="register-section"><summary><strong>{g.label}</strong> ({g.rows.length})</summary><ClimbTable rows={g.rows} /></details>
        : <section key={g.status}><h3 className="admin-subhead">{g.label} ({g.rows.length})</h3><ClimbTable rows={g.rows} /></section>))}
      <Recent regs={recent} />
    </>
  );
}
