import { useRef, useState, type ReactNode } from 'react';
import { editorSections, type EditorSection } from '../../data/editorSections';
import type { CollectionSpec, Field, FormValues } from '../../data/siteSchemas';

export type EditorStep<T> = Omit<EditorSection, 'fields'> & { fields: T[] };

function badge(s: EditorStep<unknown>): string {
  if (s.missing.length) return `${s.missing.length} required`;
  return s.total ? `${s.filled}/${s.total}` : '';
}

const done = (s: EditorStep<unknown>) => !s.missing.length && s.filled > 0;

// Long forms (Edit climb): a numbered side menu with progress, one section at a time, Back / Next.
// Fields before the first section (the poster) join the first step.
export default function EditorSections({ spec, values, renderField }: { spec: CollectionSpec; values: FormValues; renderField: (f: Field) => ReactNode }) {
  const all = editorSections(spec, values);
  const top = all.find((s) => !s.title);
  const steps = all.filter((s) => s.title);
  if (top && steps[0]) steps[0] = { ...steps[0], fields: [...top.fields, ...steps[0].fields] };
  return <EditorSteps steps={steps} renderField={renderField} />;
}

function StepFields<T>({ steps, at, renderField, keepMounted }: { steps: EditorStep<T>[]; at: number; renderField: (field: T) => ReactNode; keepMounted: boolean }) {
  if (!keepMounted) return <>{steps[at].fields.map(renderField)}</>;
  return <>{steps.map((item, i) => <div key={item.title} hidden={i !== at} style={i === at ? { display: 'contents' } : undefined}>{item.fields.map(renderField)}</div>)}</>;
}

export function EditorSteps<T>({ steps, renderField, disabled = false, keepMounted = false, showProgress = true }: { steps: EditorStep<T>[]; renderField: (field: T) => ReactNode; disabled?: boolean; keepMounted?: boolean; showProgress?: boolean }) {
  const [current, setCurrent] = useState(steps[0]?.title ?? '');
  const pane = useRef<HTMLDivElement>(null);
  const at = Math.max(0, steps.findIndex((s) => s.title === current));
  const step = steps[at];
  const go = (i: number) => {
    setCurrent(steps[i].title);
    requestAnimationFrame(() => { // top of the new section; in a modal scroll only its body, or the dialog shifts
      const body = pane.current?.closest('.modal-body');
      if (body) body.scrollTop = 0;
      else pane.current?.scrollIntoView({ block: 'start' });
    });
  };
  if (!step) return null;
  const complete = steps.filter(done).length;
  return (
    <div className="editor-steps">
      <nav className="editor-rail" aria-label="Form sections">
        {showProgress && <p className="editor-rail-head">{complete} of {steps.length} sections filled<progress max={steps.length} value={complete} aria-hidden="true" /></p>}
        <ol>
          {steps.map((s, i) => (
            <li key={s.title}>
              <button type="button" disabled={disabled} aria-current={i === at ? 'step' : undefined} className={`editor-rail-item${s.missing.length ? ' is-missing' : ''}${done(s) ? ' is-done' : ''}`} onClick={() => go(i)}>
                <span className="editor-rail-dot" aria-hidden="true">{done(s) ? '✓' : i + 1}</span>
                <span className="editor-rail-title">{s.title}</span>
                {badge(s) && <small>{badge(s)}</small>}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <section className="editor-pane" ref={pane} aria-labelledby="editor-step-title">
        <header className="editor-pane-head">
          <p className="editor-pane-count">Step {at + 1} of {steps.length}</p>
          <h3 id="editor-step-title">{step.title}</h3>
          {step.note && <p className="editor-pane-note">{step.note}</p>}
          {step.missing.length > 0 && <p className="editor-pane-missing" role="note">Still needed: {step.missing.join(', ')}</p>}
        </header>
        <div className="editor-pane-fields">
          <StepFields steps={steps} at={at} renderField={renderField} keepMounted={keepMounted} />
        </div>
        <div className="editor-pane-nav">
          {at > 0 && <button type="button" className="btn" disabled={disabled} onClick={() => go(at - 1)}>← {steps[at - 1].title}</button>}
          {at < steps.length - 1 && <button type="button" className="btn btn-dark" disabled={disabled} onClick={() => go(at + 1)}>Next: {steps[at + 1].title} →</button>}
        </div>
      </section>
    </div>
  );
}
