import { Fragment } from 'react';
import { emptyRow, rowsFromForm, rowsToForm, type Column, type RecordRow } from '../data/records';
import AccountSelect from './admin/AccountSelect';

interface Props {
  id: string;
  label: string;
  columns: Column[];
  groupBy?: string; // rows grouped under this column's value (itinerary days), renamed in the group heading
  value: string; // rows as JSON (data/records.ts)
  disabled: boolean;
  onChange: (value: string) => void;
}

function Cell({ column, value, label, disabled, onChange }: { column: Column; value: string | boolean; label: string; disabled: boolean; onChange: (v: string | boolean) => void }) {
  if (column.kind === 'bool') return <input type="checkbox" aria-label={label} checked={value === true} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />;
  if (column.kind === 'account') return <AccountSelect label={label} value={String(value)} disabled={disabled} onChange={onChange} />;
  if (column.kind === 'select') {
    return (
      <select aria-label={label} value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose…</option>
        {column.options?.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  }
  // Long text (announcements): a box that grows with what's written.
  if (column.max && column.max > 300) return <textarea aria-label={label} maxLength={column.max} rows={2} value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
  return <input type="text" aria-label={label} maxLength={column.max} value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
}

// The run of rows sharing row i's group value: [first, last].
function runOf(rows: RecordRow[], key: string, i: number): [number, number] {
  let [a, b] = [i, i];
  while (a > 0 && rows[a - 1][key] === rows[i][key]) a -= 1;
  while (b < rows.length - 1 && rows[b + 1][key] === rows[i][key]) b += 1;
  return [a, b];
}

function GroupHead({ name, span, index, disabled, onRename, onAdd }: { name: string; span: number; index: number; disabled: boolean; onRename: (v: string) => void; onAdd: () => void }) {
  return (
    <tr className="records-group">
      <th colSpan={span} scope="colgroup">
        <input type="text" aria-label={`Day ${index} name`} value={name} disabled={disabled} maxLength={120} onChange={(e) => onRename(e.target.value)} />
        <button type="button" className="link-button" disabled={disabled} onClick={onAdd}>+ Add activity</button>
      </th>
    </tr>
  );
}

// Rows of small inputs with add / remove / move up, for list fields (fees, routes, officers, itinerary).
export default function RecordsInput({ id, label, columns, groupBy, value, disabled, onChange }: Props) {
  const rows = rowsFromForm(value);
  const set = (next: RecordRow[]) => onChange(rowsToForm(next));
  const edit = (i: number, key: string, v: string | boolean) => set(rows.map((r, j) => (j === i ? { ...r, [key]: v } : r)));
  const move = (i: number) => {
    const next = [...rows];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    set(next);
  };
  const shown = groupBy ? columns.filter((c) => c.key !== groupBy) : columns;
  const startsGroup = (i: number) => Boolean(groupBy) && (i === 0 || rows[i - 1][groupBy!] !== rows[i][groupBy!]);
  const days = groupBy ? new Set(rows.map((r) => r[groupBy])).size : 0;
  const rename = (i: number, v: string) => { const [a, b] = runOf(rows, groupBy!, i); set(rows.map((r, j) => (j >= a && j <= b ? { ...r, [groupBy!]: v } : r))); };
  const addTo = (i: number) => { const [, b] = runOf(rows, groupBy!, i); set([...rows.slice(0, b + 1), { ...emptyRow(columns), [groupBy!]: rows[i][groupBy!] }, ...rows.slice(b + 1)]); };
  return (
    <div className="records" id={id} role="group" aria-label={label}>
      <table>
        <thead><tr>{shown.map((c) => <th key={c.key} scope="col" style={c.max && c.max <= 20 ? { width: '8em' } : undefined /* short values: time, amount */}>{c.label}{c.required ? ' *' : ''}</th>)}<th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows.map((row, i) => (
            <Fragment key={i /* rows have no ids; position is the identity */}>
              {startsGroup(i) && <GroupHead name={String(row[groupBy!])} span={shown.length + 1} index={rows.slice(0, i + 1).filter((_, j) => startsGroup(j)).length} disabled={disabled} onRename={(v) => rename(i, v)} onAdd={() => addTo(i)} />}
              <tr>
                {shown.map((c) => (
                  <td key={c.key}><Cell column={c} value={row[c.key] ?? ''} label={`${c.label}, row ${i + 1}`} disabled={disabled} onChange={(v) => edit(i, c.key, v)} /></td>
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
        ? <button type="button" className="chip" disabled={disabled} onClick={() => set([...rows, { ...emptyRow(columns), [groupBy]: `Day ${days + 1}` }])}>+ Add day</button>
        : <button type="button" className="chip" disabled={disabled} onClick={() => set([...rows, emptyRow(columns)])}>Add row</button>}
    </div>
  );
}
