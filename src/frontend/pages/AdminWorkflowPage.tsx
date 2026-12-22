import { seesWorkflow } from '../data/contentRights';
import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminOnly from '../components/admin/AdminOnly';
import { workflowPages } from '../data/siteWorkflowPages';
import { getSiteWorkflow, siteWorkflowSections } from '../data/siteWorkflows';
import { stepGuide, type StepGuide } from '../data/workflowGuidance';
import { workflowModeLabels, type SiteWorkflow, type WorkflowStep } from '../data/workflowModel';

const WorkflowDiagram = lazy(() => import('../components/admin/WorkflowDiagram'));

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

function Walkthrough({ workflow, animate, selected, onSelect, onOpenDetails }: {
  workflow: SiteWorkflow; animate: boolean; selected: string | null;
  onSelect: (id: string) => void; onOpenDetails: (id: string, workflowId: string) => void;
}) {
  const step = selected === null ? undefined : workflow.steps[selected];
  return (
    <section className="workflow-topic" aria-labelledby="workflow-topic">
      <h2 id="workflow-topic">{workflow.title}</h2>
      <p>{workflow.intro}</p>
      <p className="workflow-start"><strong>For:</strong> {workflow.audience} <strong>Start here:</strong> {workflow.startHere}</p>
      <ul className="flow-legend">
        <li>Manual outside the site</li>
        <li>Manual in the site</li>
        <li>Reflect on the site</li>
        <li>Automated by the site</li>
        <li>Decision</li>
        <li>Planned</li>
      </ul>
      <Suspense fallback={<p role="status">Loading diagram…</p>}>
        <WorkflowDiagram workflow={workflow} animate={animate} selected={selected} onSelect={(id) => onSelect(selected === id ? '' : id)} />
      </Suspense>
      <div aria-live="polite" className="workflow-step">
        {step ? (
          <>
            <h3>{step.title}</h3>
            <StepCopy step={step} guide={stepGuide(workflow.id, selected ?? '', step)} onOpenDetails={(id) => onOpenDetails(selected ?? '', id)} />
            {workflow.connections.some(([from]) => from === selected) ? (
              <p><strong>Next:</strong> {workflow.connections.filter(([from]) => from === selected).map(([, to, label]) => [label, workflow.steps[to].title].filter(Boolean).join(': ')).join(' · ')}</p>
            ) : <p><strong>End of this path:</strong> This diagram has no further step after this action. Follow any manual handoff described above; planned features are not live site actions.</p>}
          </>
        ) : <p>Select a box for details, or read every step below. Follow the arrows for branches and handoffs. Use the diagram controls to zoom; Read every step shows the text version.</p>}
      </div>
      <details className="register-section">
        <summary><strong>Read every step</strong></summary>
        <ol>
          {Object.entries(workflow.steps).map(([id, item]) => {
            const next = workflow.connections.filter(([from]) => from === id);
            return (
              <li key={id}>
                <h3>{item.title}</h3>
                <StepCopy step={item} guide={stepGuide(workflow.id, id, item)} onOpenDetails={(workflowId) => onOpenDetails(id, workflowId)} />
                {next.length > 0 ? (
                  <p><strong>Next:</strong> {next.map(([, to, label]) => [label, workflow.steps[to].title].filter(Boolean).join(': ')).join(' · ')}</p>
                ) : <p><strong>End of this path:</strong> This diagram has no further step after this action. Follow any manual handoff described above; planned features are not live site actions.</p>}
              </li>
            );
          })}
        </ol>
      </details>
    </section>
  );
}

