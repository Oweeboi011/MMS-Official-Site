import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import AdminStats from '../components/admin/AdminStats';
import { AdminGate } from '../components/admin/RegistrationTable';
import { useAdminList } from '../components/admin/useAdminList';
import { treasury, treasuryCsv, treasuryTotals } from '../data/treasury';
import { downloadCsv } from '../lib/download';
import { recentRegistrations } from '../services/adminRegistrations';
import { peso } from '../lib/peso';


// A climb can have 20+ optional services: past three, fold them so one row doesn't fill the screen.
function Services({ list }: { list: [string, number][] }) {
  const text = list.map(([label, n]) => `${label}: ${n}`);
  if (text.length <= 3) return <>{text.join(' · ') || '—'}</>;
  return <details><summary>{text.length} services</summary>{text.join(' · ')}</details>;
}

function Summary() {
  const { rows, message } = useAdminList(recentRegistrations);
  if (!rows) return <p role="status">{message || 'Loading…'}</p>;
  const climbs = treasury(rows);
  if (!climbs.length) return <p>No registrations yet.</p>;
  const t = treasuryTotals(climbs);
  return (
    <>
      <AdminStats items={[['People', String(t.people)], ['Expected', peso(t.expected)], ['Verified', peso(t.verified)], ['In review', peso(t.inReview), t.inReview > 0], ['Outstanding', peso(t.outstanding), t.outstanding > 0]]} />
      <p><button type="button" className="btn" onClick={() => downloadCsv('treasurer-summary', treasuryCsv(climbs))}>Download CSV</button></p>
      <div className="admin-table card-table">
        <table>
          <caption className="sr-only">Money per climb</caption>
          <thead><tr><th scope="col">Climb</th><th scope="col">People</th><th scope="col">Expected</th><th scope="col">Verified</th><th scope="col">In review</th><th scope="col">Outstanding</th><th scope="col">Optional services</th></tr></thead>
          <tbody>
            {climbs.map((c) => (
              <tr key={c.climbId}>
                <td data-label="Climb"><Link to={`/admin/climbs/${c.climbId}`}>{c.title}</Link><br /><small>{c.date}</small></td>
                <td data-label="People">{c.people}</td>
                <td data-label="Expected">{peso(c.expected)}{c.tba ? ' + TBA' : ''}</td>
                <td data-label="Verified">{peso(c.verified)}</td>
                <td data-label="In review">{peso(c.inReview)}</td>
                <td data-label="Outstanding"><strong className={c.outstanding > 0 ? 'dupe-tag' : undefined}>{peso(c.outstanding)}</strong></td>
                <td data-label="Optional services"><Services list={c.services} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// #155 / #82: for the treasurer. Newest 300 registrations, grouped by climb.
export default function AdminTreasurerPage() {
  return (
    <>
        <PageHero compact eyebrow="Admin" title="Treasurer summary" intro="Expected, verified and outstanding money per climb, and who chose each optional service." image="/images/page-surveys.webp" />
        <main><section className="section page-section"><div className="shell">
          <AdminGate>{() => <Summary />}</AdminGate>
          <p className="climb-muted">Donation pledges sent with fees are included in Expected; they belong to the drive’s beneficiary, not the organization.</p>
        </div></section></main>
    </>
  );
}
