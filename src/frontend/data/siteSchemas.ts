// Admin editor fields per site collection. Mirrors src/backend/firebase/firestore.rules (rules are the real check).
import { groupUrl } from './facebookPost';
import { HEADING_BLOCKS } from './headings';
import { leadershipRoleRank } from './leadershipRoles';
import { flatCodec, groupedCodec, rowsFromForm, rowsProblem, rowsToForm, type Column, type RecordsCodec } from './records';

type FieldKind = 'text' | 'longText' | 'lines' | 'records' | 'int' | 'bool' | 'select' | 'date' | 'link' | 'account' | 'properSession';

export interface Field {
  key: string; // dotted keys (socials.facebook) are nested maps in Firestore
  label: string;
  kind: FieldKind;
  required?: boolean;
  max?: number;
  rich?: boolean; // longText: formatting toolbar; the page renders it with RichDoc
  options?: readonly string[];
  optionLabels?: Record<string, string>; // select: shown text per stored option
  allow?: 'image'; // links: also accept a site image path
  keepEmpty?: boolean; // rules need the key even when blank
  range?: readonly [number, number]; // int bounds
  defaultOn?: boolean; // bool shown ticked on new docs
  linesAreLinks?: boolean; // lines: each must be https://
  columns?: Column[]; // records
  codec?: RecordsCodec; // records: stored shape <-> rows
  hint?: string;
  upload?: 'poster' | 'qr' | 'photo' | 'photos'; // link: Upload button (public image; poster = editor banner); lines: several photos
  section?: string; // editor heading (with a divider) before the first field of each section
  groupBy?: string; // records: rows grouped under this column (itinerary days)
  cards?: boolean; // records: each row as a card of labelled fields (many columns)
  fills?: string; // account: picking one also sets this field to the account's name
  reuse?: (current: FormValues, others: FormValues[]) => { from: string; value: string }[]; // copy from other docs
  showIf?: (values: FormValues) => boolean; // hidden (value kept) while false, e.g. training-only fields
}

export interface ListColumn { label: string; get: (doc: Doc) => string }

export interface CollectionSpec {
  id: string;
  label: string;
  fields: Field[];
  titleField: string; // shown in the list
  photoField?: string; // image link shown as a thumbnail beside the title in the list
  singleton?: string; // fixed doc id (siteSettings/site)
  readOnly?: boolean; // admins read and delete only (inquiries)…
  fixed?: string[]; // shown but not editable or saved (the rules keep these for others)
  editable?: string[]; // …except these fields (follow-up)
  check?: (values: FormValues) => string | null; // cross-field rules
  todo?: (values: FormValues) => string[]; // advisory checklist shown above the form (not blocking)
  sectionNotes?: Record<string, string>; // set: sections fold, each with this line on what it is for
  orderBy?: { field: string; desc?: boolean }; // list order (default: unordered)
  where?: { field: string; value: string }; // list only matching docs (one account's posts)
  defaults?: Doc; // values a New row starts with (the account it belongs to)
  derive?: (values: FormValues) => FormValues; // fills hidden fields from the others before saving
  newTitle?: string; // pop-up title for a New row, as an action ("New FAQ"); default "<label>: new"
  findable?: boolean; // a Find box above the list, over the columns shown
  columns?: ListColumn[]; // list table columns (default: just the titleField)
  rowLink?: (id: string) => { to: string; label: string }; // page for the selected row
}

const text = (key: string) => (d: Doc) => (typeof d[key] === 'string' || typeof d[key] === 'number' ? String(d[key]) : '');
export const column = (label: string, key: string): ListColumn => ({ label, get: text(key) });

const listDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayColumn = (label: string, key: string): ListColumn => ({
  label,
  get: (d) => {
    const v = d[key];
    if (v && typeof v === 'object' && 'toDate' in v) return listDay.format((v as { toDate: () => Date }).toDate());
    return typeof v === 'string' ? v : '';
  },
});

export const listColumns = (spec: CollectionSpec): ListColumn[] => spec.columns ?? [column(spec.fields.find((f) => f.key === spec.titleField)?.label ?? 'Name', spec.titleField)];

