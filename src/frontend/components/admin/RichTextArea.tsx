import { useRef, useState, type KeyboardEvent } from 'react';
import { link, toggleList, wrap, type Edit } from '../../lib/richEdit';

type Tool = (text: string, start: number, end: number) => Edit;
const TOOLS: [label: string, title: string, tool: Tool][] = [
  ['B', 'Bold (Ctrl+B)', (t, s, e) => wrap(t, s, e, '**', 'bold text')],
  ['I', 'Italic (Ctrl+I)', (t, s, e) => wrap(t, s, e, '*', 'italic text')],
  ['• List', 'Bulleted list', toggleList],
  ['Link', 'Link (https only)', link],
];

// A textarea with Bold, Italic, List and Link buttons that write the RichDoc marks (what the page renders).
export default function RichTextArea({ id, value, max, disabled = false, onChange }: { id: string; value: string; max: number; disabled?: boolean; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [full, setFull] = useState(false);
  const apply = (tool: Tool) => {
    const box = ref.current;
    if (!box) return;
    const next = tool(value, box.selectionStart, box.selectionEnd);
    setFull(next.text.length > max);
    if (next.text.length > max) return;
    onChange(next.text);
    requestAnimationFrame(() => { box.focus(); box.setSelectionRange(next.start, next.end); });
  };
  const keys = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const tool = { b: TOOLS[0][2], i: TOOLS[1][2] }[e.key.toLowerCase()];
    if (tool) { e.preventDefault(); apply(tool); }
  };
  return (
    <div className="rich-input">
      <div className="rich-toolbar" role="toolbar" aria-label="Formatting" aria-controls={id}>
        {TOOLS.map(([label, title, tool]) => (
          <button key={label} type="button" className="chip" disabled={disabled} title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={() => apply(tool)}>{label}</button>
        ))}
      </div>
      {full && <p role="status" className="field-hint">No room to add formatting: the box is at its {max}-character limit.</p>}
      <textarea ref={ref} id={id} disabled={disabled} maxLength={max} rows={6} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={keys} />
    </div>
  );
}
