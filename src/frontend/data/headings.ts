// Headings of home blocks and section pages: admins override them in Site settings → Headings; the rest keep this copy.
import { sitemap, type SiteSection } from './sitemap';

export interface Heading { eyebrow: string; title: string; intro: string }

export const HOME_BLOCKS = {
  hero: 'Home: top',
  about: 'About MMS block',
  howToJoin: 'How to join block',
  journey: 'MMS journey block',
  faq: 'FAQ block',
  gallery: 'Gallery block',
  mountains: 'Mountain explorer block',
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
  mountains: { eyebrow: 'Mountain explorer', title: 'Choose your next horizon.', intro: 'Swipe on mobile to browse Philippine mountain destinations.' },
  joinCta: { eyebrow: '', title: 'The summit starts here.', intro: 'Train with a community, explore responsibly, and contribute to the places that make every expedition possible.' },
};

export const sectionBlock = (s: Pick<SiteSection, 'label'>) => `Section: ${s.label}`;
export const HEADING_BLOCKS: string[] = [...Object.values(HOME_BLOCKS), ...sitemap.map(sectionBlock)];

export type Headings = Record<string, Heading>;
export const defaultHeadings: Headings = {
  ...Object.fromEntries(Object.entries(HOME_DEFAULTS).map(([k, h]) => [HOME_BLOCKS[k as HomeBlock], h])),
  ...Object.fromEntries(sitemap.map((s) => [sectionBlock(s), { eyebrow: s.label, title: s.heading, intro: s.intro }])),
};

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
