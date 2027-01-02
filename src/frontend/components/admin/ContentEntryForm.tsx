import { Fragment, useEffect, useState } from 'react';
import { cleanData, FIELDS, validateEntry, type Entry, type FieldDef, type RecordsKey } from '../../data/contentEntries';
import { CONTENT_PAGES, rightsFor, type ContentPage } from '../../data/contentRights';
import type { EntryInput } from '../../services/contentEntries';
import EventPhotosField from './EventPhotosField';
import PosterField from './PosterField';
import RichTextArea from './RichTextArea';
import RecordsInput from '../RecordsInput';
import { RECORD_CARDS, RECORD_COLUMNS, RECORD_GROUP_BY, RECORD_GROUP_WORDS } from '../../data/recordColumns';
import EventExpenses from '../EventExpenses';
import { rowsFromForm, rowsProblem } from '../../data/records';
import FeesSummary from './FeesSummary';
import type { Uploader } from '../useUpload';
import { EditorSteps, type EditorStep } from './EditorSections';
import { listTrainingRecords, type Row } from '../../services/siteData';

const recordsProps = (key?: RecordsKey) => ({ columns: key ? RECORD_COLUMNS[key] : [], groupBy: key ? RECORD_GROUP_BY[key] : undefined, groupWords: key ? RECORD_GROUP_WORDS[key] : undefined, cards: key ? RECORD_CARDS.has(key) : false });

interface Person { role: string; groups: readonly string[] }

const EVENT_SECTIONS = [
  { title: 'Basics', keys: ['date', 'endDate', 'place', 'kind', 'course', 'trainingRecordId', 'bmcProper', 'required', 'hike'] },
  { title: 'Training', keys: ['activities', 'expectations', 'needs', 'officers'] },
  { title: 'Program', keys: ['agenda', 'speakers'] },
  { title: 'Team', keys: ['team'] },
  { title: 'Hike', keys: ['itinerary'] },
  { title: 'Fees', keys: ['fees'] },
  { title: 'Details', keys: ['details', 'url', 'poster', 'photos'] },
];

function eventSteps(data: Record<string, string>): EditorStep<FieldDef>[] {
  const visible = FIELDS.calendar.filter((f) => !f.shows || f.shows(data));
  const assigned = new Set(EVENT_SECTIONS.flatMap((s) => s.keys));
  return EVENT_SECTIONS.map(({ title, keys }, index) => {
    const fields = visible.filter((f) => keys.includes(f.key) || (index === 0 && !assigned.has(f.key)));
    const filled = fields.filter((f) => data[f.key]?.trim()).length;
    return { title, fields, filled, total: fields.length, missing: fields.filter((f) => f.required && !data[f.key]?.trim()).map((f) => f.label) };
  }).filter((s) => s.fields.length);
}

function TrainingRecordField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    listTrainingRecords().then((items) => { if (active) setRows(items); }, (e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'Could not load training records.'); });
    return () => { active = false; };
  }, []);
  const unavailableLabel = error ? 'Unavailable' : 'Loading…';
  return (
    <div className="editor-field">
      <label htmlFor="ce-trainingRecordId">Training record</label>
      <select id="ce-trainingRecordId" value={value} disabled={!rows} aria-describedby={error ? 'ce-trainingRecordId-error' : undefined} onChange={(e) => onChange(e.target.value)}>
        <option value="">{rows ? 'No training record' : unavailableLabel}</option>
        {value && rows && !rows.some((r) => r.id === value) && <option value={value}>Selected record unavailable</option>}
        {rows?.map((r) => <option key={r.id} value={r.id}>{String(r.data.title || 'Untitled')} ({r.id})</option>)}
      </select>
      {error && <span id="ce-trainingRecordId-error" role="alert">{error}</span>}
    </div>
  );
}

