// #147 release notes ("What's new"): old app shape { title, body, status, publishedAt }. Signed-in members read published ones.
import { column, dayColumn, type CollectionSpec, type FormValues } from './siteSchemas';
import { SEEN_KEY, lastSeen } from '../lib/releaseNoteSeen';

type Doc = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : '');

export const releaseNotesSpec: CollectionSpec = {
  id: 'releaseNotes', label: 'Release notes', newTitle: 'New release note', titleField: 'title',
  orderBy: { field: 'publishedAt', desc: true },
  columns: [column('Title', 'title'), column('Status', 'status'), dayColumn('Published', 'publishedAt')],
  fields: [
    { key: 'title', label: 'Title', kind: 'text', required: true, max: 200 },
    { key: 'body', label: 'What changed (blank line between paragraphs; lines starting “- ” are a list; **bold** allowed)', kind: 'longText', required: true, max: 5000 },
    { key: 'status', label: 'Status', kind: 'select', required: true, options: ['draft', 'published'] },
    { key: 'publishedAt', label: 'Publish date', kind: 'date', required: true },
  ],
  check: (v: FormValues) => (v.status === 'published' && !v.publishedAt ? 'Published notes need a date.' : null),
};

export interface ReleaseNote { id: string; title: string; body: string; publishedAt: number }

const millis = (v: unknown) => (v && typeof v === 'object' && 'toMillis' in v ? (v as { toMillis: () => number }).toMillis() : 0);

export const toReleaseNote = (id: string, d: Doc): ReleaseNote => ({ id, title: str(d.title), body: str(d.body), publishedAt: millis(d.publishedAt) });

// Body → blocks: paragraphs, and runs of "- " lines as lists.
export type NoteBlock = { list: false; text: string } | { list: true; items: string[] };
export function noteBlocks(body: string): NoteBlock[] {
  return body.split(/\n\s*\n/).map((chunk) => chunk.trim()).filter(Boolean).map((chunk) => {
    const lines = chunk.split('\n').map((l) => l.trim());
    return lines.every((l) => l.startsWith('- ')) ? { list: true, items: lines.map((l) => l.slice(2)) } : { list: false, text: lines.join(' ') };
  });
}

// One-time "what's new" banner: newer than the last note this browser saw.
export function unseen(latest: ReleaseNote | undefined): boolean {
  return Boolean(latest) && lastSeen() < (latest?.publishedAt ?? 0);
}
export { lastSeen }; // read before markSeen so the page can tag what is new

export const searchNotes = (notes: ReleaseNote[], text: string) => {
  const q = text.trim().toLowerCase();
  return q ? notes.filter((n) => `${n.title} ${n.body}`.toLowerCase().includes(q)) : notes;
};

export function markSeen(latest: ReleaseNote) {
  try {
    localStorage.setItem(SEEN_KEY, String(latest.publishedAt));
  } catch {
    // storage blocked: the banner just shows again
  }
}
