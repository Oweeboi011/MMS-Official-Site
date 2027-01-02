// Page data that officers submit and publish (ADR 0010; collection contentEntries). Plain data: no Firebase here.
import type { ContentPage } from './contentRights';
import { TRAINING_COURSES } from './trainingCourses';

export type EntryStatus = 'draft' | 'pending' | 'published' | 'rejected';
export const STATUS_LABEL: Record<EntryStatus, string> = { draft: 'Draft', pending: 'Waiting for review', published: 'Published', rejected: 'Rejected' };

export type RecordsKey = 'agenda' | 'speakers' | 'officers' | 'itinerary' | 'fees' | 'team';
export interface FieldDef { key: string; label: string; type: 'text' | 'textarea' | 'rich' | 'records' | 'date' | 'url' | 'select' | 'image' | 'photos'; max: number; required?: boolean; options?: readonly (readonly [string, string])[]; records?: RecordsKey; hint?: string; shows?: (data: Record<string, string>) => boolean } // records: its columns in recordColumns (editor only)

// Training on a trail carries what a climb does: officers and an itinerary.
export const isTrainingEntry = (d: Record<string, string>) => d.kind === 'training' || Boolean(d.course);
const isHike = (d: Record<string, string>) => isTrainingEntry(d) && d.hike === '1';

const DETAILS: FieldDef = { key: 'details', label: 'Details', type: 'textarea', max: 2000 };
const LINK: FieldDef = { key: 'url', label: 'Link', type: 'url', max: 500 };

// The fields each page needs beyond the title. Nothing here is MMS fact: it is only the shape of what officers enter.
export const FIELDS: Record<ContentPage, FieldDef[]> = {
  calendar: [
    { key: 'date', label: 'Date', type: 'date', max: 10, required: true },
    { key: 'endDate', label: 'End date (if more than one day)', type: 'date', max: 10 },
    { key: 'place', label: 'Place', type: 'text', max: 200 },
    { key: 'kind', label: 'Type', type: 'select', max: 20, options: [['climb', 'Open Climb'], ['training', 'Training'], ['event', 'Organization'], ['outreach', 'Outreach'], ['conservation', 'Conservation'], ['special', 'Special']] },
    { key: 'course', label: 'Training course (shows the event on that training page)', type: 'select', max: 20, options: TRAINING_COURSES },
    { key: 'trainingRecordId', label: 'Training record', type: 'select', max: 1000, shows: (d) => d.kind === 'training' && Boolean(d.course) },
    { key: 'bmcProper', label: 'This session is BMC Proper', type: 'select', max: 1, options: [['1', 'Yes']], shows: (d) => d.kind === 'training' && d.course === 'bmcm' },
    { key: 'required', label: 'Required to graduate (BMCM)', type: 'select', max: 1, options: [['1', 'Yes']] },
    { key: 'activities', label: 'What trainees will do', type: 'rich', max: 2000 },
    { key: 'expectations', label: 'What is expected of trainees', type: 'rich', max: 2000 },
    { key: 'needs', label: 'What trainees need (one per line, or - items under headings; shows as a table)', type: 'rich', max: 2000 },
    { key: 'agenda', label: 'Agenda (event flow)', type: 'records', max: 4000, records: 'agenda' },
    { key: 'speakers', label: 'Speakers and topics', type: 'records', max: 4000, records: 'speakers' },
    { key: 'hike', label: 'Hike or climb (training on a trail)', type: 'select', max: 1, options: [['1', 'Yes']], shows: isTrainingEntry },
    { key: 'officers', label: 'Officers joining (climb officers and training officers)', type: 'records', max: 4000, records: 'officers', shows: isTrainingEntry },
    { key: 'team', label: 'Team and shifts', type: 'records', max: 12000, records: 'team', shows: (d) => !isTrainingEntry(d), hint: 'Everyone can see these names on the event page: list only people who agreed. Picking an MMS account links the name to that member’s profile and record.' },
    { key: 'itinerary', label: 'Itinerary', type: 'records', max: 6000, records: 'itinerary', shows: isHike },
    { key: 'fees', label: 'Fees', type: 'records', max: 4000, records: 'fees', shows: isTrainingEntry, hint: 'What this session costs. Blank amount = TBA. Optional: only those who avail pay (e.g. a rental). Trainees only: officers and members joining the session don’t pay it. Speakers pay: speakers pay it too (otherwise they don’t).' },
    { ...DETAILS, type: 'rich' },
    { ...LINK, hint: 'For a hike, paste the AllTrails link of its trail: the event page shows the map. More routes? Link each one in Details.' },
    { key: 'poster', label: 'Poster', type: 'image', max: 500 },
    { key: 'photos', label: 'Photos', type: 'photos', max: 8000 },
  ],
  media: [
    { key: 'kind', label: 'Type', type: 'select', max: 20, required: true, options: [['album', 'Photo album'], ['video', 'Video'], ['publication', 'Publication'], ['archive', 'Archive item']] },
    { ...LINK, required: true },
    DETAILS,
  ],
  membership: [
    { key: 'section', label: 'Section', type: 'select', max: 20, required: true, options: [['requirements', 'Requirements'], ['fees', 'Fees'], ['steps', 'How to join'], ['benefits', 'Benefits']] },
    { key: 'body', label: 'Text', type: 'textarea', max: 2000, required: true },
  ],
  about: [
    { key: 'section', label: 'Page', type: 'select', max: 20, required: true, options: [['story', 'Our Story'], ['mission', 'Mission, values and creed'], ['history', 'History'], ['members', 'Members'], ['conservation', 'Conservation'], ['volunteer', 'Volunteer']] },
    { key: 'body', label: 'Text', type: 'textarea', max: 2000, required: true },
  ],
  trails: [
    { key: 'mountain', label: 'Mountain or trail', type: 'text', max: 200, required: true },
    { key: 'region', label: 'Region', type: 'text', max: 200 },
    DETAILS,
    LINK,
  ],
  destinations: [
    { key: 'region', label: 'Region or country', type: 'text', max: 200, required: true },
    DETAILS,
    LINK,
  ],
};

