// Tiles on the admin home: pages for running Open Climbs, looking after people and records, and site health.
export interface AdminTile { to: string; title: string; text: string }

export const climbTiles: AdminTile[] = [
  { to: '/admin/registrations', title: 'All registrations', text: 'Search and filter every registration, check payments, export a CSV.' },
  { to: '/admin/treasurer', title: 'Payments and treasurer', text: 'Cash in, refunds, expenses and net funds per climb.' },
];

export const recordTiles: AdminTile[] = [
  { to: '/admin/users', title: 'Accounts and roles', text: 'Create, correct and delete accounts; give or remove admin.' },
  { to: '/admin/members', title: 'Members', text: 'Everyone with role, stage, batch, climbs joined and climbs they led as an officer. CSV.' },
  { to: '/content', title: 'Page content', text: 'Submit, review and publish the data behind calendar, media, membership and trails.' },
  { to: '/admin/sportfest', title: 'Sportfest scoreboard', text: 'Games, placements and tribe standings for Sportfest and Beachineering.' },
  { to: '/admin/committees', title: 'Committee members', text: 'Add or remove people in BOT, ExeCom and TCom, committee by committee.' },
  { to: '/admin/tasks', title: 'Tasksboard', text: 'Everyone’s committee tasks on a board: columns by status, lanes by person. BOT, ExeCom and TCom members open it too.' },
  { to: '/admin/audit', title: 'Audit log', text: 'Who changed what: payments, roles, deletions.' },
];

export const healthTiles: AdminTile[] = [
  { to: '/admin/insights', title: 'Insights', text: 'Function health, storage, cost, page views and recent errors.' },
  { to: '/admin/sitemap', title: 'Site map', text: 'Every page and feature: which still have sample copy, missing data or are off.' },
  { to: '/admin/help', title: 'Officer guide', text: 'How each admin task works, step by step.' },
];
