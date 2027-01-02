import { getSiteWorkflow, siteWorkflowCatalog, siteWorkflowSections } from './siteWorkflows';
import { workflowPages } from './siteWorkflowPages';
import type { SiteWorkflow } from './workflowModel';

// Search over every workflow step and the page guide, and the way down to a step inside a nested workflow.
export interface WorkflowFrame { workflow: SiteWorkflow; selected: string | null }
export type WorkflowSection = (typeof siteWorkflowSections)[number];
export interface WorkflowPlace { section: WorkflowSection; frames: WorkflowFrame[] }

// The topic, then each parent step that opens the next level, ending at the workflow. Shortest way first.
export function placeOf(workflowId: string, selected: string | null = null): WorkflowPlace | null {
  const queue: WorkflowPlace[] = siteWorkflowSections.flatMap((section) => section.diagrams.map((workflow) => ({ section, frames: [{ workflow, selected: null }] })));
  const seen = new Set<string>();
  for (const { section, frames } of queue) {
    const parents = frames.slice(0, -1);
    const { workflow } = frames[frames.length - 1];
    if (workflow.id === workflowId) return { section, frames: [...parents, { workflow, selected }] };
    if (seen.has(workflow.id)) continue;
    seen.add(workflow.id);
    for (const [id, step] of Object.entries(workflow.steps)) {
      if (step.detailWorkflow) queue.push({ section, frames: [...parents, { workflow, selected: id }, { workflow: getSiteWorkflow(step.detailWorkflow), selected: null }] });
    }
  }
  return null;
}

// Every word must appear; matches in the title come first.
function ranked<T>(items: T[], text: string, title: (i: T) => string, body: (i: T) => string): T[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const has = (s: string) => words.every((w) => s.toLowerCase().includes(w));
  const hits = words.length ? items.filter((i) => has(`${title(i)} ${body(i)}`)) : [];
  return [...hits.filter((i) => has(title(i))), ...hits.filter((i) => !has(title(i)))];
}

export function searchWorkflows(text: string) {
  const steps = [...siteWorkflowCatalog.values()].flatMap((workflow) => Object.entries(workflow.steps).map(([id, step]) => ({ workflow, id, step })));
  return {
    steps: ranked(steps, text, (s) => s.step.title, (s) => `${s.workflow.title} ${s.step.actor} ${s.step.detail}`),
    pages: ranked(workflowPages.flatMap((g) => g.pages), text, (p) => p.name, (p) => p.use),
  };
}
