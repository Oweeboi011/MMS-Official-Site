import { programSlug } from './pages';
import { programPages } from './programPages';
import { sitemap, subpagePath } from './sitemap';

// Admin site map: every page, whether it shows real content, and what an officer still has to supply.
// Pure: the service reads the counts and settings, this decides the status. Sample copy = not confirmed by officers.
export type PageState = 'live' | 'partial' | 'sample' | 'off' | 'readonly' | 'unverified';
export interface PageFacts {
  counts: Record<string, number>; // collection → documents
  settings: Record<string, string>; // siteSettings/site fields (blank when unset)
  openClimbs: number; // climbs people can see
  registrationOpen: boolean; // VITE_REGISTRATION_ENABLED
  writesEnabled: boolean; // VITE_WRITES_ENABLED
  unreadable?: string[]; // reads the rules or network refused: those pages are judged without that data
}
export interface MapPage { path: string; label: string; area: string; state: PageState; note: string; fix?: string }

export const STATE_LABEL: Record<PageState, string> = {
  live: 'Live',
  partial: 'Partial',
  sample: 'Sample copy',
  off: 'Off',
  readonly: 'Read-only',
  unverified: 'Not verified here',
};
export const STATE_HELP: [PageState, string][] = [
  ['live', 'shows real data.'],
  ['partial', 'works, but some data is missing.'],
  ['sample', 'shows placeholder text officers haven’t confirmed yet.'],
  ['off', 'a feature not switched on yet.'],
  ['readonly', 'can’t save changes on this copy of the site.'],
  ['unverified', 'set on the server, where this page can’t check it.'],
];
const SAMPLE = 'Sample copy, not confirmed by officers.';
const EDIT = '/admin/site-content';
const SUBMIT = '/content';

type Verdict = Pick<MapPage, 'state' | 'note' | 'fix'>;
type Rule = (f: PageFacts) => Verdict;
const live = (): Verdict => ({ state: 'live', note: 'Showing real data.' });
const sample = (note = SAMPLE, fix?: string): Verdict => ({ state: 'sample', note, fix });
const partial = (note: string, fix?: string): Verdict => ({ state: 'partial', note, fix });
const needs = (ok: boolean, whenMissing: Verdict): Verdict => (ok ? live() : whenMissing);
const has = (f: PageFacts, collection: string) => (f.counts[collection] ?? 0) > 0;
const hasSocial = (f: PageFacts) => Object.keys(f.settings).some((k) => k.startsWith('socials.') && f.settings[k]);

// Pages whose content comes from admin-edited data, by path; every other page is sample copy.
const programRule = (path: string): Rule => (f) => needs(has(f, `program:${programSlug(path)}`), sample('Program text not entered in /admin Program pages: sample shown.', EDIT));

