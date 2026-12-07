import { formatChecklist, parseChecklist, type CheckItem } from '../../data/taskExtras';

// Boxes wrap long text, but storage is one line per item with a tab before the remark: pasted breaks and tabs become spaces.
const oneLine = (v: string) => v.replace(/[\t\r\n]+/g, ' ');

// Items live in the task as text lines; this edits them one row at a time, each with an optional remark.
export default function ChecklistEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const items = parseChecklist(value);
  const update = (next: typeof items) => onChange(formatChecklist(next));
  const patch = (n: number, change: Partial<CheckItem>) => update(items.map((x, i) => (i === n ? { ...x, ...change } : x)));
  return (
    <fieldset className="task-checklist-editor">
      <legend>Checklist</legend>
      {items.map((item, n) => (
        <div key={n} className="editor-field">
          <input type="checkbox" aria-label={`Done: ${item.text}`} checked={item.done} onChange={(e) => patch(n, { done: e.target.checked })} />
          <textarea rows={1} aria-label={`Item ${n + 1}`} value={item.text} onChange={(e) => patch(n, { text: oneLine(e.target.value) })} />
          <textarea rows={1} aria-label={`Remarks, row ${n + 1}`} placeholder="Remarks" value={item.remark ?? ''} onChange={(e) => patch(n, { remark: oneLine(e.target.value) })} />
          <button type="button" className="link-button" onClick={() => update(items.filter((_, i) => i !== n))}>Remove item {n + 1}</button>
        </div>
      ))}
      <button type="button" className="chip" onClick={() => update([...items, { text: 'New item', done: false }])}>Add item</button>
    </fieldset>
  );
}