const order: Field = { key: 'order', label: 'Order', kind: 'int', required: true };
const published: Field[] = [
  { key: 'published', label: 'Published', kind: 'bool' },
  { key: 'publishedAt', label: 'Publish date', kind: 'date', required: true },
];

const statColumns: Column[] = [
  { key: 'value', label: 'Number or short text', required: true, max: 20 },
  { key: 'label', label: 'Label', required: true, max: 60 },
];
const groupColumns: Column[] = [
  { key: 'name', label: 'Group name', required: true, max: 60 },
  { key: 'url', label: 'Group address', kind: 'link', required: true, max: 300 },
];
const stepColumns: Column[] = [
  { key: 'tag', label: 'Tag (e.g. 01 / TRAIN)', required: true, max: 30 },
  { key: 'title', label: 'Title', required: true, max: 80 },
  { key: 'description', label: 'Description', required: true, max: 200 },
];

const headingColumns: Column[] = [
  { key: 'block', label: 'Block or section', kind: 'select', required: true, options: HEADING_BLOCKS },
  { key: 'eyebrow', label: 'Small label above', max: 60 },
  { key: 'title', label: 'Title (" / " starts a new line on Home: top)', max: 120 },
  { key: 'intro', label: 'Intro text', max: 600 },
];

const sectionColumns: Column[] = [
  { key: 'section', label: 'Section heading', required: true, max: 80 },
  { key: 'title', label: 'Item title', required: true, max: 80 },
  { key: 'description', label: 'Item text', required: true, max: 240 },
];

