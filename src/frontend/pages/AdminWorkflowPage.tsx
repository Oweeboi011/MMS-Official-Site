import { useState } from 'react';
import { Link } from 'react-router-dom';
import AdminOnly from '../components/admin/AdminOnly';
import WorkflowSearch from '../components/admin/WorkflowSearch';
import WorkflowWalkthrough, { type DiagramView } from '../components/admin/WorkflowWalkthrough';
import { isOfficer, runsClimbs, seesWorkflow } from '../data/contentRights';
import { workflowPages } from '../data/siteWorkflowPages';
import { placeOf, type WorkflowFrame, type WorkflowPlace, type WorkflowSection } from '../data/workflowSearch';
import { getSiteWorkflow, siteWorkflowSections } from '../data/siteWorkflows';
import { useAccount } from '../services/useAccount';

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

const topOf = (section: WorkflowSection): WorkflowPlace => ({ section, frames: [{ workflow: section.diagrams[0], selected: null }] });
const matches = (query: string) => Boolean(window.matchMedia?.(query).matches);

function SectionDiagrams({ place, visit, onPlace, onJump, view, onView }: {
  place: WorkflowPlace; visit: number; onPlace: (place: WorkflowPlace) => void; onJump: (place: WorkflowPlace) => void;
  view: DiagramView; onView: (view: DiagramView) => void;
}) {
  const { section, frames } = place;
  const frame = frames[frames.length - 1];
  const parent = frames[frames.length - 2];
  const go = (next: WorkflowFrame[]) => onPlace({ section, frames: next });
  const jump = (next: WorkflowFrame[]) => onJump({ section, frames: next });
  const parentStep = parent?.selected ? ` — ${parent.workflow.steps[parent.selected].title}` : '';
  return (
    <>
      {!parent && section.diagrams.length > 1 && (
        <p><label>Diagram{' '}
          <select value={frame.workflow.id} onChange={(e) => go([{ workflow: getSiteWorkflow(e.currentTarget.value), selected: null }])}>
            {section.diagrams.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label></p>
      )}
      {parent && <p className="workflow-back"><button type="button" className="btn" onClick={() => jump(frames.slice(0, -1))}>Back to {parent.workflow.title}{parentStep}</button></p>}
      <WorkflowWalkthrough
        key={`${frame.workflow.id}-${visit}`}
        workflow={frame.workflow}
        arrived={visit > 0}
        view={view}
        onView={onView}
        selected={frame.selected}
        onSelect={(id) => go([...frames.slice(0, -1), { ...frame, selected: id || null }])}
        onOpenDetails={(stepId, workflowId) => jump([...frames.slice(0, -1), { ...frame, selected: stepId }, { workflow: getSiteWorkflow(workflowId), selected: null }])}
      />
    </>
  );
}

function Workflows({ officer }: { officer: boolean }) {
  const [place, setPlace] = useState<WorkflowPlace | null>(() => topOf(siteWorkflowSections[0])); // null: the page guide
  const [visit, setVisit] = useState(0); // jumps so far: each one moves focus to what it opened
  const [allTopics, setAllTopics] = useState(officer);
  const [view, setView] = useState<DiagramView>(() => ({ shown: !matches('(max-width: 640px)'), animate: !matches('(prefers-reduced-motion: reduce)') }));
  const pick = (next: WorkflowPlace | null) => { setVisit(0); setPlace(next); };
  const jump = (next: WorkflowPlace | null) => { setVisit((v) => v + 1); setPlace(next); };
  const topics = siteWorkflowSections.filter((s) => allTopics || !s.officer || s === place?.section);
  return (
    <>
      <nav className="admin-tabs" aria-label="Workflow topics">
        {topics.map((item) => (
          <button key={item.title} type="button" className={`chip${place?.section === item ? ' is-active' : ''}`} aria-pressed={place?.section === item} onClick={() => pick(topOf(item))}>{item.title}</button>
        ))}
        <button type="button" className={`chip${place ? '' : ' is-active'}`} aria-pressed={!place} onClick={() => pick(null)}>Page guide</button>
        {!allTopics && <button type="button" className="chip" onClick={() => setAllTopics(true)}>Show officer topics</button>}
      </nav>
      <WorkflowSearch onOpen={(workflowId, stepId) => jump(placeOf(workflowId, stepId))} />
      {place ? <SectionDiagrams place={place} visit={visit} onPlace={setPlace} onJump={jump} view={view} onView={setView} /> : <PageGuide />}
    </>
  );
}

function WorkflowsForAccount() {
  const state = useAccount();
  if (state.status !== 'signedIn') return null;
  const { role, groups = [] } = state.account;
  return <Workflows officer={isOfficer({ role, groups }) || runsClimbs({ role })} />;
}

export default function AdminWorkflowPage() {
  return (
    <AdminOnly allow={seesWorkflow} denied="this page is for MMS members. If you are one, ask an admin to set your account type to Member." title="Anatomy of the MMS Site" intro="Site workflow: how each page, role and record connects, from the calendar to training, climbs, payments and review.">
      <WorkflowsForAccount />
    </AdminOnly>
  );
}
