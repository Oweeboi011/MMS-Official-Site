export const workflowModeLabels = {
  manual: 'Manual outside the site',
  'on-site': 'Manual in the site',
  record: 'Reflect on the site',
  automated: 'Automated by the site',
  planned: 'Planned',
} as const;

type WorkflowMode = keyof typeof workflowModeLabels;

export interface WorkflowStep {
  position: readonly [column: number, row: number];
  title: string;
  actor: string;
  detail: string;
  kind?: 'manual' | 'automated' | 'planned' | 'decision';
  link?: { to: string; label: string };
  detailWorkflow?: string;
  substeps?: readonly (readonly [mode: WorkflowMode, instruction: string])[];
}

type Connection<Id extends string = string> = readonly [from: Id, to: Id, label?: string];

export interface SiteWorkflow {
  id: string;
  title: string;
  intro: string;
  audience: string;
  startHere: string;
  steps: Record<string, WorkflowStep>;
  connections: readonly Connection[];
}

export function workflow<Steps extends SiteWorkflow['steps']>(value: Omit<SiteWorkflow, 'steps' | 'connections'> & {
  steps: Steps;
  connections: readonly Connection<Extract<keyof Steps, string>>[];
}): SiteWorkflow {
  return value;
}

export const step = (position: WorkflowStep['position'], title: string, actor: string, detail: string, options?: Pick<WorkflowStep, 'kind' | 'link' | 'detailWorkflow' | 'substeps'>): WorkflowStep => (
  { position, title, actor, detail, ...options }
);
