import { Fragment, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fixedFields, listColumns, lockedKeys, toForm, validate, type CollectionSpec, type Field, type FormValues } from '../data/siteSchemas';
import { untouchedIntake } from '../data/trainingIntake';
import { loadEditableRow, MAX_ROWS, removeRow, saveRow, type Row } from '../services/siteData';
import { uploadMyPoster } from '../services/uploads';
import AccountSelect from './admin/AccountSelect';
import PhotosField from './admin/PhotosField';
import PosterField from './admin/PosterField';
import ProperSessionSelect from './admin/ProperSessionSelect';
import QuickPicks from './admin/QuickPicks';
import ReuseSelect from './admin/ReuseSelect';
import RecordsInput from './RecordsInput';
import Modal from './Modal';
import type { Uploader } from './useUpload';
import { useCollectionRows } from './useCollectionRows';
import RichTextArea from './admin/RichTextArea';
import EditorSections from './admin/EditorSections';
import ConfirmButton from './ConfirmButton';

// Acronyms (FAQs) keep their capitals.
const lowerLabel = (label: string) => label.replace(/\b(?![A-Z]{2,}s?\b)\w+/g, (w) => w.toLowerCase());

const NEW = '__new__';

// Rules errors arrive as permission-denied: say what that usually means.
const failure = (action: 'saved' | 'deleted', e: unknown) => {
  if ((e as { code?: string }).code !== 'permission-denied') return `Not ${action}: ${(e as Error).message}`;
  return action === 'saved'
    ? 'Not saved: the database rejected it. Check required fields, lengths and links, and that you may edit this.'
    : 'Not deleted: the database refused. Check that you may still edit this.';
};

type OnField = (v: string | boolean, also?: FormValues) => void; // also: other fields set with it (an account fills a name)
interface InputProps { field: Field; value: string | boolean; disabled: boolean; onChange: OnField }

function Control({ field, value, disabled, onChange }: InputProps) {
  const id = `field-${field.key}`;
  const text = String(value);
  const onText = (e: { target: { value: string } }) => onChange(e.target.value);
  switch (field.kind) {
    case 'bool':
      return <input id={id} disabled={disabled} type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />;
    case 'select':
      return (
        <select id={id} disabled={disabled} value={text} onChange={onText}>
          <option value="">Choose…</option>
          {field.options?.map((o) => <option key={o} value={o}>{field.optionLabels?.[o] ?? o}</option>)}
        </select>
      );
    case 'records':
      return <RecordsInput id={id} label={field.label} columns={field.columns ?? []} groupBy={field.groupBy} cards={field.cards} value={text} disabled={disabled} onChange={onChange} />;
    case 'longText':
      if (field.rich) return <RichTextArea id={id} disabled={disabled} max={field.max ?? 4000} value={text} onChange={onChange} />;
      return <textarea id={id} disabled={disabled} rows={4} maxLength={field.max} value={text} onChange={onText} />;
    case 'lines':
      return <textarea id={id} disabled={disabled} rows={field.kind === 'lines' ? 6 : 4} maxLength={field.max} value={text} onChange={onText} />;
    default:
      return <input id={id} disabled={disabled} type={{ int: 'number', date: 'date' }[field.kind as string] ?? 'text'} maxLength={field.max} value={text} onChange={onText} />;
  }
}

// Picking an account also fills its name field.
function AccountControl({ field, value, disabled, onChange }: InputProps) {
  return <AccountSelect id={`field-${field.key}`} label={field.label} value={String(value)} disabled={disabled} onChange={(uid, name) => onChange(uid, field.fills && name ? { [field.fills]: name } : undefined)} />;
}

const SessionControl = ({ field, value, disabled, onChange }: InputProps) => <ProperSessionSelect id={`field-${field.key}`} value={String(value)} disabled={disabled} onChange={onChange} />;

const PICKERS: Partial<Record<Field['kind'], typeof Control>> = { account: AccountControl, properSession: SessionControl };

// Poster: the editor's banner; QR and photo: a plain image field.
const IMAGE_NOUNS: Partial<Record<NonNullable<Field['upload']>, string>> = { qr: 'QR code', photo: 'photo' };
const imageKind = (upload: NonNullable<Field['upload']>) => (IMAGE_NOUNS[upload] ? { noun: IMAGE_NOUNS[upload] } : { banner: true });

const LOCKED = 'Stored in another format: kept as is (edit in the Firebase console).';

function TickField({ locked, ...input }: InputProps & { locked: boolean }) {
  const { label, hint } = input.field;
  return (
    <div>
      <label className="consent-check"><Control {...input} /> {label}</label>
      {[hint, locked && LOCKED].map((line) => line && <small key={line} className="climb-muted">{line}</small>)}
    </div>
  );
}