const RULES: Record<string, Rule> = {
  ...Object.fromEntries(programPages.map((p) => [p.path, programRule(p.path)])),
  '/explore/mountains': (f) => needs(has(f, 'mountains'), sample('Mountain list not loaded: the built-in fallback is shown.', '/admin')),
  '/membership/login': live,
  '/about/contact': (f) => needs(Boolean(f.settings.membershipEmail || f.settings.contactPhone) || hasSocial(f), partial('No email, phone or socials in Site settings: only the message form shows.', EDIT)),
  '/community/leaderboards': live,
  '/activities/contacts': live,
  '/activities/sportfest': (f) => needs(has(f, 'sportfestGames'), partial('No games entered yet. The scoreboard is for signed-in members only.', '/admin/sportfest')),
  '/explore/climb-log': (f) => needs(f.openClimbs > 0, sample('No climbs published: the sample log is shown.', '/admin')),
  '/activities/calendar': (f) => needs(has(f, 'entries:calendar'), sample('No calendar entries published: the sample calendar is shown.', SUBMIT)),
  '/media/videos': (f) => needs(has(f, 'entries:media'), sample('No videos published yet.', SUBMIT)),
  '/media/publications': (f) => needs(has(f, 'entries:media'), sample('No publications published yet.', SUBMIT)),
  '/membership/benefits': (f) => needs(has(f, 'entries:membership'), sample('No membership entries published: sample benefits and fees are shown.', SUBMIT)),
  '/about/mission': (f) => needs(has(f, 'entries:about'), sample('No mission text published: the sample mission is shown.', SUBMIT)),
  '/about/our-story': (f) => needs(has(f, 'entries:about'), sample('No story text published: the sample story is shown.', SUBMIT)),
  '/community/members': (f) => needs(has(f, 'entries:about'), sample('No members text published: live member counts and Team MMS are shown.', SUBMIT)),
  '/community/conservation': (f) => needs(has(f, 'entries:about'), sample('No conservation text published: sample programs and figures are shown.', SUBMIT)),
  '/community/volunteer': (f) => needs(has(f, 'entries:about'), sample('No volunteer text published: sample roles are shown.', SUBMIT)),
  '/activities/special-events': (f) => needs(has(f, 'entries:calendar'), sample('No special events published: sample traditions are shown.', SUBMIT)),
  '/media/archives': (f) => needs(has(f, 'entries:media'), sample('No archive items published: the sample list is shown.', SUBMIT)),
  '/about/history': (f) => needs(has(f, 'entries:about'), sample('No history text published: the sample history is shown.', SUBMIT)),
  '/explore/trails': (f) => needs(has(f, 'entries:trails'), sample('No trails published: sample itineraries are shown.', SUBMIT)),
  '/explore/destinations': (f) => needs(has(f, 'entries:destinations'), sample('No destinations published: sample regions are shown.', SUBMIT)),
  '/about/leadership': (f) => needs(has(f, 'officers'), sample('No officers entered: sample names are shown.', '/admin/users')),
  '/about/committees': (f) => needs(has(f, 'committees'), sample('No committees entered: sample list shown.', EDIT)),
  '/about/glossary': (f) => needs(has(f, 'glossary'), sample('Glossary not entered: sample terms shown.', EDIT)),
  '/media/news': (f) => needs(has(f, 'announcements'), partial('No announcements published yet.', EDIT)),
  '/media/photos': (f) => needs(has(f, 'media') || has(f, 'entries:media') || Boolean(f.settings.photoAlbumsUrl), sample('No MMS photos or albums added: stock photos shown.', EDIT)),
  '/media/stories': (f) => needs(has(f, 'reviews'), sample('No approved reviews yet: sample quotes shown.', EDIT)),
  '/activities/upcoming': (f) => needs(f.openClimbs > 0, partial('No climbs published.', '/admin')),
  '/activities/open-climbs': (f) => needs(f.openClimbs > 0, partial('No climbs published.', '/admin')),
  '/membership/join': (f) => needs(Boolean(f.settings.membershipEmail), partial('No membership email set; the inquiry form still works.', EDIT)),
  '/surveys': (f) => needs(has(f, 'surveys'), partial('No surveys listed.', EDIT)),
  '/': (f) => needs(Boolean(f.settings.contactName || f.settings.contactPhone) && hasSocial(f), partial('Contact details or social links missing in the footer.', EDIT)),
};

const ACCOUNTS = 'Accounts and registration';

// What each part of the site does, as far as the code can tell; things outside the browser's view are noted as such.
function features(f: PageFacts): MapPage[] {
  let registration: Verdict;
  if (!f.registrationOpen) registration = { state: 'off', note: 'New climb registrations are disabled in this build.' };
  else if (f.writesEnabled) registration = live();
  else registration = { state: 'readonly', note: 'This preview is read-only; registration and Notify me are unavailable here. Use the official MMS site.' };
  const writes = f.writesEnabled
    ? live()
    : { state: 'readonly' as const, note: 'This build is read-only; payments, uploads and registration changes must be made on the official MMS site.' };
  return [
    { path: '/account/sign-in', label: 'Sign in', area: ACCOUNTS, ...live() },
    { path: '/account/details', label: 'Profile', area: ACCOUNTS, ...live() },
    { path: '/account/activities', label: 'My activities', area: ACCOUNTS, ...live() },
    { path: '/content', label: 'Page content', area: ACCOUNTS, ...live() },
    { path: '/admin/tasks', label: 'Tasksboard', area: ACCOUNTS, ...live() },
    { path: '/chat', label: 'Chats', area: ACCOUNTS, ...live() },
    { path: '/finance', label: 'Financial report', area: ACCOUNTS, ...live() },
    { path: '/gear', label: 'MMS gear', area: ACCOUNTS, ...live() },
    { path: '/account/climbs', label: 'My climbs', area: ACCOUNTS, ...live() },
    { path: '/account/whats-new', label: 'What is new', area: ACCOUNTS, ...live() },
    { path: '/climbs/:id/register', label: 'Register for a climb', area: ACCOUNTS, ...registration },
    { path: '/account/climbs#pay', label: 'Pay and upload receipts', area: ACCOUNTS, ...writes },
    { path: '(email)', label: 'Emails to members', area: ACCOUNTS, state: 'unverified', note: 'This browser cannot read the deployed status; verify EMAILS_ENABLED in Cloud Functions before relying on delivery.' },
    { path: '(reminders)', label: 'Climb reminders', area: ACCOUNTS, state: 'unverified', note: 'This browser cannot read the deployed status; verify REMINDERS_ENABLED in Cloud Functions before relying on reminders.' },
  ];
}

