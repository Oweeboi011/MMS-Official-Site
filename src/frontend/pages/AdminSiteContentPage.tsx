import AdminOnly from '../components/admin/AdminOnly';
import CollectionTabs from '../components/admin/CollectionTabs';
import { siteCollections } from '../data/siteSchemas';

export default function AdminSiteContentPage() {
  return (
    <AdminOnly title="Site content" intro="What visitors read on the website: announcements, leadership, committees, surveys, FAQs and more.">
      <CollectionTabs specs={siteCollections} label="Site content collections" />
    </AdminOnly>
  );
}