export const siteCollections: CollectionSpec[] = [
  {
    id: 'announcements', label: 'Announcements', newTitle: 'New announcement', titleField: 'title',
    columns: [column('Title', 'title'), column('Category', 'category'), column('Published', 'published')],
    fields: [
      { key: 'title', label: 'Title', kind: 'text', required: true, max: 200 },
      { key: 'summary', label: 'Summary (**bold** allowed)', kind: 'longText', required: true, max: 2000 },
      { key: 'category', label: 'Category', kind: 'select', required: true, options: ['Climbs', 'Training', 'Outreach', 'Organization', 'SART'] },
      { key: 'link', label: 'Link on this site (optional)', kind: 'text', max: 200, hint: 'A page path like /climbs/abc or /merch/abc. New climbs and merch fill it in.' },
      ...published,
    ],
    check: (v) => (/^(\/[\w-][\w/-]*)?$/.test(String(v.link ?? '').trim()) ? null : 'Link must be a page path like /climbs/abc.'),
  },
  {
    id: 'merch', label: 'Merch', newTitle: 'New merch item', titleField: 'title', // ADR 0017: pre-orders, paid by GCash receipt
    columns: [column('Item', 'title'), column('Price', 'price'), dayColumn('Order by', 'orderDeadline'), column('Orders open', 'ordersOpen'), column('Published', 'published')],
    rowLink: (id) => ({ to: `/admin/merch/${id}`, label: 'Orders, sizes, CSV →' }),
    fields: [
      { key: 'title', label: 'Item', kind: 'text', required: true, max: 120, hint: 'E.g. Nasugbu Trilogy climb shirt.' },
      { key: 'description', label: 'Details', kind: 'longText', rich: true, required: true, max: 4000, hint: 'Material, colours, size chart, when and where to claim. Use the toolbar for bold, italic, lists and links.' },
      { key: 'photos', label: 'Photos', kind: 'lines', linesAreLinks: true, max: 1000, upload: 'photos', hint: 'First photo is the cover. Up to 20.' },
      { key: 'price', label: 'Price per piece (₱)', kind: 'int', required: true, range: [0, 100000] },
      { key: 'sizes', label: 'Sizes (one per line)', kind: 'lines', max: 40, hint: 'E.g. XS, S, M, L, XL, 2XL. Blank = one size.' },
      { key: 'orderDeadline', label: 'Order by', kind: 'date', hint: 'Orders close after this day. Blank = until you untick Orders open.' },
      { key: 'climbId', label: 'Climb (optional)', kind: 'text', max: 40, hint: 'The climb id from its page link (/climbs/<id>): the item shows on that climb page.' },
      { key: 'gcashName', label: 'Own GCash account name (blank = MMS QR)', kind: 'text', max: 120, section: 'Payment', hint: 'Leave the three GCash fields blank to use the MMS QR (Site settings → Payment).' },
      { key: 'gcashNumber', label: 'GCash number', kind: 'text', max: 20 },
      { key: 'gcashQrUrl', label: 'GCash / QR Ph code', kind: 'link', upload: 'qr', hint: 'Upload the QR image, then Save.' },
      { key: 'ordersOpen', label: 'Orders open', kind: 'bool', defaultOn: true, section: 'Publish' },
      { key: 'published', label: 'Published', kind: 'bool' },
    ],
  },
  {
    id: 'committees', label: 'Committees', newTitle: 'New committee', titleField: 'title',
    columns: [column('Committee', 'title'), column('Head', 'headName'), column('Head title', 'headTitle')],
    fields: [
      { key: 'tag', label: 'Tag', kind: 'text', required: true, max: 40 },
      { key: 'title', label: 'Title', kind: 'text', required: true, max: 120 },
      { key: 'headTitle', label: 'Head title (Head, Commander…)', kind: 'text', required: true, max: 40 },
      { key: 'headUid', label: 'Head MMS account (fills the head name)', kind: 'account', fills: 'headName' },
      { key: 'headName', label: 'Head name', kind: 'text', max: 120, keepEmpty: true },
      { key: 'description', label: 'Description', kind: 'longText', max: 1000, keepEmpty: true },
      order,
    ],
  },
  {
    id: 'surveys', label: 'Surveys', newTitle: 'New survey', titleField: 'title',
    columns: [column('Survey', 'title'), column('Audience', 'audience'), column('Status', 'status'), column('Closes', 'closes')],
    fields: [
      { key: 'title', label: 'Title', kind: 'text', required: true, max: 200 },
      { key: 'description', label: 'Description', kind: 'longText', max: 2000, keepEmpty: true },
      { key: 'audience', label: 'Audience', kind: 'select', required: true, options: ['Members', 'Guests', 'Everyone'] },
      { key: 'status', label: 'Status', kind: 'select', required: true, options: ['Open', 'Closed'] },
      { key: 'formUrl', label: 'Form link (https://…; leave empty until the form exists)', kind: 'link' },
      { key: 'closes', label: 'Closes (e.g. Nov 7, 2026)', kind: 'text', max: 40 },
    ],
  },
  {
    id: 'faqs', label: 'FAQs', newTitle: 'New FAQ', titleField: 'q',
    fields: [
      { key: 'q', label: 'Question', kind: 'text', required: true, max: 300 },
      { key: 'a', label: 'Answer', kind: 'longText', required: true, max: 2000 },
      order,
    ],
  },
  {
    id: 'glossary', label: 'Glossary', newTitle: 'New glossary term', titleField: 'term',
    columns: [column('Term', 'term'), column('Meaning', 'name')],
    fields: [
      { key: 'term', label: 'Term', kind: 'text', required: true, max: 20 },
      { key: 'name', label: 'Full name', kind: 'text', required: true, max: 120 },
      { key: 'about', label: 'Meaning', kind: 'longText', required: true, max: 1000 },
    ],
  },
  {
    id: 'media', label: 'Media', newTitle: 'New photo or album', titleField: 'title',
    columns: [column('Title', 'title'), column('Kind', 'kind'), column('Place', 'place'), column('Credit', 'credit')],
    fields: [
      { key: 'kind', label: 'Kind', kind: 'select', required: true, options: ['video', 'photo', 'album'] },
      { key: 'title', label: 'Title', kind: 'text', required: true, max: 200 },
      { key: 'url', label: 'Link (https://… or /images/name.webp)', kind: 'link', required: true, allow: 'image', hint: 'Videos: a YouTube link plays on the page.' },
      { key: 'poster', label: 'Poster image', kind: 'link', allow: 'image' },
      { key: 'place', label: 'Place', kind: 'text', max: 200 },
      { key: 'credit', label: 'Credit', kind: 'text', max: 300 },
      order,
    ],
  },
  {
    id: 'reviews', label: 'Reviews', newTitle: 'New review', titleField: 'name',
    columns: [column('Climb', 'climbTitle'), column('Name', 'name'), column('Rating', 'rating')],
    fields: [
      { key: 'climbTitle', label: 'Climb', kind: 'text', required: true, max: 200 },
      { key: 'name', label: 'Name (with consent)', kind: 'text', required: true, max: 120 },
      { key: 'rating', label: 'Rating (1–5)', kind: 'int', required: true, range: [1, 5] },
      { key: 'quote', label: 'Quote', kind: 'longText', required: true, max: 1000 },
      ...published,
    ],
  },
  {
    id: 'siteSettings', label: 'Site settings', titleField: 'motto', singleton: 'site',
    check: (v) => (rowsFromForm(v.facebookGroups).every((r) => !String(r.url ?? '').trim() || groupUrl(r.url)) ? null : 'Facebook groups: use the group’s address, like https://www.facebook.com/groups/123, or the link from its Share button.'),
    fields: [
      { key: 'previewNotice', label: 'Preview banner (blank = hidden)', kind: 'text', max: 300 },
      { key: 'motto', label: 'Motto', kind: 'text', max: 200 },
      { key: 'membershipEmail', label: 'Membership email', kind: 'text', max: 200 },
      { key: 'contactName', label: 'Contact name', kind: 'text', max: 120 },
      { key: 'contactPhone', label: 'Contact phone', kind: 'text', max: 40 },
      { key: 'photoAlbumsUrl', label: 'Photo albums link', kind: 'link' },
      { key: 'socials.facebook', label: 'Facebook', kind: 'link' },
      { key: 'socials.instagram', label: 'Instagram', kind: 'link' },
      { key: 'socials.youtube', label: 'YouTube', kind: 'link' },
      { key: 'socials.tiktok', label: 'TikTok', kind: 'link' },
      { key: 'facebookGroups', label: 'Facebook groups to post in', kind: 'records', columns: groupColumns, codec: flatCodec(groupColumns), hint: 'Shown to admins on climbs and events, to paste a ready-made post. Address like https://www.facebook.com/groups/123. Blank = the two MMS groups set at the start.' },
      { key: 'guestSteps', label: 'Guest steps: first climb (up to 6, Join MMS page)', kind: 'records', columns: stepColumns, codec: flatCodec(stepColumns) },
      { key: 'joinSteps', label: 'How to join steps (up to 6)', kind: 'records', columns: stepColumns, codec: flatCodec(stepColumns) },
      { key: 'journey', label: 'MMS journey cards (up to 4)', kind: 'records', columns: stepColumns, codec: flatCodec(stepColumns) },
      { key: 'gcashQrUrl', label: 'MMS payment QR (GCash / QR Ph)', kind: 'link', upload: 'qr', section: 'Payment', hint: 'Used for every climb and merch payment unless one has its own. To replace it, upload the new QR, then Save.' },
      { key: 'gcashName', label: 'MMS account name', kind: 'text', max: 120 },
      { key: 'gcashNumber', label: 'MMS GCash number', kind: 'text', max: 20 },
      { key: 'headings', label: 'Headings (home blocks and section pages)', kind: 'records', columns: headingColumns, codec: flatCodec(headingColumns), hint: 'One row per block. A part left blank keeps the current text.' },
    ],
  },
  {
    id: 'programPages', label: 'Program pages', newTitle: 'New program page', titleField: 'slug',
    columns: [column('Page', 'slug'), column('Intro', 'intro')],
    fields: [
      { key: 'slug', label: 'Page', kind: 'select', required: true, options: ['bmcm', 'amc', 'outdoor-skills', 'first-aid', 'leadership', 'safety', 'open-climbs', 'outreach', 'sart'] },
      { key: 'intro', label: 'Intro (under the title)', kind: 'longText', max: 600 },
      { key: 'facts', label: 'Numbers at the top (up to 6)', kind: 'records', columns: statColumns, codec: flatCodec(statColumns), hint: 'Leave a part empty to keep the sample for it. Only enter confirmed facts.' },
      { key: 'sections', label: 'Sections', kind: 'records', columns: sectionColumns, codec: groupedCodec('section', 'items', sectionColumns), hint: 'One row per item; rows with the same section heading form one section. Replaces all sample sections.' },
      { key: 'checklistTitle', label: 'Checklist title', kind: 'text', max: 120 },
      { key: 'checklist', label: 'Checklist (one item per line)', kind: 'lines', max: 160 },
      { key: 'ctaTitle', label: 'Call to action: title', kind: 'text', max: 120 },
      { key: 'ctaText', label: 'Call to action: text', kind: 'longText', max: 400 },
      { key: 'ctaLabel', label: 'Call to action: button label', kind: 'text', max: 60 },
    ],
  },
  {
    // Facts come from Wikipedia weekly (refreshMountains); admins only set the Climbs Committee's ratings.
    id: 'mountains', label: 'Mountains', newTitle: 'New mountain', titleField: 'name', orderBy: { field: 'elevationM', desc: true },
    columns: [column('Mountain', 'name'), column('Elevation (m)', 'elevationM'), column('Provinces', 'provinces'), column('Trail class', 'trailClass')],
    fields: [
      { key: 'type', label: 'Type', kind: 'select', options: ['Minor', 'Major'] },
      { key: 'trailClass', label: 'Trail class (e.g. 3/9, or 3/9 (Ambangeg) · 7/9 (Akiki))', kind: 'text', max: 60 },
      { key: 'note', label: 'Climbs Committee note', kind: 'longText', max: 500 },
    ],
  },
  {
    id: 'inquiries', label: 'Inquiries', titleField: 'name', readOnly: true, editable: ['followUp', 'followUpNote'],
    columns: [column('Name', 'name'), column('Email', 'email'), column('Interest', 'interest'), column('Follow-up', 'followUp')],
    fields: [
      { key: 'name', label: 'Name', kind: 'text' },
      { key: 'email', label: 'Email', kind: 'text' },
      { key: 'phone', label: 'Phone', kind: 'text' },
      { key: 'interest', label: 'Interest', kind: 'text' },
      { key: 'message', label: 'Message', kind: 'longText' },
      { key: 'followUp', label: 'Follow-up', kind: 'select', options: ['Replied', 'Joined a climb', 'Enrolled in BMCM', 'No reply'], hint: 'Blank = not answered yet. Reply by email, then set this.' },
      { key: 'followUpNote', label: 'Follow-up note (admins only)', kind: 'longText', max: 1000 },
    ],
  },
];

