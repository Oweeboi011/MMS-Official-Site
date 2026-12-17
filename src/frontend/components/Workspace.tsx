import { useSyncExternalStore } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { visibleTabs, workspaceAt, workspaceTrail } from '../data/workspace';
import Breadcrumbs from './Breadcrumbs';
import { readAdminHint, readOfficerHint, subscribeSignedInHint } from '../lib/signedInHint';

// Officer and admin tool pages (a lazy chunk, so public pages don't carry it).
export function WorkspaceCrumbs({ title }: { title: string }) {
  const trail = workspaceTrail(useLocation().pathname);
  return trail ? <Breadcrumbs parents={trail} title={title} /> : null;
}

// Tabs across officer and admin tool pages, then the open tab's pages. Uses the sign-in hint: navigation only.
export default function WorkspaceNav() {
  const { pathname } = useLocation();
  const admin = useSyncExternalStore(subscribeSignedInHint, readAdminHint, () => false);
  const officer = useSyncExternalStore(subscribeSignedInHint, readOfficerHint, () => false);
  const at = workspaceAt(pathname);
  if (!at || !(admin || officer)) return null;
  const tabs = visibleTabs({ admin, officer });
  const pages = tabs.find((t) => t.id === at.tab.id)?.pages ?? [];
  return (
    <nav className="workspace-nav" aria-label="Officer and admin tools">
      <div className="shell">
        <div className="account-tabs workspace-tabs">
          {tabs.map((t) => <Link key={t.id} to={t.pages[0].to} aria-current={t.id === at.tab.id ? 'page' : undefined}>{t.label}</Link>)}
        </div>
        {pages.length > 1 && (
          <div className="workspace-pages">
            {pages.map((p) => <Link key={p.to} to={p.to} aria-current={p === at.page ? 'page' : undefined}>{p.label}</Link>)}
          </div>
        )}
      </div>
    </nav>
  );
}
