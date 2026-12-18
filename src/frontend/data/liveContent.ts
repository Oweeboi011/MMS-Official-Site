// Firestore docs (item 22) → the shapes pages already render. Sample content in content.ts stays the fallback.
import type { Doc } from '../lib/firestoreRest';
import { surveyState } from '../lib/survey';
import {
  contactName, contactPhone, membershipEmail, motto, photoAlbumsUrl, previewNotice, socials,
  guestSteps, heroMeta, joinSteps, journey, stats, tickerItems,
  type Announcement, type Faq, type JourneyStep, type NavLink, type Officer, type Photo, type Stat, type Survey, type Video,
} from './content';
import { defaultHeadings, headingsOf, type Headings } from './headings';
import { payToOf, type PayTo } from './payTo';
import type { ProgramPageData } from './pages';
import type { ContentBlock } from './subpages';
import { leadershipRoleRank, leadershipRoleTitle } from './leadershipRoles';

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const manilaDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' });

export function toAnnouncement(d: Doc): Announcement {
  return {
    date: d.publishedAt instanceof Date ? manilaDate.format(d.publishedAt) : '',
    category: str(d.category) as Announcement['category'],
    title: str(d.title),
    summary: str(d.summary),
    ...(/^\/[\w-]/.test(str(d.link)) ? { link: str(d.link) } : {}),
  };
}

function toSurvey(d: Doc): Survey {
  return {
    title: str(d.title),
    description: str(d.description),
    audience: str(d.audience) as Survey['audience'],
    status: str(d.status) === 'Closed' ? 'Closed' : 'Open',
    formUrl: /^https:\/\//.test(str(d.formUrl)) ? str(d.formUrl) : undefined, // older docs stored '#' for no form
    closes: str(d.closes) || undefined,
  };
}

// Takeable surveys first (same closed rule the page shows), then by title: Firestore auto-ids carry no order.
export function toSurveys(docs: Doc[], now: Date): Survey[] {
  const closed = (s: Survey) => Number(surveyState(s, now) === 'closed');
  return docs.map(toSurvey).sort((a, b) => closed(a) - closed(b) || a.title.localeCompare(b.title));
}

interface OfficerDoc extends Officer { body: string; current: boolean; term: string; order: number }

function toOfficer(d: Doc): OfficerDoc {
  return { body: str(d.body), role: str(d.role), name: str(d.name), current: d.current === true, term: str(d.term), order: Number(d.order) || 0, photo: str(d.photo), batch: str(d.batch).trim().replace(/^batch\b\s*/i, ''), uid: str(d.uid) };
}

const byOrder = (a: OfficerDoc, b: OfficerDoc) => a.order - b.order;
const byHierarchy = (a: OfficerDoc, b: OfficerDoc) => leadershipRoleRank(a.body, a.role) - leadershipRoleRank(b.body, b.role) || byOrder(a, b);
// Photo, batch and account only when entered.
const roleAndName = ({ body, role, name, photo, batch, uid }: OfficerDoc): Officer => ({ role: leadershipRoleTitle(body, role), name, ...(photo && { photo }), ...(batch && { batch }), ...(uid && { uid }) });

function currentOf(docs: Doc[], body: string): Officer[] {
  return docs.map(toOfficer).filter((o) => o.current && o.body === body).sort(byHierarchy).map(roleAndName);
}

export const currentExecom = (docs: Doc[]) => currentOf(docs, 'execom');

export const storiesPath = '/media/stories';

// Stories page with approved reviews: they replace the sample testimonials (never mixed); the rest of the page stays.
export function storiesBlocks(blocks: ContentBlock[], docs: Doc[]): ContentBlock[] {
  const items = docs.filter((d) => str(d.quote) && str(d.name)).map((d) => ({ quote: str(d.quote), name: str(d.name), meta: str(d.climbTitle) }));
  return blocks.flatMap((b): ContentBlock[] => {
    if (b.type !== 'quotes') return [b];
    return items.length ? [{ ...b, items }] : [];
  });
}

export const leadershipPath = '/about/leadership';
const bodyByEyebrow: Record<string, string> = { 'Executive Committee': 'execom', 'Training Committee': 'tcomm', 'Board of Trustees': 'bot', 'Appointed officers': 'appointed' };
const bodyLabel: Record<string, string> = { execom: 'Execom', tcomm: 'TComm', bot: 'BOT', appointed: 'Appointed' };

