import { buildFlow, unstack } from '../../src/frontend/data/siteFlow';
import { siteMapPages, type PageFacts } from '../../src/frontend/data/siteMapStatus';

const empty: PageFacts = { counts: {}, settings: {}, openClimbs: 0, registrationOpen: false, writesEnabled: false };

describe('buildFlow', () => {
  it('links every source to the pages it feeds, colouring what is not flowing', () => {
    const { nodes, edges } = buildFlow(siteMapPages(empty), empty);
    const state = (id: string) => nodes.find((n) => n.id === id)?.state;
    expect(state('officers')).toBe('partial');
    expect(state('p:/about/leadership')).toBe('sample');
    expect(edges.find((e) => e.id === 'officers>p:/about/leadership')?.state).toBe('sample');
    expect(state('f:Register for a climb')).toBe('off');
    expect(state('f:Pay and upload receipts')).toBe('readonly');
    expect(state('f:Emails to members')).toBe('unverified');
    expect(state('f:Climb reminders')).toBe('unverified');
    expect(state('registration')).toBe('off');
    expect(state('writes')).toBe('readonly');
    expect(nodes.some((n) => n.id === 's:About MMS')).toBe(true);
  });

  it('turns green when the data exists', () => {
    const facts: PageFacts = { counts: { officers: 3 }, settings: {}, openClimbs: 2, registrationOpen: true, writesEnabled: true };
    const { nodes } = buildFlow(siteMapPages(facts), facts);
    expect(nodes.find((n) => n.id === 'officers')?.state).toBe('live');
    expect(nodes.find((n) => n.id === 'p:/about/leadership')?.state).toBe('live');
    expect(nodes.find((n) => n.id === 'climbs')?.sub).toBe('2 open');
    expect(nodes.find((n) => n.id === 'registration')?.state).toBe('live');
    expect(nodes.find((n) => n.id === 'writes')?.state).toBe('live');
  });

  it('marks registration and write actions read-only in a preview build', () => {
    const facts: PageFacts = { ...empty, registrationOpen: true };
    const { nodes } = buildFlow(siteMapPages(facts), facts);
    expect(nodes.find((n) => n.id === 'registration')?.state).toBe('readonly');
    expect(nodes.find((n) => n.id === 'writes')?.state).toBe('readonly');
    expect(nodes.find((n) => n.id === 'f:Register for a climb')?.state).toBe('readonly');
  });

  it('gives every node a unique id and every edge real endpoints', () => {
    const { nodes, edges } = buildFlow(siteMapPages(empty), empty);
    const ids = new Set(nodes.map((n) => n.id));
    expect(ids.size).toBe(nodes.length);
    for (const e of edges) expect([ids.has(e.from), ids.has(e.to)]).toEqual([true, true]);
  });
});

describe('diagram layout', () => {
  it('pushes a box down when the long box above it would overlap, and keeps short rows where they were', () => {
    const long = { id: 'a', x: 0, y: 0, title: 'Training', sub: 'x'.repeat(200), state: 'sample' as const };
    const next = { id: 'b', x: 0, y: 84, title: 'Community', sub: 'short', state: 'sample' as const };
    const other = { id: 'c', x: 330, y: 84, title: 'Other column', sub: '', state: 'live' as const };
    const out = new Map(unstack([long, next, other]).map((n) => [n.id, n.y]));
    expect(out.get('b')).toBeGreaterThan(84);
    expect(out.get('c')).toBe(84);
  });
});