function Field({ def, value, onChange }: { def: FieldDef; value: string; onChange: (v: string) => void }) {
  const id = `ce-${def.key}`;
  let input = <input id={id} type={def.type === 'text' ? 'text' : def.type} maxLength={def.max} value={value} onChange={(e) => onChange(e.target.value)} />;
  if (def.type === 'textarea') input = <textarea id={id} maxLength={def.max} value={value} onChange={(e) => onChange(e.target.value)} />;
  if (def.type === 'rich') input = <RichTextArea id={id} max={def.max} value={value} onChange={onChange} />;
  if (def.type === 'records') input = <RecordsInput id={id} label={def.label} {...recordsProps(def.records)} value={value} disabled={false} onChange={(v) => onChange(v === '[]' ? '' : v) /* no rows = not filled in */} />;
  if (def.type === 'select') {
    input = (
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose…</option>
        {def.options?.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </select>
    );
  }
  const wide = def.type === 'textarea' || def.type === 'rich' || def.type === 'records';
  return <div className={wide ? 'editor-field editor-span' : 'editor-field'}><label htmlFor={id}>{def.label}{def.required ? ' *' : ''}</label>{def.hint && <small className="climb-muted">{def.hint}</small>}{input}</div>;
}

// One way to save (owner 2026-12-30): a draft of a published page took it off the site.
function Actions({ locked, onPublish, onCancel }: { locked: boolean; onPublish: () => void; onCancel: () => void }) {
  return (
    <div className="editor-actions">
      <button type="button" className="btn btn-primary" disabled={locked} onClick={onPublish}>Publish</button>
      <button type="button" className="link-button" disabled={locked} onClick={onCancel}>Cancel</button>
    </div>
  );
}

// Officers' costs save on their own, apart from the public entry.
function Expenses({ entry, recordId }: { entry?: Entry; recordId?: string }) {
  return entry ? <EventExpenses entryId={entry.id} recordId={recordId || undefined} title={entry.title} /> : <p className="climb-muted">Expenses: save the event first, then add them here or on its page.</p>;
}

// A team row missing its name or role would vanish from the page or show a role nobody entered.
const teamProblem = (data: Record<string, string>) => rowsProblem('Team and shifts', RECORD_COLUMNS.team, rowsFromForm(data.team)) ?? '';

// New or edited entry; saving publishes it. Only pages the person may publish are offered (BOT, ExeCom, admins, TCom on its pages).
export default function ContentEntryForm({ person, entry, draft, busy, onSave, onCancel, onUpload }: {
  person: Person; entry?: Entry; draft?: { page: ContentPage; title: string; data: Record<string, string> } | null; busy: boolean; onSave: (input: EntryInput) => Promise<boolean>; onCancel: () => void; onUpload: Uploader;
}) {
  const pages = CONTENT_PAGES.filter(([p]) => rightsFor(person, p).publish);
  const start = entry ?? draft;
  const [page, setPage] = useState<ContentPage>(start?.page ?? pages[0][0]);
  const [title, setTitle] = useState(start?.title ?? '');
  const [data, setData] = useState<Record<string, string>>(start?.data ?? {});
  const [error, setError] = useState('');
  const [uploads, setUploads] = useState(0); // the poster and photos can upload at the same time
  const uploading = uploads > 0;
  const locked = busy || uploading;
  const upload: Uploader = async (file, onProgress) => {
    setUploads((n) => n + 1);
    try { return await onUpload(file, onProgress); } finally { setUploads((n) => n - 1); }
  };
  const publish = async () => {
    if (locked) return;
    const problem = validateEntry(page, title, data) || teamProblem(cleanData(page, data)); // a hidden team isn't saved, so never blocks
    setError(problem);
    const original = entry ? { title: entry.title, data: entry.data, status: entry.status } : undefined;
    if (!problem && (await onSave({ id: entry?.id, page, title, data, status: 'published', ...(original && { original }) }))) onCancel();
  };
  const field = (def: FieldDef) => {
    const props = { def, value: data[def.key] ?? '', onChange: (v: string) => setData((d) => ({ ...d, [def.key]: v })) };
    if (def.key === 'trainingRecordId') return <TrainingRecordField key={def.key} value={props.value} onChange={props.onChange} />;
    if (def.key === 'fees') return <Fragment key={def.key}><Field {...props} /><FeesSummary fees={props.value} /></Fragment>;
    if (def.type === 'photos') return <EventPhotosField key={def.key} {...props} onUpload={upload} />;
    return def.type === 'image' ? <PosterField key={def.key} {...props} onUpload={upload} /> : <Field key={def.key} {...props} />;
  };
  return (
    <form className="register-form" onSubmit={(e) => e.preventDefault() /* Enter in a field must not publish */} noValidate>
      <div className="editor-field">
        <label htmlFor="ce-page">Page</label>
        <select id="ce-page" value={page} disabled={Boolean(start) || uploading} onChange={(e) => { setPage(e.target.value as ContentPage); setData({}); }}>
          {pages.map(([p, label]) => <option key={p} value={p}>{label}</option>)}
        </select>
      </div>
      <div className="editor-field"><label htmlFor="ce-title">Title *</label><input id="ce-title" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      {page === 'calendar'
        ? <div className="editor-span"><EditorSteps steps={eventSteps(data)} renderField={field} disabled={locked} /><Expenses entry={entry} recordId={data.trainingRecordId} /></div>
        : FIELDS[page].filter((def) => !def.shows || def.shows(data)).map(field)}
      {error && <p role="alert" className="field-error">{error}</p>}
      <Actions locked={locked} onPublish={() => void publish()} onCancel={onCancel} />
    </form>
  );
}