// Fields an admin may not change: all of a read-only collection except its `editable` ones.
export const fixedFields = (spec: CollectionSpec) => (spec.readOnly ? spec.fields.map((f) => f.key).filter((k) => !spec.editable?.includes(k)) : spec.fixed ?? []);

const BODIES: Record<string, string> = { execom: 'Executive Committee (ExeCom)', tcomm: 'Training Committee (TCom)', bot: 'Board of Trustees (BOT)', appointed: 'Appointed (Financial Auditor, Tribe Representative)', batch: 'Batch officers (profiles only, not on Leadership)' };

// Leadership posts (public /about/leadership). Edited per account in Admin → Users (MMS roles), not Site content.
export function leadershipSpec(uid: string, name: string): CollectionSpec {
  return {
    id: 'officers', label: 'Leadership positions', newTitle: 'Add leadership position', titleField: 'role', where: { field: 'uid', value: uid }, defaults: { uid, name },
    columns: [column('Position', 'role'), { label: 'Body', get: (d) => BODIES[String(d.body)] ?? String(d.body ?? '') }, column('Term', 'term'), { label: 'Status', get: (d) => (d.current === true ? 'Current' : 'Past') }],
    fields: [
      { key: 'body', label: 'Body', kind: 'select', required: true, options: Object.keys(BODIES), optionLabels: BODIES },
      { key: 'role', label: 'Position', kind: 'text', required: true, max: 120, hint: 'ExeCom: President, Vice President, Secretary, Treasurer, PRO. TCom: TCC, ATCC, TFO. Batch: BC, ABC, Secretary, Treasurer, PRO.' },
      { key: 'batch', label: 'Batch year', kind: 'text', max: 4, hint: 'The training batch they serve, e.g. 2025.', showIf: (v) => v.body === 'batch' },
      { key: 'current', label: 'Current term', kind: 'bool', defaultOn: true, hint: 'Untick to end a term early. Past positions need a term.' },
      { key: 'term', label: 'Term', kind: 'text', max: 40, hint: 'Enter a year or range, e.g. 2026 or 2025–2027. Future terms appear under Upcoming leaders.' },
      { key: 'name', label: 'Name shown on Leadership', kind: 'text', required: true, max: 120, hint: 'Filled from the account; change only if they go by another name.' },
      { key: 'uid', label: 'MMS account', kind: 'text', max: 128, showIf: () => false },
      { ...order, showIf: () => false },
    ],
    derive: (v) => ({ ...v, order: String(leadershipRoleRank(String(v.body), String(v.role)) + 1) }),
    check: (v) => {
      if (v.body === 'batch' && !/^\d{4}$/.test(String(v.batch ?? '').trim())) return 'Batch officers need their batch year, e.g. 2025.';
      return v.current !== true && !String(v.term ?? '').trim() ? 'Past officers need a term.' : null;
    },
  };
}

