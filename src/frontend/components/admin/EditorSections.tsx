import { useState, type ReactNode } from 'react';
import { editorSections } from '../../data/editorSections';
import type { CollectionSpec, Field, FormValues } from '../../data/siteSchemas';

const anchor = (title: string) => `editor-sec-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

function progress(filled: number, total: number, missing: number) {
  if (missing) return `${missing} required`;
  return total ? `${filled}/${total}` : '';
}

// Long forms (Edit climb): a jump bar, then one fold per section with what it is for. Basics and any section
// with a blank required field start open, so nothing needed hides in a closed fold.
export default function EditorSections({ spec, values, renderField }: { spec: CollectionSpec; values: FormValues; renderField: (f: Field) => ReactNode }) {
  const sections = editorSections(spec, values);
  const first = sections.find((s) => s.title)?.title;
  const [open, setOpen] = useState<Set<string>>(() => new Set(sections.filter((s) => s.title === first || s.missing.length).map((s) => s.title)));
  const toggle = (title: string, on: boolean) => setOpen((o) => {
    const n = new Set(o);
    if (on) n.add(title);
    else n.delete(title);
    return n;
  });
  const jump = (title: string) => {
    toggle(title, true);
    requestAnimationFrame(() => document.getElementById(anchor(title))?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  };
  const titled = sections.filter((s) => s.title);
  return (
    <>
      <nav className="editor-jump" aria-label="Form sections">
        {titled.map((s) => (
          <button key={s.title} type="button" className={`chip${s.missing.length ? ' is-missing' : ''}`} onClick={() => jump(s.title)}>
            {s.title}{progress(s.filled, s.total, s.missing.length) && <small> · {progress(s.filled, s.total, s.missing.length)}</small>}
          </button>
        ))}
        <button type="button" className="link-button" onClick={() => setOpen(new Set(sections.map((s) => s.title)))}>Open all</button>
        <button type="button" className="link-button" onClick={() => setOpen(new Set())}>Close all</button>
      </nav>
      {sections.map((s) => (s.title ? (
        <details key={s.title} id={anchor(s.title)} className="editor-fold" open={open.has(s.title)} onToggle={(e) => toggle(s.title, e.currentTarget.open)}>
          <summary>
            <span className="editor-fold-title">{s.title}</span>
            {progress(s.filled, s.total, s.missing.length) && <span className={`editor-fold-count${s.missing.length ? ' is-missing' : ''}`}>{progress(s.filled, s.total, s.missing.length)}</span>}
          </summary>
          {s.note && <p className="editor-fold-note">{s.note}</p>}
          {s.fields.map(renderField)}
        </details>
      ) : <div key="top">{s.fields.map(renderField)}</div>))}
    </>
  );
}
