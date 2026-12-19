// Headings of home blocks and section pages: admins override them in Site settings → Headings; the rest keep this copy.
import { sitemap, type SiteSection, type SiteSubpage } from './sitemap';

export interface Heading { eyebrow: string; title: string; intro: string }

export const HOME_BLOCKS = {
  hero: 'Home: top',
  about: 'About MMS block',
  howToJoin: 'How to join block',
  journey: 'MMS journey block',
  faq: 'FAQ block',
  gallery: 'Gallery block',
  videos: 'Videos block',
  openClimbs: 'Open climbs block',
  joinNote: 'How to join fine print (intro only)',
  guestPath: 'Join: climb with us first card',
  memberPath: 'Join: become a member card',
  guestGuide: 'Join: guest steps block',
  accountBenefits: 'Why a free account (sign-up, climb pages)',
  signIn: 'Member Login block',
  related: 'More pages block (eyebrow + section name)',
  joinCta: 'Closing call to action',
} as const;
export type HomeBlock = keyof typeof HOME_BLOCKS;

const HOME_DEFAULTS: Record<HomeBlock, Heading> = {
  hero: { eyebrow: 'Metropolitan Mountaineering Society', title: 'Your first / summit starts here.', intro: 'Join our hikes. MMS open climbs welcome first-timers and seasoned hikers alike: train with us, climb safely, and find your trail family.' },
  about: { eyebrow: 'About MMS', title: 'Climbing together since 1994.', intro: 'The Metropolitan Mountaineering Society is a Philippine mountaineering organization built on training, responsible exploration, leadership, and conservation.\n\nFrom weekend open climbs to multi-day major expeditions, our members train together, look after each other through our Search and Rescue Team, and give back to the communities and trails that host us.' },
  howToJoin: { eyebrow: 'How to join', title: 'Four steps to MMS.', intro: 'Every member starts as a guest. Here is the path from your first open climb to induction.' },
  journey: { eyebrow: 'The MMS journey', title: 'From first step to expedition leader.', intro: 'A clear pathway helps new members learn, participate, build experience, and give back to the outdoor community.' },
  faq: { eyebrow: 'FAQ', title: 'Before your first climb.', intro: 'Common questions from guests and new members.' },
  gallery: { eyebrow: 'Gallery', title: 'Moments on the trail.', intro: 'Snapshots from our climbs, trainings, and outreach.' },
  videos: { eyebrow: 'Videos', title: 'See the mountains.', intro: 'Climb highlights and event recordings from MMS will be posted here.' },
  openClimbs: { eyebrow: 'Open climbs · Guests welcome', title: 'Next open climbs.', intro: 'Open to members and non-members alike. No membership needed: join a climb, meet the community, and experience the MMS adventure firsthand.' },
  guestPath: { eyebrow: 'Start here', title: 'Climb with us first.', intro: 'Make a free account and join an open climb as a guest. No membership needed: meet the community and see if MMS is for you.' },
  memberPath: { eyebrow: 'Ready to commit?', title: 'Become a member.', intro: 'Membership starts with the Basic Mountaineering Course (BMCM). Ask us about the next batch, fees and requirements.' },
  accountBenefits: { eyebrow: 'Free account', title: 'Register in a few taps.', intro: 'Your details are saved, so each climb takes a minute to join. See your slot, payment and receipts in My climbs, and keep a record of every climb you join.' },
  guestGuide: { eyebrow: 'Your first climb', title: 'Five steps to your first climb.', intro: 'How guests join an MMS open climb, from account to summit.' },
  joinNote: { eyebrow: '', title: '', intro: 'Membership and BMC fees, schedules, and requirements will be announced each season.' },
  signIn: { eyebrow: 'Your account', title: 'Sign in to MMS.', intro: 'Members, guests and officers use one sign-in, with Google or email. See your climbs, registrations, payments and notifications in one place.' },
  related: { eyebrow: 'More in', title: 'More from this section.', intro: '' },
  joinCta: { eyebrow: '', title: 'The summit starts here.', intro: 'Train with a community, explore responsibly, and contribute to the places that make every expedition possible.' },
};

export const sectionBlock = (s: Pick<SiteSection, 'label'>) => `Section: ${s.label}`;
// Subpage hero and its cards (section page, home, related pages); menu labels stay as in the site map.
const pageBlock = (s: Pick<SiteSection, 'label'>, p: Pick<SiteSubpage, 'label'>) => `Page: ${s.label} › ${p.label}`;
const pageRows = sitemap.flatMap((s) => s.pages.map((p) => [pageBlock(s, p), { eyebrow: s.label, title: p.label, intro: p.summary }] as const));
export const HEADING_BLOCKS: string[] = [...Object.values(HOME_BLOCKS), ...sitemap.map(sectionBlock), ...pageRows.map(([b]) => b)];

export type Headings = Record<string, Heading>;
export const defaultHeadings: Headings = {
  ...Object.fromEntries(Object.entries(HOME_DEFAULTS).map(([k, h]) => [HOME_BLOCKS[k as HomeBlock], h])),
  ...Object.fromEntries(sitemap.map((s) => [sectionBlock(s), { eyebrow: s.label, title: s.heading, intro: s.intro }])),
  ...Object.fromEntries(pageRows),
};
export const pageHeading = (h: Headings, s: SiteSection, p: SiteSubpage): Heading => h[pageBlock(s, p)];

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

// One row per block; a part left blank keeps the default, so admins change only what MMS confirmed.
export function headingsOf(v: unknown): Headings {
  const out = { ...defaultHeadings };
  for (const r of Array.isArray(v) ? v : []) {
    const row = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
    const base = out[str(row.block)];
    if (!base) continue;
    out[str(row.block)] = { eyebrow: str(row.eyebrow) || base.eyebrow, title: str(row.title) || base.title, intro: str(row.intro) || base.intro };
  }
  return out;
}

export const titleLines = (title: string) => title.split(' / ');
export const paragraphsOf = (text: string) => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
