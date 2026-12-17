import { useSearchParams } from 'react-router-dom';
import AdminOnly from '../components/admin/AdminOnly';
import CollectionTabs from '../components/admin/CollectionTabs';
import Dashboard from '../components/admin/Dashboard';
import { climbsSpec } from '../data/climbSchema';
import { releaseNotesSpec } from '../data/releaseNotes';

// Admin home = the Climbs tab: upcoming climbs at a glance, then the climb and release-note editors.
function Climbs() {
  const [params] = useSearchParams();
  return (
    <>
      <p className="climb-muted">Upcoming climbs with slots and payments waiting for review. Open a climb for its registrants, payments, walk-ins and climb-day sheet.</p>
      <Dashboard />
      <h2 className="admin-subhead">Edit climbs and release notes</h2>
      <CollectionTabs specs={[climbsSpec, releaseNotesSpec]} label="Open Climbs collections" initialId={params.get('edit') ?? undefined} />
    </>
  );
}

export default function AdminPage() {
  return <AdminOnly title="Admin" intro="Run Open Climbs and keep the website’s content up to date."><Climbs /></AdminOnly>;
}
