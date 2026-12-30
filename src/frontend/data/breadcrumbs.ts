import { accountTabLinks } from './accountLinks';
import { sectionPath, sitemap, subpagePath } from './sitemap';
import type { Crumb } from './workspace';

export type { Crumb };

const ACCOUNT_HOME: Crumb = { to: '/account/details', label: 'My account' };

// Account pages sit under My account; a page below a tab (a waiver) also gets the tab.
function accountTrail(path: string): Crumb[] | null {
  if (!path.startsWith('/account/') || path === '/account/sign-in') return null;
  if (path === ACCOUNT_HOME.to) return [];
  const tab = accountTabLinks().find((t) => path.startsWith(`${t.to}/`));
  return tab ? [ACCOUNT_HOME, tab] : [ACCOUNT_HOME];
}

function sectionTrail(path: string): Crumb[] | null {
  const section = sitemap.find((s) => path === sectionPath(s) || path.startsWith(`${sectionPath(s)}/`));
  if (!section) return null;
  return path === sectionPath(section) ? [] : [{ to: sectionPath(section), label: section.label }];
}

// Parents between Home and the current page, or null where the page sits in no group (search, privacy…) or is a tool page.
export const trailFor = (path: string): Crumb[] | null => sectionTrail(path) ?? accountTrail(path);

// Officer and admin tool pages: their crumbs and tab bar come from the workspace chunk.
export const isToolPath = (path: string) => /^\/(admin|content|finance|gear)(\/|$)/.test(path);

// Pages members share with officers: officers keep their tab bar there, under the page's own crumbs.
export const hasWorkspaceBar = (path: string) => isToolPath(path) || path === '/activities/contacts';

// A section and, optionally, one of its pages, labelled as in the top menu.
export function pageTrail(sectionSlug: string, pageSlug?: string): Crumb[] {
  const section = sitemap.find((s) => s.slug === sectionSlug);
  if (!section) return [];
  const page = section.pages.find((p) => p.slug === pageSlug);
  return [{ to: sectionPath(section), label: section.label }, ...(page ? [{ to: subpagePath(section, page), label: page.label }] : [])];
}

// Where a climb page sits: training climbs under Training › BMCM, the rest under Activities › Open Climbs.
export const climbTrail = (training: boolean): Crumb[] => (training ? pageTrail('training', 'bmcm') : pageTrail('activities', 'open-climbs'));
