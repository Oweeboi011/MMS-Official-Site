import { escapeAttr } from './climbMeta';
import type { Doc } from './firestoreRest';

// Atom feed of published announcements (functions/feed.xml.ts). Officer-typed text is always escaped.
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const NEWS = '/media/news';

export const FEED_SIZE = 20;

export function announcementsFeed(docs: Doc[], origin: string, now = new Date()) {
  // Undated docs are skipped: a now-stamp would mark them changed on every poll.
  const items = docs.filter((d) => d.published !== false && str(d.title) && d.publishedAt instanceof Date).slice(0, FEED_SIZE);
  const stamp = (d: Doc) => (d.publishedAt as Date).toISOString();
  const entries = items.map((d, i) => [
    '  <entry>',
    `    <id>${escapeAttr(origin + NEWS + '#' + (str(d.id) || i))}</id>`,
    `    <title>${escapeAttr(str(d.title))}</title>`,
    `    <updated>${stamp(d)}</updated>`,
    `    <link href="${escapeAttr(origin + NEWS)}" />`,
    str(d.category) ? `    <category term="${escapeAttr(str(d.category))}" />` : '',
    `    <summary>${escapeAttr(str(d.summary))}</summary>`,
    '  </entry>',
  ].filter(Boolean).join('\n'));
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    '  <title>MMS announcements</title>',
    '  <author><name>Metropolitan Mountaineering Society</name></author>',
    `  <id>${escapeAttr(origin)}/feed.xml</id>`,
    `  <link rel="self" href="${escapeAttr(origin)}/feed.xml" />`,
    `  <link href="${escapeAttr(origin + NEWS)}" />`,
    `  <updated>${items.length ? stamp(items[0]) : now.toISOString()}</updated>`,
    ...entries,
    '</feed>',
    '',
  ].join('\n');
}