export type FormValues = Record<string, string | boolean>;
type RawValue = FormValues[string] | undefined;
export type Doc = Record<string, unknown>;


const getPath = (doc: Doc, key: string): unknown =>
  key.split('.').reduce<unknown>((v, k) => (v && typeof v === 'object' ? (v as Doc)[k] : undefined), doc);

// Dates are calendar days in Manila (saved as Manila midnight).
const manilaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' });
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const asDateInput = (v: unknown): string => {
  const d = v && typeof v === 'object' && 'toDate' in v ? (v as { toDate: () => Date }).toDate() : null;
  if (d) return manilaDay.format(d);
  return typeof v === 'string' && ISO_DAY.test(v) ? v : ''; // legacy text date: saving stores a Timestamp
};

// Fields whose stored value isn't what the form edits (a map, list or timestamp in a text field).
export function lockedKeys(spec: CollectionSpec, doc: Doc = {}): string[] {
  return spec.fields
    .filter((f) => {
      const v = getPath(doc, f.key);
      if (v === undefined || v === null) return false;
      if (f.kind === 'date') return !(typeof v === 'object' && 'toDate' in v) && !(typeof v === 'string' && ISO_DAY.test(v));
      const list = listKinds[f.kind];
      if (list) return list.locked(v);
      return f.kind === 'bool' ? typeof v !== 'boolean' : typeof v === 'object';
    })
    .map((f) => f.key);
}

