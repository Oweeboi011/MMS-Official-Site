// Officer and admin tool pages, grouped into the tabs of the workspace bar. Navigation only: each page and the
// Firestore rules still check the real rights. `also` lists paths that belong to a page (detail pages under it).
type Audience = 'admin' | 'staff';
export interface WorkspacePage { to: string; label: string; audience: Audience; also?: string[]; crumb?: string }
export interface WorkspaceTab { id: string; label: string; pages: WorkspacePage[] }
export interface Who { admin: boolean; officer: boolean }
export interface Crumb { to: string; label: string }

const workspaceTabs: WorkspaceTab[] = [
  { id: 'climbs', label: 'Climbs', pages: [
    { to: '/admin', label: 'Overview', crumb: 'Admin', audience: 'admin', also: ['/admin/climbs/', '/admin/merch/'] },
    { to: '/admin/registrations', label: 'Registrations', audience: 'admin' },
    { to: '/admin/treasurer', label: 'Treasurer', audience: 'admin' },
    { to: '/activities/contacts', label: 'Contacts', audience: 'admin' },
    { to: '/admin/closeouts', label: 'Post-climb reports', audience: 'admin' },
  ] },
  { id: 'tasks', label: 'Tasks', pages: [{ to: '/admin/tasks', label: 'Tasksboard', audience: 'staff' }] },
  { id: 'content', label: 'Content', pages: [
    { to: '/content', label: 'Page content', audience: 'staff' },
    { to: '/admin/site-content', label: 'Site content', audience: 'admin' },
  ] },
  { id: 'finance', label: 'Finance', pages: [
    { to: '/finance', label: 'Financial report', audience: 'staff' },
    { to: '/gear', label: 'Gear', audience: 'staff' },
  ] },
  { id: 'people', label: 'People', pages: [
    { to: '/admin/members', label: 'Members', audience: 'admin' },
    { to: '/admin/users', label: 'Accounts and roles', audience: 'admin' },
    { to: '/admin/committees', label: 'Committees', audience: 'admin' },
    { to: '/admin/sportfest', label: 'Sportfest', audience: 'admin' },
  ] },
  { id: 'system', label: 'System', pages: [
    { to: '/admin/insights', label: 'Insights', audience: 'admin' },
    { to: '/admin/audit', label: 'Audit log', audience: 'admin' },
    { to: '/admin/sitemap', label: 'Site map', audience: 'admin' },
    { to: '/admin/workflow', label: 'Site workflow', audience: 'staff' },
    { to: '/admin/help', label: 'Officer guide', audience: 'admin' },
  ] },
];

const allowed = (p: WorkspacePage, who: Who) => who.admin || (p.audience === 'staff' && who.officer);
const matches = (p: WorkspacePage, path: string) =>
  path === p.to || (p.to !== '/admin' && path.startsWith(`${p.to}/`)) || (p.also ?? []).some((a) => path.startsWith(a));

// The tabs this person may open, each with only the pages they may open.
export const visibleTabs = (who: Who): WorkspaceTab[] =>
  workspaceTabs.map((t) => ({ ...t, pages: t.pages.filter((p) => allowed(p, who)) })).filter((t) => t.pages.length);

export function workspaceAt(path: string): { tab: WorkspaceTab; page: WorkspacePage } | null {
  for (const tab of workspaceTabs) {
    const page = tab.pages.find((p) => matches(p, path));
    if (page) return { tab, page };
  }
  return null;
}

// Breadcrumb parents for a workspace page: its tab (unless it is the tab's first page), then its page when deeper.
export function workspaceTrail(path: string): Crumb[] | null {
  const at = workspaceAt(path);
  if (!at) return null;
  const first = at.tab.pages[0] === at.page;
  const trail: Crumb[] = first ? [] : [{ to: at.tab.pages[0].to, label: at.tab.label }];
  if (path !== at.page.to) trail.push({ to: at.page.to, label: at.page.crumb ?? at.page.label });
  return trail;
}