const ADMIN_PAGES: [string, string][] = [
  ['/admin', 'Admin home'], ['/admin/registrations', 'All registrations'], ['/admin/treasurer', 'Payments and treasurer'], ['/admin/users', 'Accounts and roles'], ['/admin/members', 'Members'],
  ['/admin/site-content', 'Site content'], ['/admin/audit', 'Audit log'], ['/admin/insights', 'Insights'], ['/admin/sitemap', 'Site map'],
  ['/admin/workflow', 'Site workflow'], ['/admin/help', 'Officer guide'],
];

export function siteMapPages(f: PageFacts): MapPage[] {
  const verdict = (path: string): Verdict => (RULES[path] ?? (() => sample()))(f);
  const programs = new Set(programPages.map((p) => p.path));
  const subpages = sitemap.flatMap((s) => s.pages.map((p) => {
    const path = subpagePath(s, p);
    return { path, label: programs.has(path) ? `${p.label} (program page)` : p.label, area: s.label, ...verdict(path) };
  }));
  return [
    { path: '/', label: 'Home', area: 'Home and search', ...verdict('/') },
    { path: '/surveys', label: 'Surveys', area: 'Home and search', ...verdict('/surveys') },
    ...subpages,
    ...features(f),
    ...ADMIN_PAGES.map(([path, label]): MapPage => ({ path, label, area: 'Admin', ...live() })),
  ];
}

export function stateCounts(pages: MapPage[]): Record<PageState, number> {
  const counts: Record<PageState, number> = { live: 0, partial: 0, sample: 0, off: 0, readonly: 0, unverified: 0 };
  for (const p of pages) counts[p.state] += 1;
  return counts;
}

// '' = the to-do list: every page not live yet. Otherwise one status, or all.
export const filterPages = (pages: MapPage[], show: string): MapPage[] =>
  pages.filter((p) => show === 'all' || (show ? p.state === show : p.state !== 'live'));

// The numbers on top, each opening its pages; statuses nobody has are left out.
export function statusTiles(pages: MapPage[]): [string, string, boolean, string][] {
  const counts = stateCounts(pages);
  const todo = pages.length - counts.live;
  const states = (Object.keys(STATE_LABEL) as PageState[]).filter((s) => counts[s] > 0);
  return [
    ['To do', String(todo), todo > 0, '?status='],
    ...states.map((s): [string, string, boolean, string] => [STATE_LABEL[s], String(counts[s]), false, `?status=${s}`]),
    ['All pages and features', String(pages.length), false, '?status=all'],
  ];
}

// Officer to-do: every page not live yet, as CSV rows (header first).
export const todoRows = (pages: MapPage[]): string[][] => [
  ['Area', 'Page', 'Path', 'Status', 'What is missing', 'Fix at'],
  ...filterPages(pages, '').map((p) => [p.area, p.label, p.path, STATE_LABEL[p.state], p.note, p.fix ?? '']),
];

// Site map list search: page name, path, area or what is missing.
export const searchPages = (pages: MapPage[], text: string) => {
  const q = text.trim().toLowerCase();
  return q ? pages.filter((p) => [p.label, p.path, p.area, p.note].some((v) => v.toLowerCase().includes(q))) : pages;
};
