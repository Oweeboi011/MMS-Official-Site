import { climbTrail, isToolPath, pageTrail, trailFor } from '../../src/frontend/data/breadcrumbs';
import { committeeRoles, roleBadge, roleSummary } from '../../src/frontend/data/memberDirectory';
import { visibleTabs, workspaceAt, workspaceTrail } from '../../src/frontend/data/workspace';

const labels = (t: { label: string }[] | null) => t?.map((c) => c.label);

describe('breadcrumb trails', () => {
  it('puts section pages under their section and account pages under My account', () => {
    expect(labels(trailFor('/activities/calendar'))).toEqual(['Activities']);
    expect(trailFor('/activities')).toEqual([]);
    expect(labels(trailFor('/account/orders'))).toEqual(['My account']);
    expect(trailFor('/account/details')).toEqual([]);
    expect(labels(trailFor('/account/climbs/r1/waiver'))).toEqual(['My account', 'My climbs']);
    expect(trailFor('/account/sign-in')).toBeNull();
    expect(trailFor('/privacy')).toBeNull();
  });
  it('places climbs by type and builds trails from menu labels', () => {
    expect(climbTrail(false).map((c) => c.to)).toEqual(['/activities', '/activities/open-climbs']);
    expect(climbTrail(true).map((c) => c.to)).toEqual(['/training', '/training/bmcm']);
    expect(pageTrail('activities', 'nope')).toEqual([{ to: '/activities', label: 'Activities' }]);
  });
  it('knows tool pages', () => {
    expect(['/admin', '/admin/users', '/content', '/finance', '/gear'].every(isToolPath)).toBe(true);
    expect(['/administer', '/contents', '/account/details'].some(isToolPath)).toBe(false);
  });
});

describe('workspace tabs', () => {
  it('shows officers only their tools and admins everything', () => {
    expect(visibleTabs({ admin: false, officer: true }).map((t) => [t.id, t.pages.map((p) => p.to)])).toEqual([
      ['tasks', ['/admin/tasks']], ['content', ['/content']], ['finance', ['/finance', '/gear']],
    ]);
    expect(visibleTabs({ admin: true, officer: false }).map((t) => t.id)).toEqual(['climbs', 'tasks', 'content', 'finance', 'people', 'system']);
    expect(visibleTabs({ admin: false, officer: false })).toEqual([]);
  });
  it('finds the tab for detail pages and builds their crumbs', () => {
    expect(workspaceAt('/admin/climbs/c1')?.tab.id).toBe('climbs');
    expect(workspaceAt('/admin/members/u1')?.page.to).toBe('/admin/members');
    expect(workspaceAt('/admin/unknown')).toBeNull();
    expect(labels(workspaceTrail('/admin/climbs/c1'))).toEqual(['Admin']);
    expect(labels(workspaceTrail('/admin/members/u1'))).toEqual(['Members']);
    expect(labels(workspaceTrail('/admin/users'))).toEqual(['People']);
    expect(labels(workspaceTrail('/gear'))).toEqual(['Finance']);
    expect(workspaceTrail('/admin')).toEqual([]);
  });
});

describe('member profile helpers', () => {
  it('sums climb roles, most often first', () => {
    expect(roleSummary([{ role: 'Sweep' }, { role: 'Lead' }, { role: 'Lead' }, { role: '' }])).toBe('Lead ×2 · Sweep ×1');
  });
  it('lists posts and adds committees no post names', () => {
    expect(committeeRoles({ committee: 'ExeCom, TCom', posts: ['ExeCom President (current)'] })).toEqual(['ExeCom President (current)', 'TCom member (current)']);
    expect(committeeRoles({ committee: '—', posts: ['BOT Chair, 2023'] })).toEqual(['BOT Chair, 2023']);
  });
  it('badges the current President first, then BOT, ExeCom, TCom', () => {
    expect(roleBadge({ committee: 'ExeCom', posts: ['ExeCom President, 2025–2027 (current)'] })).toBe('president');
    expect(roleBadge({ committee: 'ExeCom', posts: ['ExeCom President, 2021–2023', 'ExeCom Vice President (current)'] })).toBe('execom');
    expect(roleBadge({ committee: 'TCom, BOT', posts: [] })).toBe('bot');
    expect(roleBadge({ committee: 'TCom', posts: [] })).toBe('tcom');
    expect(roleBadge({ committee: '—', posts: [] })).toBeNull();
  });
});
