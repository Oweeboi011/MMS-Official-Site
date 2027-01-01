import { Fragment, useEffect, useId, useState } from 'react';
import { emptyRow, rowsFromForm, rowsToForm, type Column, type GroupWords, type RecordRow } from '../data/records';
import AccountSelect, { accounts } from './admin/AccountSelect';

interface Props {
  id: string;
  label: string;
  columns: Column[];
  groupBy?: string; // rows grouped under this column's value (itinerary days), renamed in the group heading
  groupWords?: GroupWords; // default: Day, activity
  cards?: boolean; // each row a card of labelled fields (many columns, e.g. per-mountain stats)
  value: string; // rows as JSON (data/records.ts)
  disabled: boolean;
  onChange: (value: string) => void;
}

type Fill = Record<string, string>; // other columns a cell sets with its own (an account's name)

// Fits a text box to its content where CSS field-sizing isn't supported (Firefox, older Safari).
const grow = (el: HTMLTextAreaElement | null) => {
  if (!el || (typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content'))) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 2}px`;
};

// Which text box a free-text column gets: 'multi' (Enter = new line), 'wrap' (grows, one line) or none (short input, suggestions).
const textBox = (column: Column): 'multi' | 'wrap' | null => {
  if ((column.max ?? 0) > 300 || /^notes?$/.test(column.key)) return 'multi';
  return !column.suggestions && (column.max ?? 999) > 20 ? 'wrap' : null;
};

function TextCell({ multiline, max, value, label, disabled, onChange }: { multiline: boolean; max?: number; value: string; label: string; disabled: boolean; onChange: (v: string) => void }) {
  return <textarea ref={grow} aria-label={label} maxLength={max} rows={multiline ? 2 : 1} className={multiline ? undefined : 'records-wrap'} value={value} disabled={disabled}
    onKeyDown={(e) => { if (!multiline && e.key === 'Enter') e.preventDefault(); }}
    onChange={(e) => { grow(e.target); onChange(multiline ? e.target.value : e.target.value.replace(/[\r\n]+/g, ' ')); }} />;
}

function Cell({ column, value, label, disabled, onChange }: { column: Column; value: string | boolean; label: string; disabled: boolean; onChange: (v: string | boolean, fill?: Fill) => void }) {
  const suggestionsId = useId();
  if (column.kind === 'bool') return <input type="checkbox" aria-label={label} checked={value === true} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />;
  if (column.kind === 'date') return <input type="date" aria-label={label} value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
  if (column.kind === 'account') return <AccountSelect label={label} value={String(value)} disabled={disabled} onChange={(uid, name) => onChange(uid, column.fills && uid ? { [column.fills]: name } : undefined)} />;
  if (column.kind === 'select') {
    return (
      <select aria-label={label} value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose…</option>
        {column.options?.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  }
  // Long text and notes: Enter starts a new line. Other text wraps and grows but stays one line (Enter does nothing).
  const box = textBox(column);
  if (box) return <TextCell multiline={box === 'multi'} max={column.max} value={String(value)} label={label} disabled={disabled} onChange={onChange} />;
  return <><input type="text" aria-label={label} maxLength={column.max} list={column.suggestions ? suggestionsId : undefined} value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    {column.suggestions && <datalist id={suggestionsId}>{column.suggestions.map((option) => <option key={option} value={option} />)}</datalist>}</>;
}

// The run of rows sharing row i's group value: [first, last].
function runOf(rows: RecordRow[], key: string, i: number): [number, number] {
  let [a, b] = [i, i];
  while (a > 0 && rows[a - 1][key] === rows[i][key]) a -= 1;
  while (b < rows.length - 1 && rows[b + 1][key] === rows[i][key]) b += 1;
  return [a, b];
}

const DAYS: GroupWords = { group: 'Day', row: 'activity' };

// "Shift 4", or the next number no group uses (groups can be removed or renamed).
function nextGroup(rows: RecordRow[], key: string, word: string): string {
  const used = new Set(rows.map((r) => r[key]));
  let n = used.size + 1;
  while (used.has(`${word} ${n}`)) n += 1;
  return `${word} ${n}`;
}

// The name is saved on leaving the box: a half-typed or empty one could match the group above and merge them.

function GroupHead({ name, words, span, index, disabled, onRename, onAdd }: { name: string; words: GroupWords; span: number; index: number; disabled: boolean; onRename: (v: string) => void; onAdd: () => void }) {
  const [draft, setDraft] = useState(name);
  const [shownName, setShownName] = useState(name);
  // Follows a rename without remounting: a new button would lose the click that ended the edit.
  if (name !== shownName) { setShownName(name); setDraft(name); }
  const commit = () => { if (draft.trim() && draft !== name) onRename(draft); else setDraft(name); };
  return (
    <tr className="records-group">
      <th colSpan={span} scope="colgroup">
        <input type="text" aria-label={`${words.group} ${index} name`} value={draft} disabled={disabled} maxLength={120} onChange={(e) => setDraft(e.target.value)} onBlur={commit} />
        <button type="button" className="link-button" disabled={disabled} onClick={onAdd}>+ Add {words.row}</button>
      </th>
    </tr>
  );
}

type CardsProps = Omit<Props, 'groupBy' | 'groupWords' | 'cards' | 'value' | 'onChange'> & { rows: RecordRow[]; set: (rows: RecordRow[]) => void };
const accountControlled = (columns: Column[], row: RecordRow, key: string) =>
  columns.some((c) => c.kind === 'account' && c.fills === key && Boolean(row[c.key]));

// One card per row, fields in the editor grid; the card is titled by its first column (e.g. the mountain's name).
function Cards({ id, label, columns, rows, disabled, set }: CardsProps) {
  const edit = (i: number, key: string, v: string | boolean, fill?: Fill) => set(rows.map((r, j) => (j === i ? { ...r, ...fill, [key]: v } : r)));
  return (
    <div className="records" id={id} role="group" aria-label={label}>
      {rows.map((row, i) => (
        <fieldset key={i /* position is the identity */} className="editor-form">
          <legend>{String(row[columns[0].key] || `Row ${i + 1}`)}</legend>
          {columns.map((c) => {
            const cell = <Cell column={c} value={row[c.key] ?? ''} label={`${c.label}, row ${i + 1}`} disabled={disabled || accountControlled(columns, row, c.key)} onChange={(v, fill) => edit(i, c.key, v, fill)} />;
            if (c.kind === 'bool') return <label key={c.key} className="editor-field editor-bool">{cell}{c.label}</label>;
            return <label key={c.key} className={`editor-field${c.max && c.max <= 20 ? ' is-short' : ''}${textBox(c) === 'multi' ? ' is-full' : ''}`}>{c.label}{c.required ? ' *' : ''}{cell}</label>;
          })}
          <div className="records-actions">
            {i > 0 && <button type="button" className="link-button" disabled={disabled} onClick={() => set([...rows.slice(0, i - 1), row, rows[i - 1], ...rows.slice(i + 1)])}>↑ Move up</button>}
            <button type="button" className="link-button" disabled={disabled} onClick={() => set(rows.filter((_, j) => j !== i))}>Remove</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="chip" disabled={disabled} onClick={() => set([...rows, emptyRow(columns)])}>Add row</button>
    </div>
  );
}

// Rows of small inputs with add / remove / move up, for list fields (fees, routes, officers, itinerary).
export default function RecordsInput({ id, label, columns, groupBy, groupWords = DAYS, cards, value, disabled, onChange }: Props) {
  // Rows saved before grouping (no day yet) start under the first group.
  const rows = rowsFromForm(value).map((r) => (groupBy && !r[groupBy] ? { ...r, [groupBy]: `${groupWords.group} 1` } : r));
  useEffect(() => {
    const linked = columns.filter((column) => column.kind === 'account' && column.fills);
    if (!linked.some((column) => rowsFromForm(value).some((row) => row[column.key]))) return undefined;
    let active = true;
    accounts().then((choices) => {
      if (!active) return;
      let changed = false;
      const current = rowsFromForm(value).map((row) => {
        const next = { ...row };
        for (const column of linked) {
          const account = choices.find((choice) => choice.uid === row[column.key]);
          if (account && column.fills && next[column.fills] !== account.name) {
            next[column.fills] = account.name;
            changed = true;
          }
        }
        return next;
      });
      if (changed) onChange(rowsToForm(current));
    }, () => { /* AccountSelect reports this failure. */ });
    return () => { active = false; };
  }, [columns, value, onChange]);
  const set = (next: RecordRow[]) => onChange(rowsToForm(next));
  if (cards) return <Cards id={id} label={label} columns={columns} rows={rows} disabled={disabled} set={set} />;
  const edit = (i: number, key: string, v: string | boolean, fill?: Fill) => set(rows.map((r, j) => (j === i ? { ...r, ...fill, [key]: v } : r)));
  const move = (i: number) => {
    const next = [...rows];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    set(next);
  };
  const shown = groupBy ? columns.filter((c) => c.key !== groupBy) : columns;
  const startsGroup = (i: number) => Boolean(groupBy) && (i === 0 || rows[i - 1][groupBy!] !== rows[i][groupBy!]);
  const rename = (i: number, v: string) => { const [a, b] = runOf(rows, groupBy!, i); set(rows.map((r, j) => (j >= a && j <= b ? { ...r, [groupBy!]: v } : r))); };
  const addTo = (i: number) => { const [, b] = runOf(rows, groupBy!, i); set([...rows.slice(0, b + 1), { ...emptyRow(columns), [groupBy!]: rows[i][groupBy!] }, ...rows.slice(b + 1)]); };
  return (
    <div className="records" id={id} role="group" aria-label={label}>
      {rows.length === 0 && <p className="climb-muted">None yet.</p>}
      <table hidden={rows.length === 0 /* a header strip with no rows reads as broken */}>
        <thead><tr>{shown.map((c) => <th key={c.key} scope="col" style={c.max && c.max <= 20 ? { width: '13em' } : undefined /* short values: time ("5:00–6:00 AM"), amount */}>{c.label}{c.required ? ' *' : ''}</th>)}<th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows.map((row, i) => (
            <Fragment key={i /* rows have no ids; position is the identity */}>
              {startsGroup(i) && <GroupHead name={String(row[groupBy!])} words={groupWords} span={shown.length + 1} index={rows.slice(0, i + 1).filter((_, j) => startsGroup(j)).length} disabled={disabled} onRename={(v) => rename(i, v)} onAdd={() => addTo(i)} />}
              <tr>
                {shown.map((c) => (
                  <td key={c.key}><Cell column={c} value={row[c.key] ?? ''} label={`${c.label}, row ${i + 1}`} disabled={disabled || accountControlled(columns, row, c.key)} onChange={(v, fill) => edit(i, c.key, v, fill)} /></td>
                ))}
                <td className="records-actions">
                  {i > 0 && <button type="button" className="link-button" disabled={disabled} onClick={() => move(i)} aria-label={`Move row ${i + 1} up`}>↑</button>}
                  <button type="button" className="link-button" disabled={disabled} onClick={() => set(rows.filter((_, j) => j !== i))} aria-label={`Remove row ${i + 1}`}>Remove</button>
                </td>
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
      {groupBy
        ? <button type="button" className="chip" disabled={disabled} onClick={() => set([...rows, { ...emptyRow(columns), [groupBy]: nextGroup(rows, groupBy, groupWords.group) }])}>+ Add {groupWords.group.toLowerCase()}</button>
        : <button type="button" className="chip" disabled={disabled} onClick={() => set([...rows, emptyRow(columns)])}>Add row</button>}
    </div>
  );
}
