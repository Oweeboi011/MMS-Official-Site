import { lazy, Suspense, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getSiteWorkflow } from '../../data/siteWorkflows';
import { stepGuide, type StepGuide } from '../../data/workflowGuidance';
import { workflowModeLabels, type SiteWorkflow, type WorkflowStep } from '../../data/workflowModel';

const WorkflowDiagram = lazy(() => import('./WorkflowDiagram'));
const LEGEND = ['Manual outside the site', 'Manual in the site', 'Reflect on the site', 'Automated by the site', 'Decision', 'Planned'];

// How the diagrams are drawn, kept while moving between workflows.
export interface DiagramView { shown: boolean; animate: boolean }

function Guide({ guide }: { guide?: StepGuide }) {
  if (!guide) return null;
  return (
    <>
      {guide.where && <p><strong>Where:</strong> {guide.where}</p>}
      {guide.data && <><p><strong>Enter or update:</strong></p><ul>{guide.data.map((d) => <li key={d}>{d}</li>)}</ul></>}
      {guide.ask && <p><strong>Not sure? Ask:</strong> {guide.ask}</p>}
    </>
  );
}

function StepCopy({ step, guide, onOpenDetails }: { step: WorkflowStep; guide?: StepGuide; onOpenDetails: (id: string) => void }) {
  const detailWorkflow = step.detailWorkflow ? getSiteWorkflow(step.detailWorkflow) : undefined;
  return (
    <>
      <p><strong>Who:</strong> {step.actor}</p>
      <p><strong>Action and check:</strong> {step.detail}</p>
      {step.substeps && (
        <ol>
          {step.substeps.map(([mode, instruction]) => (
            <li key={instruction}><strong>{workflowModeLabels[mode]}:</strong> {instruction}</li>
          ))}
        </ol>
      )}
      <Guide guide={guide} />
      {step.link && <p><strong>Open:</strong> <Link to={step.link.to}>{step.link.label}</Link></p>}
      {detailWorkflow && <p><button type="button" className="btn" onClick={() => onOpenDetails(detailWorkflow.id)}>View detailed steps: {detailWorkflow.title}</button></p>}
    </>
  );
}

function NextSteps({ workflow, id }: { workflow: SiteWorkflow; id: string }) {
  const next = workflow.connections.filter(([from]) => from === id);
  if (!next.length) return <p className="climb-muted">Last step of this path.</p>;
  return <p><strong>Next:</strong> {next.map(([, to, label]) => [label, workflow.steps[to].title].filter(Boolean).join(': ')).join(' · ')}</p>;
}

// One workflow: its diagram (optional, hidden first on phones), the step picked, and every step as text.
export default function WorkflowWalkthrough({ workflow, arrived, view, onView, selected, onSelect, onOpenDetails }: {
  workflow: SiteWorkflow; arrived: boolean; view: DiagramView; onView: (view: DiagramView) => void; selected: string | null;
  onSelect: (id: string) => void; onOpenDetails: (id: string, workflowId: string) => void;
}) {
  const step = selected === null ? undefined : workflow.steps[selected];
  const title = useRef<HTMLHeadingElement>(null);
  const picked = useRef<HTMLHeadingElement>(null);
  // Opened from a search result, a nested step or Back: that control is gone, so start reading here.
  useEffect(() => {
    const heading = arrived ? picked.current ?? title.current : null;
    heading?.focus();
    heading?.scrollIntoView?.({ block: 'center' });
  }, [arrived]);
  return (
    <section className="workflow-topic" aria-labelledby="workflow-topic">
      <h2 id="workflow-topic" ref={title} tabIndex={-1}>{workflow.title}</h2>
      <p>{workflow.intro}</p>
      <p className="workflow-start"><strong>For:</strong> {workflow.audience} <strong>Start here:</strong> {workflow.startHere}</p>
      <div className="editor-actions">
        <button type="button" className="chip" aria-expanded={view.shown} onClick={() => onView({ ...view, shown: !view.shown })}>{view.shown ? 'Hide diagram' : 'Show diagram'}</button>
        {view.shown && <label className="consent-check"><input type="checkbox" checked={view.animate} onChange={(e) => onView({ ...view, animate: e.target.checked })} /> Animate arrows</label>}
      </div>
      {view.shown && (
        <>
          <ul className="flow-legend">{LEGEND.map((l) => <li key={l}>{l}</li>)}</ul>
          <Suspense fallback={<p role="status">Loading diagram…</p>}>
            <WorkflowDiagram workflow={workflow} animate={view.animate} selected={selected} onSelect={(id) => onSelect(selected === id ? '' : id)} />
          </Suspense>
        </>
      )}
      <div aria-live="polite" className="workflow-step">
        {step && selected && (
          <>
            <h3 ref={picked} tabIndex={-1}>{step.title}</h3>
            <StepCopy step={step} guide={stepGuide(workflow.id, selected, step)} onOpenDetails={(id) => onOpenDetails(selected, id)} />
            <NextSteps workflow={workflow} id={selected} />
          </>
        )}
        {!step && view.shown && <p>Select a box for its details, or read every step below.</p>}
      </div>
      <details key={String(view.shown)} className="register-section" open={!view.shown}>
        <summary><strong>Read every step</strong></summary>
        <ol>
          {Object.entries(workflow.steps).map(([id, item]) => (
            <li key={id}>
              <h3>{item.title}</h3>
              <StepCopy step={item} guide={stepGuide(workflow.id, id, item)} onOpenDetails={(workflowId) => onOpenDetails(id, workflowId)} />
              <NextSteps workflow={workflow} id={id} />
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
