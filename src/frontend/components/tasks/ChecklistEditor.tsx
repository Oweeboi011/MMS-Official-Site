import { checklistRoom, formatChecklist, parseChecklist, type CheckItem } from '../../data/taskChecklist';

type Person = { uid: string; name: string };

// Item text stays one line (pasted breaks and tabs become spaces); Enter in a remark starts a new line.
const oneLine = (v: string) => v.replace(/[\t\r\n]+/g, ' ');

// Items live in the task as text lines; this edits them one row at a time, each with an optional remark and assignee.
export default function ChecklistEditor({ value, people, onChange }: { value: string; people: Person[]; onChange: (v: string) => void }) {
  const items = parseChecklist(value);
  const room = checklistRoom(value);
  const update = (next: typeof items) => onChange(formatChecklist(next));
  const patch = (n: number, change: Partial<CheckItem>) => update(items.map((x, i) => (i === n ? { ...x, ...change } : x)));
  // Someone who left the owner list stays selectable on items already assigned to them.
  const choices = (item: CheckItem) => (item.assignee && !people.some((p) => p.uid === item.assignee?.uid) ? [...people, item.assignee] : people);
  return (
    <fieldset className="task-checklist-editor">
      <legend>Checklist</legend>
      {items.map((item, n) => (
        <div key={n} className="editor-field">
          <input type="checkbox" aria-label={`Done: ${item.text}`} checked={item.done} onChange={(e) => patch(n, { done: e.target.checked })} />
          <textarea rows={1} aria-label={`Item ${n + 1}`} value={item.text} onChange={(e) => patch(n, { text: oneLine(e.target.value) })} />
          <textarea rows={1} aria-label={`Remarks, row ${n + 1}`} placeholder="Remarks" value={item.remark ?? ''} onChange={(e) => patch(n, { remark: e.target.value })} />
          <select aria-label={`Assigned to, row ${n + 1}`} value={item.assignee?.uid ?? ''} onChange={(e) => patch(n, { assignee: choices(item).find((p) => p.uid === e.target.value) })}>
            <option value="">Unassigned</option>
            {choices(item).map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
          </select>
          <button type="button" className="link-button" aria-label={`Remove row ${n + 1}`} onClick={() => update(items.filter((_, i) => i !== n))}>Remove</button>
        </div>
      ))}
      {room && <p className="climb-notice" role="note">{room}</p>}
      <button type="button" className="chip" onClick={() => update([...items, { text: 'New item', done: false }])}>Add item</button>
    </fieldset>
  );
}