function PageGuide() {
  return (
    <section className="workflow-topic" aria-labelledby="workflow-pages">
      <h2 id="workflow-pages">Page-by-page guide</h2>
      <p>Look up where to do a job, who can use the page, and which record or page it affects.</p>
      {workflowPages.map(({ title, pages }) => (
        <details key={title} className="register-section">
          <summary><strong>{title}</strong></summary>
          <dl className="workflow-pages">
            {pages.map(({ name, to, audience, use, data }) => (
              <div key={name}>
                <dt>{to ? <Link to={to}>{name}</Link> : name} <small>{audience}</small></dt>
                <dd>{use}</dd>
                <dd><strong>Connects to:</strong> {data}</dd>
              </div>
            ))}
          </dl>
        </details>
      ))}
    </section>
  );
}

type WorkflowSection = (typeof siteWorkflowSections)[number];

function SectionDiagrams({ diagrams, animate, onAnimate }: { diagrams: WorkflowSection['diagrams']; animate: boolean; onAnimate: (value: boolean) => void }) {
  const [frames, setFrames] = useState(() => [{ workflow: diagrams[0], selected: null as string | null }]);
  const frame = frames[frames.length - 1];
  if (!frame) throw new Error('Workflow navigation lost its root step.');
  const openDetails = (stepId: string, workflowId: string) => setFrames((current) => {
    const parent = current[current.length - 1];
    if (!parent) throw new Error('Cannot open a detail workflow without a parent.');
    return [...current.slice(0, -1), { ...parent, selected: stepId }, { workflow: getSiteWorkflow(workflowId), selected: null }];
  });
  const back = () => setFrames((current) => current.slice(0, -1));
  const select = (id: string) => setFrames((current) => {
    const last = current[current.length - 1];
    if (!last) throw new Error('Cannot select a step without a workflow.');
    return [...current.slice(0, -1), { ...last, selected: id || null }];
  });
  return (
    <>
      {frames.length === 1 && diagrams.length > 1 && (
        <p><label>Diagram{' '}
          <select value={frame.workflow.id} onChange={(event) => setFrames([{ workflow: diagrams.find((item) => item.id === event.currentTarget.value) ?? diagrams[0], selected: null }])}>
            {diagrams.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label></p>
      )}
      <label className="consent-check"><input type="checkbox" checked={animate} onChange={(event) => onAnimate(event.target.checked)} /> Animate arrows</label>
      {frames.length > 1 && (
        <p className="workflow-back">
          <button type="button" className="btn" onClick={back}>Back to {frames[frames.length - 2]?.workflow.title}{frames[frames.length - 2]?.selected ? ` — ${frames[frames.length - 2]?.workflow.steps[frames[frames.length - 2]?.selected ?? '']?.title}` : ''}</button>
        </p>
      )}
      <Walkthrough
        key={frame.workflow.id}
        workflow={frame.workflow}
        animate={animate}
        selected={frame.selected}
        onSelect={select}
        onOpenDetails={openDetails}
      />
    </>
  );
}

function Workflows() {
  const [section, setSection] = useState<WorkflowSection | null>(siteWorkflowSections[0]);
  const [animate, setAnimate] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  return (
    <>
      <nav className="admin-tabs" aria-label="Workflow topics">
        {siteWorkflowSections.map((item) => (
          <button key={item.title} type="button" className={`chip${section === item ? ' is-active' : ''}`} aria-pressed={section === item} onClick={() => setSection(item)}>{item.title}</button>
        ))}
        <button type="button" className={`chip${section === null ? ' is-active' : ''}`} aria-pressed={section === null} onClick={() => setSection(null)}>Page guide</button>
      </nav>
      {section ? <SectionDiagrams key={section.title} diagrams={section.diagrams} animate={animate} onAnimate={setAnimate} /> : <PageGuide />}
    </>
  );
}

export default function AdminWorkflowPage() {
  return (
    <AdminOnly allow={seesWorkflow} denied="this page is for MMS members. If you are one, ask an admin to set your account type to Member." title="Anatomy of the MMS Site" intro="Site workflow: how each page, role and record connects, from the calendar to training, climbs, payments and review.">
      <Workflows />
    </AdminOnly>
  );
}
