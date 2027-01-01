import { useSearchParams } from 'react-router-dom';
import AdminOnly from '../components/admin/AdminOnly';
import CollectionTabs from '../components/admin/CollectionTabs';
import Dashboard from '../components/admin/Dashboard';
import { climbsSpecFor } from '../data/climbSchema';
import { releaseNotesSpec } from '../data/releaseNotes';
import { runsClimbs } from '../data/contentRights';
import { useAccount } from '../services/useAccount';

// Admin home = the Climbs tab: upcoming climbs at a glance, then the climb and release-note editors.
function Climbs() {
  const [params] = useSearchParams();
  const state = useAccount();
  const admin = state.status === 'signedIn' && state.account.role === 'admin';
  return (
    <>
      <p className="climb-muted">Upcoming climbs with slots and payments waiting for review. Open a climb for its registrants, payments, walk-ins and climb-day sheet.</p>
      <Dashboard />
      <h2 className="admin-subhead">{admin ? 'Edit climbs and release notes' : 'Edit climbs'}</h2>
      <CollectionTabs specs={admin ? [climbsSpecFor(true), releaseNotesSpec] : [climbsSpecFor(false)]} label="Open Climbs collections" initialId={params.get('edit') ?? undefined} />
    </>
  );
}

export default function AdminPage() {
  return <AdminOnly title="Admin" intro="Run Open Climbs and keep the website’s content up to date." allow={runsClimbs}><Climbs /></AdminOnly>;
}