// Firestore doc → form strings/booleans.
export function toForm(spec: CollectionSpec, doc: Doc = {}): FormValues {
  return Object.fromEntries(spec.fields.map((f) => {
    const v = getPath(doc, f.key);
    if (f.kind === 'bool') return [f.key, v === true || (v === undefined && f.defaultOn === true)];
    if (f.kind === 'date') return [f.key, asDateInput(v)];
    const list = listKinds[f.kind];
    if (list) return [f.key, list.toForm(f, v)];
    if (f.kind === 'link' && v === '#') return [f.key, '']; // older surveys stored '#' for "no form yet"
    return [f.key, v === undefined || v === null || typeof v === 'object' ? '' : String(v)];
  }));
}

// Form → Firestore fields. Blank optional fields are left out, or set to `cleared` (deleteField) when editing.
export function fromForm(spec: CollectionSpec, values: FormValues, toTimestamp: (d: Date) => unknown, cleared?: unknown): Doc {
  const doc: Doc = {};
  for (const f of spec.fields) {
    const raw = values[f.key];
    const value = convert(f, raw, toTimestamp) ?? cleared;
    if (value === undefined) continue;
    const [head, tail] = f.key.split('.');
    if (tail) doc[head] = { ...(doc[head] as Doc | undefined), [tail]: value };
    else doc[head] = value;
  }
  return doc;
}

