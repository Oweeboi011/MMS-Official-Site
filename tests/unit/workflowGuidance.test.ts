import { describe, expect, it } from 'vitest';
import { getSiteWorkflow } from '../../src/frontend/data/siteWorkflows';
import { guideKeys, stepGuide } from '../../src/frontend/data/workflowGuidance';

describe('workflow guidance', () => {
  it('every guide points at a real step', () => {
    const missing = guideKeys().filter((k) => {
      const [wf, step] = k.split('/');
      return !getSiteWorkflow(wf)?.steps[step];
    });
    expect(missing).toEqual([]);
  });

  it('tells a registrant where and how to pay', () => {
    const g = stepGuide('open-climb-registration', 'payment');
    expect(g?.where).toContain('My climbs');
    expect(g?.data?.join(' ')).toContain('QR Ph');
  });
});

describe('every step has guidance', () => {
  it('gives each step someone to ask and something to do', async () => {
    const a = await import('../../src/frontend/data/siteWorkflows');
    const b = await import('../../src/frontend/data/siteSupportingWorkflows');
    const wfs = new Map<string, { id: string; steps: Record<string, import('../../src/frontend/data/workflowModel').WorkflowStep> }>();
    const grab = (v: unknown, d = 0): void => {
      if (d > 4 || !v || typeof v !== 'object') return;
      if ('steps' in v && 'connections' in v) { const w = v as unknown as { id: string; steps: never }; wfs.set(w.id, w); return; }
      Object.values(v).forEach((x) => grab(x, d + 1));
    };
    grab(a); grab(b);
    const gaps: string[] = [];
    for (const w of wfs.values()) for (const [id, step] of Object.entries(w.steps)) {
      const g = stepGuide(w.id, id, step);
      if (!g?.ask || !(g.where || g.data?.length)) gaps.push(`${w.id}/${id}`);
    }
    expect(wfs.size).toBeGreaterThan(20);
    expect(gaps).toEqual([]);
  });
});
