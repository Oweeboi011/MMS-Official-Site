import type { Doc } from './firestoreRest';
import { manilaDay } from './manila';
import { plainText } from './plainText';

// Climb and event link previews (old ogPrerender): crawlers don't run JS, so functions/climbs/[id].ts swaps the
// <!--og--> block of index.html for these tags. Titles and descriptions are officer-typed text: always escaped.
const TYPE_LABEL: Record<string, string> = { minor: 'Minor climb', major: 'Major climb', special: 'Special climb', training: 'Training climb (BMCM)' };
const MAX_DESCRIPTION = 200;
const FALLBACK_IMAGE = '/images/hero-pulag-sunrise.webp';

export const escapeAttr = (value: unknown) =>
  String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

const text = (v: unknown) => (typeof v === 'string' ? v.split(/\s+/).filter(Boolean).join(' ') : '');

// Cut at a word boundary so previews don't end mid-word.
export function truncate(value: string, max = MAX_DESCRIPTION) {
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  const space = cut.lastIndexOf(' ');
  let end = space > max * 0.6 ? space : max;
  while (end > 0 && ',.;: '.includes(cut[end - 1])) end -= 1;
  return `${cut.slice(0, end)}…`;
}

function description(climb: Doc) {
  const lead = [TYPE_LABEL[text(climb.type)], text(climb.location), climb.elevation ? `${text(String(climb.elevation))} MASL` : '', text(climb.dateLabel)]
    .filter(Boolean).join(' · ');
  const blurb = text(climb.description);
  return truncate(blurb ? `${lead}. ${blurb}` : lead);
}

function image(climb: Doc, origin: string) {
  const first = Array.isArray(climb.trailImages) ? climb.trailImages.find((u) => typeof u === 'string' && u.startsWith('https://')) : undefined;
  return (first as string | undefined) ?? `${origin}${FALLBACK_IMAGE}`;
}

function day(v: unknown) {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : manilaDay(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(text(v)) ? text(v) : '';
}
const EVENT_STATUS: Record<string, string> = { cancelled: 'EventCancelled', postponed: 'EventPostponed' };

// schema.org Event for search results, from the climb's own fields only (no invented prices). '' for drafts or undated climbs.
// '<' is escaped so officer text can't close the script tag.
export function climbEventJsonLd(climb: Doc, url: string, origin: string) {
  const name = text(climb.title);
  const start = day(climb.startDate);
  if (!name || !start || text(climb.status) === 'draft') return '';
  const status = EVENT_STATUS[text(climb.cancellationStatus)] ?? (text(climb.status) === 'cancelled' ? 'EventCancelled' : 'EventScheduled');
  const event = {
    '@context': 'https://schema.org', '@type': 'Event', name, url, startDate: start, endDate: day(climb.endDate) || start,
    eventStatus: `https://schema.org/${status}`, eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: text(climb.location) || name, address: text(climb.location) || 'Philippines' },
    image: [image(climb, origin)], description: description(climb),
    organizer: { '@type': 'Organization', name: 'Metropolitan Mountaineering Society', url: origin },
  };
  return `<script type="application/ld+json">${JSON.stringify(event).replaceAll('<', '\\u003c')}</script>`;
}

export function climbMetaBlock(climb: Doc, url: string, origin: string) {
  const name = text(climb.title);
  const date = text(climb.dateLabel);
  const label = [name, date].filter(Boolean).join(' · ');
  const title = name ? `${label} | MMS Open Climbs` : 'MMS Open Climbs';
  return metaBlock({ title, description: description(climb), image: image(climb, origin), url }, climbEventJsonLd(climb, url, origin));
}

const longDay = (iso: string) => iso && new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

// A published calendar entry: its poster is the picture.
export function eventMetaBlock(entry: Doc, url: string, origin: string) {
  const d = (entry.data ?? {}) as Doc;
  const lead = [longDay(day(d.date)), text(d.place)].filter(Boolean).join(' · ');
  const about = text(plainText(typeof d.details === 'string' ? d.details : ''));
  const poster = text(d.poster);
  return metaBlock({
    title: `${text(entry.title) || 'Event'} | MMS`, description: truncate([lead, about].filter(Boolean).join('. ')),
    image: poster.startsWith('https://') ? poster : `${origin}${FALLBACK_IMAGE}`, url,
  });
}

interface Meta { title: string; description: string; image: string; url: string }
function metaBlock(meta: Meta, extra = '') {
  const [title, desc, img, url] = [meta.title, meta.description, meta.image, meta.url].map(escapeAttr);
  return [
    `<meta name="description" content="${desc}" />`,
    `<title>${title}</title>`,
    `<link rel="canonical" href="${url}" />`,
    '<meta property="og:type" content="article" />',
    '<meta property="og:site_name" content="Metropolitan Mountaineering Society" />',
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${desc}" />`,
    `<meta property="og:image" content="${img}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${desc}" />`,
    `<meta name="twitter:image" content="${img}" />`,
    extra,
  ].filter(Boolean).join('\n  ');
}

// Unmarked shell (older build) → unchanged.
export function withMeta(html: string, block: string) {
  const open = html.indexOf('<!--og-->');
  const close = html.indexOf('<!--/og-->');
  if (open < 0 || close < open) return html;
  return `${html.slice(0, open)}<!--og-->\n  ${block}\n  ${html.slice(close)}`;
}