// Leadership page with live officers: every officer list comes from Firestore, never mixed with sample names.
// A body or past-terms table with no live entries is left out ([] = still loading: all left out).
export function leadershipBlocks(blocks: ContentBlock[], docs: Doc[]): ContentBlock[] {
  const past = docs.map(toOfficer).filter((o) => !o.current).sort((a, b) => b.term.localeCompare(a.term) || byOrder(a, b));
  return blocks.flatMap((b): ContentBlock[] => {
    if (b.type === 'people' && b.eyebrow && b.eyebrow in bodyByEyebrow) {
      const body = bodyByEyebrow[b.eyebrow];
      const items = currentOf(docs, body);
      const previous = past.filter((o) => o.body === body).sort((a, c) => c.term.localeCompare(a.term) || byHierarchy(a, c));
      return [
        ...(items.length ? [{ ...b, items }] : []),
        ...(previous.length ? [{ ...b, eyebrow: `Past ${b.eyebrow}`, title: 'Past leaders.', items: previous.map((o) => ({ ...roleAndName(o), ...(o.term && { note: o.term }) })) }] : []),
      ];
    }
    if (b.type === 'table' && b.eyebrow === 'Past presidents') {
      const other = past.filter((o) => !Object.values(bodyByEyebrow).includes(o.body));
      if (!other.length) return [];
      return [{ ...b, eyebrow: 'Past officers', columns: ['Term', 'Body', 'Role', 'Name'], rows: other.map((o) => [o.term, bodyLabel[o.body] ?? o.body, o.role, [o.name, o.batch].filter(Boolean).join(' · ')]) }];
    }
    return [b];
  });
}

export interface SiteSettings {
  previewNotice: string;
  motto: string;
  membershipEmail: string;
  contactName: string;
  contactPhone: string;
  photoAlbumsUrl: string;
  socials: NavLink[];
  // Home page lists: empty in the document means the sample list (nothing real entered yet).
  stats: Stat[];
  heroMeta: Stat[];
  tickerItems: string[];
  joinSteps: JourneyStep[];
  guestSteps: JourneyStep[];
  journey: JourneyStep[];
  headings: Headings; // home blocks and section pages; defaults for anything not overridden
  payTo: PayTo | null; // the MMS GCash / QR Ph for every payment (ADR 0019); never a sample
}

// While Firestore answers: show nothing rather than sample contacts someone might use.
// The sample address is a placeholder: never show or mail it.
const realEmail = (e: string): string => (e === membershipEmail ? '' : e);
export const pendingSettings: SiteSettings = { previewNotice: '', motto: '', membershipEmail: '', contactName: '', contactPhone: '', photoAlbumsUrl: '', socials: [], stats: [], heroMeta: [], tickerItems: [], joinSteps: [], guestSteps: [], journey: [], headings: defaultHeadings, payTo: null };
export const sampleSettings: SiteSettings = { previewNotice, motto, membershipEmail: '', contactName, contactPhone, photoAlbumsUrl, socials, stats, heroMeta, tickerItems, joinSteps, guestSteps, journey, headings: defaultHeadings, payTo: null };

const socialLabels: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok' };

// Once siteSettings/site exists it wins field by field: a blank (deleted) field stays blank, never sample text.
const rows = (v: unknown): Doc[] => (Array.isArray(v) ? v.filter((r): r is Doc => !!r && typeof r === 'object') : []);
const statsOf = (v: unknown, fallback: Stat[]): Stat[] => {
  const live = rows(v).filter((r) => str(r.value) && str(r.label)).map((r) => ({ value: str(r.value), label: str(r.label) }));
  return live.length ? live : fallback;
};
const stepsOf = (v: unknown, fallback: JourneyStep[]): JourneyStep[] => {
  const live = rows(v).filter((r) => str(r.title)).map((r) => ({ tag: str(r.tag), title: str(r.title), description: str(r.description) }));
  return live.length ? live : fallback;
};
const phrasesOf = (v: unknown, fallback: string[]): string[] => {
  const live = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [];
  return live.length ? live : fallback;
};

