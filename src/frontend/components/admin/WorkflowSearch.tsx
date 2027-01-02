import { useState } from 'react';
import { Link } from 'react-router-dom';
import { searchWorkflows } from '../../data/workflowSearch';

const MAX = 8;

// Finds a step in any workflow, or a page in the page guide. Opening a step clears the search.
export default function WorkflowSearch({ onOpen }: { onOpen: (workflowId: string, stepId: string) => void }) {
  const [text, setText] = useState('');
  const typed = text.trim().length > 1;
  const { steps, pages } = searchWorkflows(typed ? text : '');
  const open = (workflowId: string, stepId: string) => { setText(''); onOpen(workflowId, stepId); };
  const more = (n: number) => n > MAX && <p className="climb-muted">{n - MAX} more. Add a word to narrow it down.</p>;
  return (
    <>
      <div className="editor-field filter-wide"><label htmlFor="workflow-search">Search steps and pages</label><input id="workflow-search" type="search" placeholder="Example: refund" value={text} onChange={(e) => setText(e.target.value)} /></div>
      {typed && (
        <section className="workflow-pages" aria-label="Search results">
          <p role="status">{steps.length + pages.length ? `Steps found: ${steps.length}. Pages found: ${pages.length}.` : 'Nothing found. Try another word.'}</p>
          <ul>
            {steps.slice(0, MAX).map(({ workflow, id, step }) => (
              <li key={`${workflow.id}/${id}`}><button type="button" className="link-button" onClick={() => open(workflow.id, id)}>{step.title}</button> <small>{workflow.title}</small></li>
            ))}
          </ul>
          {more(steps.length)}
          <ul>{pages.slice(0, MAX).map((p) => <li key={p.name}>{p.to ? <Link to={p.to}>{p.name}</Link> : p.name} <small>{p.audience}</small></li>)}</ul>
          {more(pages.length)}
        </section>
      )}
    </>
  );
}