function convert(f: Field, raw: RawValue, toTimestamp: (d: Date) => unknown): unknown {
  if (f.kind === 'bool') return raw === true;
  const list = listKinds[f.kind];
  if (list) return list.store(f, raw);
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) return f.required || f.keepEmpty ? text : undefined;
  if (f.kind === 'int') return Number.parseInt(text, 10);
  if (f.kind === 'date') return toTimestamp(new Date(`${text}T00:00:00+08:00`));
  return text;
}

const lines = (raw: RawValue) => (typeof raw === 'string' ? raw.split('\n').map((l) => l.trim()).filter(Boolean) : []);

const SITE_IMAGE = /^\/images\/[\w-]+\.(webp|jpg|jpeg|png|svg)$/;
const linkOk = (f: Field, text: string) =>
  /^https:\/\/\S+$/.test(text) || (f.allow === 'image' && SITE_IMAGE.test(text));

// First problem the rules would reject, so admins see why before saving.
function formatProblem(f: Field, text: string): string | null {
  if (f.kind === 'select' && !f.options?.includes(text)) return `${f.label}: pick one of the options.`;
  if (f.kind === 'int') {
    if (!/^-?\d+$/.test(text) || !Number.isSafeInteger(Number(text))) return `${f.label} must be a whole number.`;
    if (f.range && (Number(text) < f.range[0] || Number(text) > f.range[1])) return `${f.label}: ${f.range[0]} to ${f.range[1]}.`;
  }
  if (f.kind === 'link' && !linkOk(f, text)) return `${f.label} must start with https://.`;
  return null;
}

function linesProblem(f: Field, raw: RawValue): string | null {
  const items = lines(raw);
  if (!items.length) return f.required ? `${f.label} is required.` : null;
  if (f.max && items.some((l) => l.length > f.max!)) return `${f.label}: each line at most ${f.max} characters.`;
  return f.linesAreLinks && items.some((l) => !/^https:\/\/\S+$/.test(l)) ? `${f.label}: every line must start with https://.` : null;
}

// Kinds stored as arrays: how each is locked, shown, stored and checked.
interface ListKind {
  locked: (stored: unknown) => boolean;
  toForm: (f: Field, stored: unknown) => string;
  store: (f: Field, raw: RawValue) => unknown;
  problem: (f: Field, raw: RawValue) => string | null;
}
const nonEmpty = (v: unknown) => (Array.isArray(v) && v.length ? v : undefined);
const listKinds: Partial<Record<FieldKind, ListKind>> = {
  lines: {
    locked: (v) => !(Array.isArray(v) && v.every((x) => typeof x === 'string')),
    toForm: (_f, v) => (Array.isArray(v) ? v.join('\n') : ''),
    store: (_f, raw) => nonEmpty(lines(raw)),
    problem: linesProblem,
  },
  records: {
    locked: (v) => !Array.isArray(v),
    toForm: (f, v) => rowsToForm(f.codec?.decode(v) ?? []),
    store: (f, raw) => nonEmpty(f.codec?.encode(rowsFromForm(raw))),
    problem: (f, raw) => rowsProblem(f.label, f.columns ?? [], rowsFromForm(raw)),
  },
};

function fieldProblem(f: Field, raw: RawValue): string | null {
  const list = listKinds[f.kind];
  if (list) return list.problem(f, raw);
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) return f.required && f.kind !== 'bool' ? `${f.label} is required.` : null;
  const max = f.max ?? (f.kind === 'link' ? 500 : undefined); // rules cap links at 500
  if (max && text.length > max) return `${f.label}: at most ${max} characters.`;
  return formatProblem(f, text);
}

export function validate(spec: CollectionSpec, values: FormValues, locked: string[] = []): string | null {
  for (const f of spec.fields) {
    if (locked.includes(f.key)) continue; // kept as stored, not sent
    const problem = fieldProblem(f, values[f.key]);
    if (problem) return problem;
  }
  return spec.check?.(values) ?? null;
}