export function toSettings(d: Doc): SiteSettings {
  const links = (d.socials && typeof d.socials === 'object' ? d.socials : {}) as Doc;
  return {
    previewNotice: str(d.previewNotice),
    motto: str(d.motto),
    membershipEmail: realEmail(str(d.membershipEmail)),
    contactName: str(d.contactName),
    contactPhone: str(d.contactPhone),
    photoAlbumsUrl: str(d.photoAlbumsUrl),
    socials: Object.entries(socialLabels).filter(([k]) => str(links[k])).map(([k, label]) => ({ label, href: str(links[k]) })),
    stats: statsOf(d.stats, stats),
    heroMeta: statsOf(d.heroMeta, heroMeta),
    tickerItems: phrasesOf(d.tickerItems, tickerItems),
    joinSteps: stepsOf(d.joinSteps, joinSteps),
    guestSteps: stepsOf(d.guestSteps, guestSteps),
    journey: stepsOf(d.journey, journey),
    headings: headingsOf(d.headings),
    payTo: payToOf(d),
  };
}

const byOrderField = (a: Doc, b: Doc) => (Number(a.order) || 0) - (Number(b.order) || 0);

export const toFaqs = (docs: Doc[]): Faq[] =>
  [...docs].sort(byOrderField).filter((d) => str(d.q) && str(d.a)).map((d) => ({ q: str(d.q), a: str(d.a) }));

const mediaOf = (docs: Doc[], kind: string) => [...docs].sort(byOrderField).filter((d) => d.kind === kind && str(d.title) && str(d.url));

export const toGallery = (docs: Doc[]): Photo[] => mediaOf(docs, 'photo').map((d) => ({ src: str(d.url), alt: str(d.title) }));

export const toVideos = (docs: Doc[]): Video[] =>
  mediaOf(docs, 'video').map((d) => ({ title: str(d.title), place: str(d.place), src: str(d.url), poster: str(d.poster), creditText: str(d.credit) || undefined }));

export interface GlossaryEntry { term: string; name: string }

export const toGlossaryEntries = (docs: Doc[]): GlossaryEntry[] =>
  docs.filter((d) => str(d.term) && str(d.name)).map((d) => ({ term: str(d.term), name: str(d.name) }));

const pageText = (v: unknown, fallback: string) => (str(v).trim() ? str(v) : fallback);

// A program page with the parts officers entered; any part left empty keeps the sample.
export function applyProgramPage(page: ProgramPageData, d: Doc | undefined): ProgramPageData {
  if (!d) return page;
  const sections = rows(d.sections).map((g) => ({
    eyebrow: '', title: str(g.section), variant: 'cards' as const,
    items: rows(g.items).filter((i) => str(i.title)).map((i) => ({ title: str(i.title), description: str(i.description) })),
  })).filter((s) => s.title && s.items.length);
  const checklist = (Array.isArray(d.checklist) ? d.checklist : []).filter((x): x is string => typeof x === 'string' && x.trim() !== '');
  return {
    ...page,
    intro: pageText(d.intro, page.intro),
    facts: statsOf(d.facts, page.facts),
    sections: sections.length ? sections : page.sections,
    checklist: checklist.length ? { title: pageText(d.checklistTitle, page.checklist?.title ?? ''), items: checklist } : page.checklist,
    cta: { ...page.cta, title: pageText(d.ctaTitle, page.cta.title), text: pageText(d.ctaText, page.cta.text), label: pageText(d.ctaLabel, page.cta.label) },
  };
}

export const committeesPath = '/about/committees';

// Committees page: the cards come from Firestore; a card with no head name shows just the head's title.
export function committeesBlocks(blocks: ContentBlock[], docs: Doc[]): ContentBlock[] {
  const items = [...docs].sort(byOrderField).filter((d) => str(d.title)).map((d) => ({
    tag: str(d.tag), title: str(d.title), description: str(d.description),
    ...(str(d.headName) ? { person: { role: str(d.headTitle) || 'Head', name: str(d.headName), uid: str(d.headUid) || undefined } } : { meta: str(d.headTitle) }),
  }));
  return blocks.map((b) => (b.type === 'cards' && items.length ? { ...b, items } : b));
}

export const glossaryPath = '/about/glossary';

export function glossaryBlocks(blocks: ContentBlock[], docs: Doc[]): ContentBlock[] {
  const items = docs.filter((d) => str(d.term) && str(d.name)).sort((a, b) => str(a.term).localeCompare(str(b.term)))
    .map((d) => ({ tag: str(d.term), title: str(d.name), description: str(d.about) }));
  return blocks.map((b) => (b.type === 'cards' && items.length ? { ...b, items } : b));
}