export interface Entry {
  id: string; page: ContentPage; title: string; data: Record<string, string>; status: EntryStatus;
  submittedBy: string; submittedByName: string; reviewedBy: string; note: string; updatedAt: number;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const millis = (v: unknown) => (v && typeof v === 'object' && 'toMillis' in v ? (v as { toMillis: () => number }).toMillis() : 0);
const STATUSES: EntryStatus[] = ['draft', 'pending', 'published', 'rejected'];

export function toEntry(id: string, d: Record<string, unknown>): Entry {
  const raw = (d.data && typeof d.data === 'object' ? d.data : {}) as Record<string, unknown>;
  const status = STATUSES.find((s) => s === d.status) ?? 'draft';
  return {
    id, page: d.page as ContentPage, title: str(d.title), status, data: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, str(v)])),
    submittedBy: str(d.submittedBy), submittedByName: str(d.submittedByName), reviewedBy: str(d.reviewedBy), note: str(d.note), updatedAt: millis(d.updatedAt),
  };
}

// Only the page's known fields, trimmed, blanks dropped.
export function cleanData(page: ContentPage, data: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of FIELDS[page]) {
    const value = (data[f.key] ?? '').trim();
    if (value && (!f.shows || f.shows(data))) out[f.key] = value; // hidden fields aren't saved
  }
  if (page === 'calendar' && data.rosterId) out.rosterId = data.rosterId;
  return out;
}

export function validateEntry(page: ContentPage, title: string, data: Record<string, string>): string {
  if (!title.trim()) return 'Add a title.';
  if (title.trim().length > 200) return 'The title is too long (max 200 characters).';
  const clean = cleanData(page, data);
  for (const f of FIELDS[page]) {
    const problem = fieldProblem(f, clean[f.key] ?? '');
    if (problem) return problem;
  }
  return '';
}

function fieldProblem(f: FieldDef, value: string): string {
  if (!value) return f.required ? `${f.label} is required.` : '';
  if (value.length > f.max) return `${f.label} is too long (max ${f.max} characters).`;
  if ((f.type === 'url' || f.type === 'image') && !/^https:\/\//i.test(value)) return `${f.label} must start with https://`;
  return f.type === 'image' ? posterLinkProblem(value) : '';
}

// Facebook links never make a lasting poster: page links aren't images, and image links (fbcdn) expire.
export function posterLinkProblem(url: string): string {
  const host = /^https?:\/\/([^/?#]+)/i.exec(url.trim())?.[1]?.toLowerCase() ?? '';
  if (/(^|\.)fbcdn\.net$/.test(host)) return 'Facebook image links stop working after a few days. Save the image from Facebook, then press Upload poster.';
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host)) return 'That is a Facebook page, not an image. Save the image from Facebook, then press Upload poster.';
  return '';
}

export interface EntryActions { edit: boolean; publish: boolean; reject: boolean; unpublish: boolean; remove: boolean }

// What one person may do with one entry: reviewers act on anything; a submitter on their own, if their group may publish.
export function entryActions(status: EntryStatus, who: { mine: boolean; canReview: boolean; canPublish: boolean }): EntryActions {
  const live = status === 'published';
  const mayAct = who.canReview || (who.mine && who.canPublish);
  return {
    edit: mayAct, // saving publishes; a live page is edited in place, never taken down first
    publish: mayAct && !live,
    reject: who.canReview && status === 'pending',
    unpublish: mayAct && live,
    remove: who.canReview || (who.mine && (status === 'draft' || status === 'pending')),
  };
}

export const entrySummary = (e: Entry) => (e.data.removed === '1' ? 'Removed from the calendar' : Object.values(e.data).filter(Boolean).slice(0, 2).join(' · '));
