// Search index built from site data: subpages (+ blocks, program pages, page-body content), sections, surveys.
import type { SearchDoc } from '../lib/search';
import { announcements, faqs, gallery, guestSteps, joinSteps, journey, openClimbs, surveys, videos } from './content';
import { officers } from './officers';
import { glossary } from './glossary';
import type { ProgramPageData } from './pages';
import { programPages } from './programPages';
import { sectionPath, sitemap, subpagePath } from './sitemap';
import { subpageContent, type ContentBlock } from './subpages';

function blockText(b: ContentBlock): (string | undefined)[] {
  const head = [b.eyebrow, b.title, b.intro];
  switch (b.type) {
    case 'text': return [...head, ...b.paragraphs];
    case 'stats': return [...head, ...b.items.flatMap((s) => [s.value, s.label])];
    case 'cards': return [...head, ...b.items.flatMap((c) => [c.tag, c.title, c.meta, c.description])];
    case 'steps': return [...head, ...b.items.flatMap((s) => [s.title, s.description])];
    case 'table': return [...head, ...b.columns, ...b.rows.flat()];
    case 'timeline': return [...head, ...b.items.flatMap((t) => [t.year, t.title, t.description])];
    case 'people': return [...head, ...b.items.flatMap((p) => [p.role, p.name, p.note])];
    case 'quotes': return [...head, ...b.items.flatMap((q) => [q.quote, q.name, q.meta])];
    case 'checklist': return [...head, ...b.items];
    case 'rich': return [...head, b.text];
    case 'calendar': return [...head, ...b.events.flatMap((e) => [e.title, e.kind, e.detail])];
  }
}

const programText = (p: ProgramPageData) => [
  p.intro,
  ...p.facts.flatMap((f) => [f.value, f.label]),
  ...p.sections.flatMap((s) => [s.title, s.intro, ...s.items.flatMap((i) => [i.title, i.description])]),
  ...(p.checklist?.items ?? []),
  ...(p.blocks ?? []).flatMap(blockText),
];
const programs = new Map(programPages.map((p) => [p.path, programText(p)]));

// Content rendered by page-body components (App.tsx pageBodies), keyed by the page that shows it.
const steps = (list: { tag: string; title: string; description: string }[]) => list.flatMap((s) => [s.title, s.description]);
const extra: Record<string, string[]> = {
  '/about/our-story': officers.flatMap((o) => [o.role, o.name]),
  '/about/mission': steps(journey),
  '/about/glossary': glossary.flatMap((g) => [g.term, g.name, g.about]),
  '/activities/upcoming': openClimbs.flatMap((c) => [c.title, c.location, c.dates, c.difficulty, c.type]),
  '/media/news': announcements.flatMap((a) => [a.category, a.title, a.summary]),
  '/media/photos': gallery.map((p) => p.alt),
  '/media/videos': videos.flatMap((v) => [v.title, v.place]),
  '/membership/join': [...steps(guestSteps), ...steps(joinSteps), ...faqs.flatMap((f) => [f.q, f.a])],
};

const join = (parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');

const sections: SearchDoc[] = sitemap.map((s) => ({
  path: sectionPath(s), title: s.label, section: 'Section', text: join([s.heading, s.intro, ...s.pages.map((p) => p.label)]),
}));
const standalone: SearchDoc[] = [
  { path: '/surveys', title: 'Surveys', section: 'Media', text: join(surveys.flatMap((v) => [v.title, v.description])) },
];

type BlocksOf = (path: string, sample: ContentBlock[] | undefined) => ContentBlock[] | undefined;

// blocksOf swaps in published entries, so search finds what the page shows, not the sample it replaced.
export function buildSearchIndex(blocksOf: BlocksOf = (_, sample) => sample): SearchDoc[] {
  const subpages: SearchDoc[] = sitemap.flatMap((section) =>
    section.pages.map((page) => {
      const path = subpagePath(section, page);
      return {
        path,
        title: page.label,
        section: section.label,
        text: join([page.summary, ...(blocksOf(path, subpageContent[path]) ?? []).flatMap(blockText), ...(programs.get(path) ?? []), ...(extra[path] ?? [])]),
      };
    }),
  );
  return [...subpages, ...sections, ...standalone];
}
