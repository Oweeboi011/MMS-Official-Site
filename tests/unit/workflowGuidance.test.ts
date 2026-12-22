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
