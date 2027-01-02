import { placeOf, searchWorkflows } from '../../src/frontend/data/workflowSearch';
import { siteWorkflowCatalog } from '../../src/frontend/data/siteWorkflows';

describe('workflow search', () => {
  it('can open every workflow, through a parent step when it is nested', () => {
    for (const id of siteWorkflowCatalog.keys()) {
      const place = placeOf(id);
      expect(place?.frames.at(-1)?.workflow.id, id).toBe(id);
      place?.frames.slice(0, -1).forEach((f, i) => expect(f.workflow.steps[f.selected ?? ''].detailWorkflow).toBe(place.frames[i + 1].workflow.id));
    }
    expect(placeOf('no-such-workflow')).toBeNull();
  });

  it('finds steps and pages by every word, title matches first', () => {
    const { steps, pages } = searchWorkflows('verify payments');
    expect(steps[0].step.title.toLowerCase()).toContain('verify payments');
    expect(pages.every((p) => /verify/i.test(p.name + p.use) && /payments/i.test(p.name + p.use))).toBe(true);
    expect(searchWorkflows('').steps).toEqual([]);
    expect(searchWorkflows('zzz-nothing')).toEqual({ steps: [], pages: [] });
  });
});