function FieldInput({ field, value, readOnly, locked, onChange, onUpload }: { field: Field; value: string | boolean; readOnly: boolean; locked: boolean; onChange: OnField; onUpload: Uploader }) {
  if (field.upload && !readOnly && !locked) {
    return field.upload === 'photos'
      ? <PhotosField id={`field-${field.key}`} label={field.label} hint={field.hint} value={String(value)} onChange={onChange} onUpload={onUpload} />
      : <PosterField def={{ key: field.key, label: field.label, type: 'image', max: 500 }} value={String(value)} onChange={onChange} onUpload={onUpload} {...imageKind(field.upload)} />;
  }
  const disabled = readOnly || locked;
  if (field.kind === 'bool') return <TickField {...{ field, value, disabled, locked, onChange }} />;
  const Input = PICKERS[field.kind] ?? Control;
  return (
    <div className={`editor-field editor-${field.kind}`}>
      <label htmlFor={`field-${field.key}`}>{field.label}{field.required ? ' *' : ''}</label>
      <Input {...{ field, value, disabled, onChange }} />
      {field.hint && <small>{field.hint}</small>}
      {locked && <small>{LOCKED}</small>}
    </div>
  );
}

// A saved row's own page (e.g. a climb's registrations).
function RowLink({ spec, selected }: { spec: CollectionSpec; selected: string | null }) {
  if (!spec.rowLink || !selected || selected === NEW) return null;
  const { to, label } = spec.rowLink(selected);
  return <p><Link className="btn" to={to}>{label}</Link></p>;
}

// Decorative: the row's name sits beside it. A link that no longer opens shows nothing.
function RowPhoto({ spec, row }: { spec: CollectionSpec; row: Row }) {
  const [broken, setBroken] = useState('');
  const src = spec.photoField && row.data[spec.photoField];
  if (typeof src !== 'string' || !src || src === broken) return null;
  return <img className="row-photo" src={src} alt="" width={48} height={48} loading="lazy" onError={() => setBroken(src)} />;
}

