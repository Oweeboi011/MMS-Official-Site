// One list of account pages for the header menu, the phone menu and the account tabs, so all three match.
// Officers (any group) and admins also get Tasks and Page content; admins get Admin and User accounts.
export interface AccountLink { to: string; label: string }

export function accountLinks(who: { admin: boolean; officer: boolean }): AccountLink[] {
  const staff = who.admin || who.officer;
  return [
    { to: '/account/details', label: 'Profile' },
    { to: '/account/climbs', label: 'My climbs' },
    { to: '/account/activities', label: 'Activities' },
    { to: '/account/chat', label: 'Chats' },
    ...(staff ? [{ to: '/account/tasks', label: 'Tasks' }, { to: '/account/content', label: 'Page content' }] : []),
    ...(who.admin ? [{ to: '/admin', label: 'Admin' }, { to: '/admin/users', label: 'User accounts' }] : []),
  ];
}
