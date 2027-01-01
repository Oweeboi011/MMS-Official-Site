// The My account menu (header and phone): the person's account pages, the calendar, then Chats; officers (any group) and admins
// also get Tasksboard, Page content, Finance and Gear, admins Admin and User accounts. Members and staff see Site workflow. The tools live outside /account (owner ask 2026-12-02).
export interface AccountLink { to: string; label: string }

export function accountLinks(who: { admin: boolean; officer: boolean; execom?: boolean; climbs?: boolean; member?: boolean }): AccountLink[] {
  const staff = who.admin || who.officer;
  return [
    { to: '/account/details', label: 'Profile' },
    { to: '/account/climbs', label: 'My climbs' },
    { to: '/account/orders', label: 'My orders' },
    { to: '/account/activities', label: 'Activities' },
    { to: '/activities/calendar', label: 'Calendar of Activities' },
    { to: '/account/whats-new', label: 'What’s new' },
    { to: '/chat', label: 'Chats' },
    ...(staff || who.member ? [{ to: '/admin/workflow', label: 'Site workflow' }] : []),
    ...(staff ? [{ to: '/admin/tasks', label: 'Tasksboard' }, { to: '/content', label: 'Page content' }, { to: '/finance', label: 'Finance' }, { to: '/gear', label: 'Gear' }] : []),
    ...(who.admin || who.execom ? [{ to: '/admin/closeouts', label: 'Post-climb reports' }] : []),
    ...(who.admin ? [{ to: '/admin', label: 'Admin' }, { to: '/admin/users', label: 'User accounts' }] : []),
    ...(who.climbs && !who.admin ? [{ to: '/admin', label: 'Climbs admin' }] : []), // contributors
  ];
}

// Tabs on account pages: only the /account pages.
export const accountTabLinks = (): AccountLink[] => accountLinks({ admin: false, officer: false }).filter((l) => l.to.startsWith('/account/'));