function RowList({ spec, rows, selected, busy, onPick }: { spec: CollectionSpec; rows: Row[]; selected: string | null; busy: boolean; onPick: (id: string | null) => void }) {
  const columns = listColumns(spec);
  const [find, setFind] = useState('');
  const needle = find.trim().toLowerCase();
  const shown = needle ? rows.filter((r) => columns.some((c) => c.get(r.data).toLowerCase().includes(needle))) : rows;
  return (
    <div className="editor-list">
      {!spec.readOnly && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onPick(null)}>{spec.small?.add ?? 'New'}</button>}
      {spec.findable && rows.length > 0 && <div className="editor-field"><label htmlFor={`find-${spec.id}`}>Find in the list</label><input id={`find-${spec.id}`} type="search" value={find} onChange={(e) => setFind(e.target.value)} /></div>}
      {rows.length > 0 && !shown.length && <p role="status">No match.</p>}
      {shown.length > 0 && (
        <div className="admin-table">
          <table>
            <caption className="sr-only">{spec.label}</caption>
            <thead><tr>{columns.map((c) => <th key={c.label} scope="col">{c.label}</th>)}</tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className={r.id === selected ? 'is-active' : undefined}>
                  {columns.map((c, i) => {
                    const text = c.get(r.data) || (i === 0 ? r.id : '');
                    return i === 0
                      ? <th key={c.label} scope="row"><button type="button" className="link-button" aria-current={r.id === selected} disabled={busy} onClick={() => onPick(r.id)}><RowPhoto spec={spec} row={r} />{text}</button></th>
                      : <td key={c.label}>{text}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!rows.length && <p>No {lowerLabel(spec.label)} yet.</p>}
      {rows.length >= MAX_ROWS && <p>Showing the first {MAX_ROWS}. Older entries: Firebase console.</p>}
    </div>
  );
}

interface FormProps {
  spec: CollectionSpec;
  values: FormValues;
  others: FormValues[]; // the other rows, for fields that copy from them
  locked: string[];
  busy: boolean;
  canDelete: boolean;
  isNew: boolean;
  onChange: (changed: FormValues) => void; // only the changed fields
  onSave: () => void;
  onDelete: () => Promise<void>;
}

type Opening = 'loading' | { error: string } | null;

function OpenedForm({ opening, onRetry, children }: { opening: Opening; onRetry: () => void; children: ReactNode }) {
  if (opening === 'loading') return <p role="status">Loading Training fees…</p>;
  if (opening) return <><p role="alert">Couldn’t open this Training record: {opening.error}</p><button type="button" className="btn" onClick={onRetry}>Retry</button></>;
  return children;
}

function Todo({ items }: { items: string[] }) {
  if (!items.length) return null;
  return <div className="editor-todo" role="note"><strong>Before opening this climb:</strong><ul>{items.map((i) => <li key={i}>{i}</li>)}</ul></div>;
}

function SaveButton({ spec: { small }, values, isNew, disabled }: Pick<FormProps, 'spec' | 'values' | 'isNew'> & { disabled: boolean }) {
  return (
    <>
      {small && <small role="status">{small.summary(values)}</small>}
      <button type="submit" className="btn btn-primary" disabled={disabled}>{small && isNew ? small.add : 'Save'}</button>
    </>
  );
}

function EditorForm({ spec, values, others, locked, busy, canDelete, isNew, onChange, onSave, onDelete }: FormProps) {
  const fixed = fixedFields(spec);
  const readOnly = fixed.length === spec.fields.length;
  const [uploads, setUploads] = useState(0); // Save waits for these
  const upload: Uploader = async (file, onProgress) => {
    setUploads((n) => n + 1);
    try { return await uploadMyPoster(file, onProgress); } finally { setUploads((n) => n - 1); }
  };
  const fieldRow = (f: Field, heading: boolean) => (
    <Fragment key={f.key}>
      {heading && f.section && <h3 className="editor-section">{f.section}</h3>}
      <FieldInput field={f} value={values[f.key]} readOnly={fixed.includes(f.key)} locked={locked.includes(f.key)}
        onChange={(v, also) => onChange({ [f.key]: v, ...(f.clears && { [f.clears]: '' }), ...also })} onUpload={upload} />
      {f.picks && <QuickPicks label={f.label} options={f.picks(values)} value={String(values[f.key])} disabled={busy} onPick={(v) => onChange({ [f.key]: v })} />}
      {f.reuse && !readOnly && !locked.includes(f.key) && (
        <ReuseSelect id={`reuse-${f.key}`} options={f.reuse(values, others)} disabled={busy} onPick={(v) => onChange({ [f.key]: v })} />
      )}
    </Fragment>
  );
  return (
    <form className={spec.sectionNotes ? 'editor-form is-stepped' : 'editor-form'} onSubmit={(e) => { e.preventDefault(); onSave(); }}>
      <Todo items={spec.todo?.(values) ?? []} />
      {spec.sectionNotes
        ? <EditorSections spec={spec} values={values} renderField={(f) => fieldRow(f, false)} />
        : spec.fields.filter((f) => !f.showIf || f.showIf(values)).map((f) => fieldRow(f, true))}
      <div className="editor-actions">
        {!readOnly && <SaveButton spec={spec} values={values} isNew={isNew} disabled={busy || uploads > 0} />}
        {canDelete && (
          <ConfirmButton className="btn btn-dark" label="Delete" title={`Delete ${String(values[spec.titleField] ?? '') || 'this record'}?`} confirm="Delete for good" disabled={busy} action={onDelete}>
            <p>This removes it from {spec.label} for good. It can’t be undone.</p>
          </ConfirmButton>
        )}
      </div>
    </form>
  );
}

// `initialId` opens that row once the list loads (/admin?edit=<id>). `only`: that row alone, no list or delete
// (Edit climb on the climb page); `onSaved` runs after a save. `preset`: start a new row with these values.
export default function CollectionEditor({ spec, onBusyChange, initialId, only = false, onSaved, preset, version }: { spec: CollectionSpec; onBusyChange?: (busy: boolean) => void; initialId?: string; only?: boolean; onSaved?: (id: string) => void; preset?: Parameters<typeof toForm>[1]; version?: number }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [values, setValues] = useState<FormValues>(toForm(spec));
  const [locked, setLocked] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState<Opening>(null);
  const openRequest = useRef(0);
  const loadedForm = useRef<FormValues>({});
  const loadedFees = useRef<unknown[] | undefined>(undefined);
  const current = useRef<string | null>(null);
  const inFlight = useRef(false); // a ref, not state: two fast clicks share one render

  const open = useCallback((id: string | null, list: Row[]) => {
    const request = ++openRequest.current;
    current.current = id ?? NEW;
    setSelected(current.current);
    const row = list.find((r) => r.id === id);
    const show = (data: Row['data'] | undefined) => {
      loadedFees.current = spec.id === 'climbs' && data?.type === 'training' && Array.isArray(data.fees) ? data.fees : undefined;
      loadedForm.current = toForm(spec, data);
      setValues(loadedForm.current);
      setLocked(lockedKeys(spec, data));
      setOpening(null);
    };
    if (spec.id !== 'climbs' || row?.data.type !== 'training') {
      show(row?.data ?? (id === null ? spec.defaults : undefined));
      return;
    }
    setOpening('loading');
    void loadEditableRow(spec, row).then(
      (data) => { if (request === openRequest.current) show(data); },
      (err: unknown) => {
        if (request === openRequest.current) setOpening({ error: err instanceof Error ? err.message : 'Request failed.' });
      },
    );
  }, [spec]);

  // No form before data: a blank save would wipe siteSettings.
  const { rows, loaded, error, reload, clearError, live } = useCollectionRows(spec, (list) => {
    if (spec.singleton) open(spec.singleton, list);
    else if (preset) {
      open(null, list);
      setValues(toForm(spec, preset)); // as if stored: same normalising as any row
    } else if (initialId && list.some((r) => r.id === initialId)) {
      open(initialId, list);
    }
  }, version);

  const run = async (action: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    onBusyChange?.(true);
    try { await action(); } finally {
      inFlight.current = false;
      onBusyChange?.(false);
      if (live.current) setBusy(false);
    }
  };

  const close = () => { ++openRequest.current; current.current = null; setSelected(null); setStatus(null); };

  const save = () => run(async () => {
    const final = spec.derive ? spec.derive(values) : values;
    const problem = validate(spec, final, locked);
    if (problem) return setStatus(problem);
    const editing = selected;
    const keep = [...locked, ...untouchedIntake(loadedForm.current, final)];
    try {
      const id = await saveRow(spec, editing === NEW ? null : editing, final, keep, loadedFees.current);
      // From here the row exists: a second Save must update it, not add another.
      if (current.current === editing) { current.current = id; setSelected(id); }
      const list = await reload();
      if (!list) return setStatus('Saved, but the list could not reload. Refresh the page.');
      const shown = list.some((r) => r.id === id);
      if (spec.small) close();
      else if (current.current === id && shown) open(id, list); // admin may have moved on to another row
      setStatus(shown ? 'Saved.' : `Saved (beyond the first ${MAX_ROWS} shown).`);
      onSaved?.(id);
    } catch (e) {
      setStatus(failure('saved', e));
    }
  });

  const remove = () => run(async () => {
    if (!selected || selected === NEW) return;
    const target = selected;
    try {
      await removeRow(spec, target);
      if (current.current === target) { current.current = null; setSelected(null); }
      setStatus((await reload()) ? 'Deleted.' : 'Deleted, but the list could not reload. Refresh the page.');
    } catch (e) {
      throw new Error(failure('deleted', e), { cause: e }); // shown in the confirm dialog
    }
  });

  const reuses = spec.fields.some((f) => f.reuse);
  const others = useMemo(() => (reuses ? rows.filter((r) => r.id !== selected).map((r) => toForm(spec, r.data)) : []), [reuses, rows, selected, spec]);
  const pick = (id: string | null) => { open(id, rows); setStatus(null); clearError(); };
  // A late upload merges into the latest values, and is dropped once another row is open.
  const change = (changed: FormValues) => { if (current.current === selected) setValues((v) => ({ ...v, ...changed })); };
  const form = selected && (
    <OpenedForm opening={opening} onRetry={() => pick(selected)}>
      <EditorForm key={selected} spec={spec} values={values} others={others} locked={locked} busy={busy}
        canDelete={selected !== NEW && !spec.singleton && !only} isNew={selected === NEW} onChange={change} onSave={save} onDelete={remove} />
    </OpenedForm>
  );
  const title = selected === NEW ? spec.newTitle ?? `${spec.label}: new` : String(rows.find((r) => r.id === selected)?.data[spec.titleField] ?? '') || spec.label;
  return <Layout spec={spec} only={only} loaded={loaded} error={error} message={status ?? error} list={<RowList spec={spec} rows={rows} selected={selected} busy={busy} onPick={pick} />} link={<RowLink spec={spec} selected={selected} />} form={form || null} title={title} onClose={close} busy={busy} />;
}

// What shows when: a list editor opens the picked row in a modal (owner ask 2026-12-15); a singleton or a
// single-row editor (Edit climb, already in a modal) shows its form inline.
interface LayoutProps { spec: CollectionSpec; only: boolean; loaded: boolean; error: string | null; message: string | null; list: ReactNode; link: ReactNode; form: ReactNode; title: string; onClose: () => void; busy: boolean }
function Layout({ spec, only, loaded, error, message, list, link, form, title, onClose, busy }: LayoutProps) {
  const status = message && <p className="account-message" role="status">{message}</p>;
  const inModal = loaded && !spec.singleton && !only && Boolean(form);
  return (
    <div className={spec.singleton ? 'editor is-single' : 'editor'}>
      {loaded ? <Body {...{ spec, only, list, link, form }} /> : !error && <p>Loading…</p>}
      {inModal ? <Modal title={title} onClose={onClose} busy={busy} wide={!spec.small}>{link}{form}{status}</Modal> : status}
    </div>
  );
}

function Body({ spec, only, list, link, form }: Pick<LayoutProps, 'spec' | 'only' | 'list' | 'link' | 'form'>) {
  if (!spec.singleton && !only) return list;
  return <>{!only && link}{form ?? (only && <p role="status">This climb isn’t in the editor’s list. Edit it from Admin.</p>)}</>;
}
